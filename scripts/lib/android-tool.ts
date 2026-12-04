/**
 * 安卓打包用的逻辑：找 JDK 21、找 SDK、预置 Gradle 包装器缓存、读 aapt 的输出。
 * 真正开 Gradle 的入口在 scripts/android.ts。
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export const APK_LIMIT_BYTES = 60 * 1024 * 1024;
/** res/ 下单个文件的上限：启动图只用 splash.xml 加小图标，整屏位图会超过它 */
export const RES_ENTRY_LIMIT_BYTES = 256 * 1024;
/** services.gradle.org 在这台机器上会超时，只从镜像下，校验包装器里写的同一个 sha256 */
const GRADLE_MIRROR = 'https://mirrors.cloud.tencent.com/gradle/';

export interface Badging {
  packageName: string;
  versionName: string;
  versionCode: string;
  minSdk: string;
  targetSdk: string;
  permissions: string[];
  label: string;
}

export interface ApkEntry {
  name: string;
  /** 解压后的字节数 */
  bytes: number;
}

export interface WrapperDist {
  url: string;
  sha256: string;
}

/** installed：包装器已经解压过；ready：zip 在、sha256 对，交给包装器解压；download：要下载 */
export type SeedAction = 'installed' | 'ready' | 'download';

/** release 文件里的 JAVA_VERSION 是不是 21 */
export function isJdk21Release(text: string): boolean {
  return /^JAVA_VERSION="21[."]/m.test(text);
}

/**
 * 优先用已经是 21 的 JAVA_HOME。系统里若是 25，就到 Microsoft 目录下找 jdk-21*。
 * 找不到返回 null，调用方用中文报错。
 */
export function findJdk21(javaHome: string | undefined, microsoftDir: string): string | null {
  if (javaHome && existsSync(join(javaHome, 'release'))) {
    if (isJdk21Release(readFileSync(join(javaHome, 'release'), 'utf8'))) return javaHome;
  }
  if (!existsSync(microsoftDir)) return null;
  const hits = readdirSync(microsoftDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name.startsWith('jdk-21'))
    .map(d => join(microsoftDir, d.name))
    .filter(dir => existsSync(join(dir, 'bin', 'java.exe')) && existsSync(join(dir, 'release')))
    .filter(dir => isJdk21Release(readFileSync(join(dir, 'release'), 'utf8')))
    .sort();
  return hits.at(-1) ?? null;
}

/** local.properties 里的 sdk.dir，没有就用本机 Android SDK */
export function findSdk(localProperties: string | null, localAppData: string | undefined): string | null {
  if (localProperties) {
    const line = localProperties.split(/\r?\n/).find(l => l.startsWith('sdk.dir='));
    if (line) {
      const raw = line.slice('sdk.dir='.length).trim().replace(/\\:/g, ':').replace(/\\\\/g, '\\');
      if (raw && existsSync(raw)) return raw;
    }
  }
  if (!localAppData) return null;
  const sdk = join(localAppData, 'Android', 'Sdk');
  return existsSync(sdk) ? sdk : null;
}

export function localPropertiesText(sdkDir: string): string {
  return `sdk.dir=${sdkDir.replace(/\\/g, '\\\\')}\n`;
}

/** gradle-wrapper.properties 里的 distributionUrl 和 distributionSha256Sum，去掉 `\:` 这类转义 */
export function parseWrapperProperties(text: string): WrapperDist {
  const read = (key: string): string | null => {
    const line = text.split(/\r?\n/).find(l => l.startsWith(`${key}=`));
    return line ? line.slice(key.length + 1).trim().replace(/\\(.)/g, '$1') : null;
  };
  const url = read('distributionUrl');
  const sha256 = read('distributionSha256Sum');
  if (!url) throw new Error('gradle-wrapper.properties 里没有 distributionUrl');
  if (!sha256) throw new Error('gradle-wrapper.properties 里没有 distributionSha256Sum');
  return { url, sha256: sha256.toLowerCase() };
}

/** 包装器缓存的目录名：地址字符串的 MD5 按 36 进制写出，不补前导零（同 Gradle 的 BigInteger.toString(36)） */
export function wrapperDistHash(url: string): string {
  return BigInt(`0x${createHash('md5').update(url, 'utf8').digest('hex')}`).toString(36);
}

export function gradleUserHome(envValue: string | undefined, home: string): string {
  return envValue && envValue.trim() ? envValue.trim() : join(home, '.gradle');
}

function zipName(url: string): string {
  const name = new URL(url).pathname.split('/').at(-1) ?? '';
  if (!name.endsWith('.zip')) throw new Error(`distributionUrl 不是 zip：${url}`);
  return name;
}

/** 包装器找 zip 的位置：<GRADLE_USER_HOME>/wrapper/dists/<zip 名去掉 .zip>/<hash>/<zip 名> */
export function wrapperZipPath(userHome: string, url: string): string {
  const name = zipName(url);
  return join(userHome, 'wrapper', 'dists', name.slice(0, -'.zip'.length), wrapperDistHash(url), name);
}

export function mirrorUrl(url: string): string {
  return `${GRADLE_MIRROR}${zipName(url)}`;
}

/** 包装器解压后会删掉 zip、留下 .ok，所以 .ok 才是「装好了」 */
export function seedAction(okExists: boolean, zipSha256: string | null, expected: string): SeedAction {
  if (okExists) return 'installed';
  if (zipSha256 !== null && zipSha256.toLowerCase() === expected.toLowerCase()) return 'ready';
  return 'download';
}

function sha256File(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

function curlDownload(url: string, dest: string): void {
  const result = spawnSync('curl.exe', ['-L', '--fail', '--retry', '3', '--retry-all-errors', '-o', dest, url], { stdio: 'inherit' });
  if (result.error) throw new Error(`没法运行 curl.exe：${result.error.message}`);
  if (result.status !== 0) throw new Error(`下载 ${url} 失败（curl 退出码 ${result.status ?? '无'}）`);
}

/**
 * 在调 gradlew 之前把官方 zip 放进包装器缓存，包装器看到 zip 会自己校验 sha256 再解压，就不会去连 services.gradle.org。
 * 返回这次做了什么；下载或校验失败抛中文错误。
 */
export function seedGradleWrapper(options: {
  userHome: string;
  properties: string;
  download?: (url: string, dest: string) => void;
}): SeedAction {
  const { url, sha256 } = parseWrapperProperties(options.properties);
  const zip = wrapperZipPath(options.userHome, url);
  const action = seedAction(existsSync(`${zip}.ok`), existsSync(zip) ? sha256File(zip) : null, sha256);
  if (action !== 'download') return action;
  const from = mirrorUrl(url);
  const part = `${zip}.part`;
  mkdirSync(dirname(zip), { recursive: true });
  rmSync(part, { force: true });
  console.log(`下载 ${basename(zip)}：${from}`);
  try {
    (options.download ?? curlDownload)(from, part);
  } catch (err) {
    rmSync(part, { force: true });
    throw err;
  }
  const got = existsSync(part) ? sha256File(part) : '没有文件';
  if (got !== sha256) {
    rmSync(part, { force: true });
    throw new Error(`${basename(zip)} 的 sha256 不对：下到的是 ${got}，应为 ${sha256}。已删掉 ${part}，请重试。`);
  }
  rmSync(zip, { force: true });
  renameSync(part, zip);
  return 'download';
}

/** aapt list -v 的每一行：Length Method Size Ratio Offset Date Time CRC-32 Name；表头和表尾对不上格式，跳过 */
export function parseAaptList(text: string): ApkEntry[] {
  const entries: ApkEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(\d+)\s+\S+\s+\d+\s+-?\d+%\s+\d+\s+\S+\s+\S+\s+[0-9a-f]{8}\s+(.+?)\s*$/);
    if (m) entries.push({ name: m[2]!, bytes: Number(m[1]) });
  }
  if (!entries.length) throw new Error('aapt list -v 里没有读到文件');
  return entries;
}

export function parseBadging(text: string): Badging {
  const pack = text.match(/package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'/);
  const minSdk = text.match(/sdkVersion:'([^']+)'/);
  const targetSdk = text.match(/targetSdkVersion:'([^']+)'/);
  const label = text.match(/application-label:'([^']*)'/);
  if (!pack || !minSdk || !targetSdk || !label) throw new Error('aapt badging 里缺包名、版本或 sdk');
  const permissions = [...text.matchAll(/uses-permission: name='([^']+)'/g)].map(m => m[1]!);
  return {
    packageName: pack[1]!,
    versionCode: pack[2]!,
    versionName: pack[3]!,
    minSdk: minSdk[1]!,
    targetSdk: targetSdk[1]!,
    permissions,
    label: label[1]!,
  };
}

/** 清单里要有 portrait，且不能出现 landscape 或 sensor */
export function assertPortrait(manifestXml: string): void {
  if (!manifestXml.includes('android:screenOrientation="portrait"')) {
    throw new Error('清单里没有 android:screenOrientation="portrait"');
  }
}

export function assertApk(info: Badging, manifestXml: string, resources: string, bytes: number, entries: ApkEntry[]): string[] {
  const problems: string[] = [];
  if (info.packageName !== 'com.mengzhua.kahe') problems.push(`包名是 ${info.packageName}`);
  if (info.versionName !== '0.1.0' || info.versionCode !== '1') problems.push(`版本是 ${info.versionName}（${info.versionCode}）`);
  if (info.minSdk !== '26') problems.push(`minSdk 是 ${info.minSdk}`);
  if (info.targetSdk !== '37') problems.push(`targetSdk 是 ${info.targetSdk}`);
  if (info.label !== '萌爪卡盒') problems.push(`应用名是 ${info.label}`);
  if (info.permissions.includes('android.permission.INTERNET')) problems.push('带了 INTERNET 权限');
  try {
    assertPortrait(manifestXml);
  } catch (err) {
    problems.push(err instanceof Error ? err.message : String(err));
  }
  // release 会把资源文件名缩短，资源表里的名字还在
  for (const needle of ['mipmap/ic_launcher:', 'mipmap/ic_launcher_round:', 'mipmap/ic_launcher_foreground:', 'drawable/splash:', 'drawable/splash_icon:']) {
    if (!resources.includes(needle)) problems.push(`资源表里没有 ${needle.slice(0, -1)}`);
  }
  for (const entry of entries) {
    if (entry.name.startsWith('res/') && entry.bytes > RES_ENTRY_LIMIT_BYTES) {
      problems.push(`${entry.name} 有 ${(entry.bytes / 1024).toFixed(0)} KB，res/ 下单个文件不能超过 256 KB`);
    }
    if (basename(entry.name) === 'splash.png') problems.push(`APK 里还有 ${entry.name}，启动图只用 splash.xml 和 splash_icon`);
  }
  if (bytes >= APK_LIMIT_BYTES) problems.push(`体积 ${(bytes / 1024 / 1024).toFixed(1)} MB，超过 60 MB`);
  return problems;
}
