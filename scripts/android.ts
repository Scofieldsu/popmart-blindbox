/**
 * 安卓打包。脚本自己找 JDK 21 和 Android SDK，不改系统环境变量。
 *
 *   node scripts/android.ts sync
 *   node scripts/android.ts debug
 *   node scripts/android.ts release
 *   node scripts/android.ts check debug
 *   node scripts/android.ts check release
 *
 * release 的密钥库默认在 %USERPROFILE%\.mengzhua\。
 * 排练或换目录时设 MZ_KEYSTORE_DIR，脚本就不会去碰那个目录。
 * 密钥和密码只写在那个目录里，不要提交。
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import {
  assertApk,
  findJdk21,
  findSdk,
  gradleUserHome,
  localPropertiesText,
  parseAaptList,
  parseBadging,
  seedGradleWrapper,
} from './lib/android-tool.ts';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const androidDir = join(root, 'android');

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function tools(): { jdk: string; sdk: string; env: NodeJS.ProcessEnv } {
  const localAppData = process.env.LOCALAPPDATA;
  const microsoft = localAppData ? join(localAppData, 'Programs', 'Microsoft') : '';
  const jdk = findJdk21(process.env.JAVA_HOME, microsoft);
  if (!jdk) fail('找不到 JDK 21。请安装到 %LOCALAPPDATA%\\Programs\\Microsoft\\jdk-21*（现在系统 JAVA_HOME 如果是 25，脚本会忽略它）。');
  const propsPath = join(androidDir, 'local.properties');
  const existing = existsSync(propsPath) ? readFileSync(propsPath, 'utf8') : null;
  const sdk = findSdk(existing, localAppData);
  if (!sdk) fail('找不到 Android SDK。请安装到 %LOCALAPPDATA%\\Android\\Sdk，或在 android/local.properties 里写 sdk.dir。');
  if (!existing) writeFileSync(propsPath, localPropertiesText(sdk));
  const env: NodeJS.ProcessEnv = { ...process.env, JAVA_HOME: jdk };
  const bin = join(jdk, 'bin');
  env.Path = process.env.Path ? `${bin};${process.env.Path}` : bin;
  return { jdk, sdk, env };
}

/** 地址和 sha256 以 gradle-wrapper.properties 为准；子进程继承同一个 GRADLE_USER_HOME。 */
function ensureGradleDist(): void {
  const properties = readFileSync(join(androidDir, 'gradle', 'wrapper', 'gradle-wrapper.properties'), 'utf8');
  try {
    const action = seedGradleWrapper({ userHome: gradleUserHome(process.env.GRADLE_USER_HOME, homedir()), properties });
    const note = { installed: '已经装好', ready: 'zip 已在缓存里', download: '已从镜像下好并校验' }[action];
    console.log(`Gradle 包装器：${note}`);
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err));
  }
}

function run(cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): void {
  const result = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: true });
  if (result.status !== 0) fail(`${cmd} ${args.join(' ')} 失败（退出码 ${result.status ?? '无'}）`);
}

function sync(env: NodeJS.ProcessEnv): void {
  run('npm', ['run', 'build'], root, env);
  run('npx', ['cap', 'sync', 'android'], root, env);
}

function keystoreDir(): string {
  return process.env.MZ_KEYSTORE_DIR && process.env.MZ_KEYSTORE_DIR.trim()
    ? process.env.MZ_KEYSTORE_DIR.trim()
    : join(homedir(), '.mengzhua');
}

function ensureKeystore(jdk: string, env: NodeJS.ProcessEnv): void {
  const dir = keystoreDir();
  mkdirSync(dir, { recursive: true });
  const jks = join(dir, 'mengzhua.jks');
  const props = join(dir, 'signing.properties');
  if (existsSync(jks) && !existsSync(props)) {
    fail(`密钥库已在 ${jks}，但旁边没有 signing.properties。请把密码写回去，或改用空的 MZ_KEYSTORE_DIR。`);
  }
  if (!existsSync(jks)) {
    const password = randomBytes(18).toString('base64url');
    const result = spawnSync(join(jdk, 'bin', 'keytool.exe'), [
      '-genkeypair', '-v',
      '-keystore', jks,
      '-alias', 'mengzhua',
      '-keyalg', 'RSA',
      '-keysize', '2048',
      '-validity', '10000',
      '-storepass', password,
      '-keypass', password,
      '-dname', 'CN=Mengzhua, OU=Mengzhua, O=Mengzhua, C=CN',
    ], { cwd: dir, env, stdio: 'inherit' });
    if (result.status !== 0) fail(`keytool 失败（退出码 ${result.status ?? '无'}）。密码没有写进日志。`);
    const body = [
      `storeFile=${jks.replace(/\\/g, '/')}`,
      `storePassword=${password}`,
      'keyAlias=mengzhua',
      `keyPassword=${password}`,
      '',
    ].join('\n');
    writeFileSync(props, body);
    console.log(`已生成密钥库 ${jks}`);
    console.log('密码写在旁边的 signing.properties。请把整个目录备份到仓库以外的地方，丢了就没法给旧包升级。');
  }
}

function apkFile(kind: 'debug' | 'release'): string {
  return join(androidDir, 'app', 'build', 'outputs', 'apk', kind, `app-${kind}.apk`);
}

function check(kind: 'debug' | 'release', sdk: string): void {
  const apk = apkFile(kind);
  if (!existsSync(apk)) fail(`没有 ${apk}。先跑 npm run android:${kind}。`);
  const aapt = join(sdk, 'build-tools', '37.0.0', 'aapt.exe');
  if (!existsSync(aapt)) fail(`找不到 ${aapt}。需要 build-tools 37.0.0。`);
  const badging = spawnSync(aapt, ['dump', 'badging', apk], { encoding: 'utf8' });
  if (badging.status !== 0) fail(badging.stderr || 'aapt dump badging 失败');
  const xml = spawnSync(aapt, ['dump', 'xmltree', apk, 'AndroidManifest.xml'], { encoding: 'utf8' });
  if (xml.status !== 0) fail(xml.stderr || 'aapt dump xmltree 失败');
  const resources = spawnSync(aapt, ['dump', 'resources', apk], { encoding: 'utf8' });
  if (resources.status !== 0) fail(resources.stderr || 'aapt dump resources 失败');
  const list = spawnSync(aapt, ['list', '-v', apk], { encoding: 'utf8' });
  if (list.status !== 0) fail(list.stderr || 'aapt list -v 失败');
  const manifest = xml.stdout ?? '';
  const portrait = /android:screenOrientation\(0x[0-9a-f]+\)=\(type 0x10\)0x1\b/.test(manifest)
    || manifest.includes('android:screenOrientation="portrait"');
  const info = parseBadging(badging.stdout ?? '');
  const entries = parseAaptList(list.stdout ?? '');
  const problems = assertApk(info, portrait ? 'android:screenOrientation="portrait"' : manifest, resources.stdout ?? '', statSync(apk).size, entries);
  if (problems.length) fail(problems.join('\n'));
  const mb = (statSync(apk).size / 1024 / 1024).toFixed(1);
  console.log(`${kind} APK ${mb} MB，包名 ${info.packageName}，minSdk ${info.minSdk}，targetSdk ${info.targetSdk}，无 INTERNET，竖屏`);
}

function main(): void {
  const cmd = process.argv[2];
  const { jdk, sdk, env } = tools();
  if (cmd === 'sync') {
    sync(env);
    return;
  }
  if (cmd === 'debug') {
    ensureGradleDist();
    sync(env);
    run('gradlew.bat', ['assembleDebug'], androidDir, env);
    console.log(apkFile('debug'));
    return;
  }
  if (cmd === 'release') {
    ensureGradleDist();
    sync(env);
    ensureKeystore(jdk, env);
    env.MZ_KEYSTORE_DIR = keystoreDir();
    run('gradlew.bat', ['assembleRelease'], androidDir, env);
    console.log(apkFile('release'));
    return;
  }
  if (cmd === 'check') {
    const kind = process.argv[3];
    if (kind !== 'debug' && kind !== 'release') fail('用法：node scripts/android.ts check debug|release');
    check(kind, sdk);
    return;
  }
  fail('用法：node scripts/android.ts sync|debug|release|check');
}

main();
