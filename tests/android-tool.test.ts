import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  APK_LIMIT_BYTES,
  assertApk,
  findJdk21,
  findSdk,
  gradleUserHome,
  isJdk21Release,
  mirrorUrl,
  parseAaptList,
  parseBadging,
  parseWrapperProperties,
  seedAction,
  seedGradleWrapper,
  wrapperDistHash,
  wrapperZipPath,
  type ApkEntry,
} from '../scripts/lib/android-tool';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  dirs.length = 0;
});

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mz-jdk-'));
  dirs.push(dir);
  return dir;
}

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

const BADGING = [
  "package: name='com.mengzhua.kahe' versionCode='1' versionName='0.1.0' platformBuildVersionName='16'",
  "sdkVersion:'26'",
  "targetSdkVersion:'37'",
  "application-label:'萌爪卡盒'",
  "application: label='萌爪卡盒' icon='res/mipmap-xxxhdpi-v4/ic_launcher.png'",
].join('\n');

const RESOURCES = [
  'com.mengzhua.kahe:mipmap/ic_launcher:',
  'com.mengzhua.kahe:mipmap/ic_launcher_round:',
  'com.mengzhua.kahe:mipmap/ic_launcher_foreground:',
  'com.mengzhua.kahe:drawable/splash:',
  'com.mengzhua.kahe:drawable/splash_icon:',
].join('\n');

const PORTRAIT = 'android:screenOrientation="portrait"';

const OFFICIAL_URL = 'https://services.gradle.org/distributions/gradle-9.8.2-all.zip';
const OFFICIAL_SHA = 'a1bb7e9651ef09e4cd9a62d471564e0ee23b5757e5f21fd7358d7cfc21018fdf';

/** 和仓库里的 android/gradle/wrapper/gradle-wrapper.properties 同样的写法 */
function wrapperProperties(sha: string): string {
  return [
    'distributionBase=GRADLE_USER_HOME',
    'distributionPath=wrapper/dists',
    'distributionUrl=https\\://services.gradle.org/distributions/gradle-9.8.2-all.zip',
    'networkTimeout=600000',
    `distributionSha256Sum=${sha}`,
    'zipStoreBase=GRADLE_USER_HOME',
    '',
  ].join('\r\n');
}

/** 摘自调试包的 aapt list -v：表头、几行文件、表尾 */
const AAPT_LIST = [
  'Archive:  android\\app\\build\\outputs\\apk\\debug\\app-debug.apk',
  ' Length   Method    Size  Ratio   Offset      Date  Time  CRC-32    Name',
  '--------  ------  ------- -----  -------      ----  ----  ------    ----',
  '      56  Deflate      51   9%         0  01-01-81 01:01  c0d759cc  META-INF/com/android/build/gradle/app-metadata.properties',
  ' 9449108  Deflate 3606534  62%       138  01-01-81 01:01  b02e0c5f  classes.dex',
  '     388  Deflate     216  44%   8970825  01-01-81 01:01  6270df64  res/anim/abc_fade_in.xml',
  '     272  Stored      272   0%   8991682  01-01-81 01:01  e0e00b8a  res/drawable-hdpi-v4/abc_ab_share_pack_mtrl_alpha.9.png',
  '  152926  Stored   152926   0%   9500000  01-01-81 01:01  0123abcd  res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png',
  '--------          -------  ---                            -------',
  '16972656          10028377  41%                            529 files',
  '',
].join('\r\n');

const ENTRIES: ApkEntry[] = [
  { name: 'classes.dex', bytes: 9449108 },
  { name: 'res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png', bytes: 152926 },
];

describe('安卓工具', () => {
  it('只认 JDK 21，系统 JAVA_HOME 是 25 时去 Microsoft 目录里找', () => {
    expect(isJdk21Release('JAVA_VERSION="21.0.13.1"\n')).toBe(true);
    expect(isJdk21Release('JAVA_VERSION="25.0.3"\n')).toBe(false);
    const root = temp();
    const jdk25 = join(root, 'jdk-25');
    const jdk21 = join(root, 'jdk-21.0.13.1');
    mkdirSync(join(jdk25, 'bin'), { recursive: true });
    mkdirSync(join(jdk21, 'bin'), { recursive: true });
    writeFileSync(join(jdk25, 'release'), 'JAVA_VERSION="25.0.3"\n');
    writeFileSync(join(jdk21, 'release'), 'JAVA_VERSION="21.0.13.1"\n');
    writeFileSync(join(jdk25, 'bin', 'java.exe'), '');
    writeFileSync(join(jdk21, 'bin', 'java.exe'), '');
    const home25 = join(root, 'home25');
    mkdirSync(home25);
    writeFileSync(join(home25, 'release'), 'JAVA_VERSION="25.0.3"\n');
    expect(findJdk21(home25, root)).toBe(jdk21);
  });

  it('sdk.dir 优先于默认安装目录', () => {
    const sdk = temp();
    expect(findSdk(`sdk.dir=${sdk.replace(/\\/g, '\\\\')}\n`, undefined)).toBe(sdk);
    expect(findSdk(null, join(temp(), 'missing'))).toBeNull();
  });

  it('badging 对得上包名、版本和权限；有 INTERNET 或超过 60 MB 就报', () => {
    const info = parseBadging(BADGING);
    expect(assertApk(info, PORTRAIT, RESOURCES, 20 * 1024 * 1024, ENTRIES)).toEqual([]);
    const withNet = parseBadging(`${BADGING}\nuses-permission: name='android.permission.INTERNET'`);
    expect(assertApk(withNet, PORTRAIT, RESOURCES, 1024, ENTRIES).join('\n')).toContain('INTERNET');
    expect(assertApk(info, PORTRAIT, RESOURCES, APK_LIMIT_BYTES, ENTRIES).join('\n')).toContain('60 MB');
  });

  it('aapt list -v 读出每个文件的名字和解压后的大小，表头表尾不算', () => {
    expect(parseAaptList(AAPT_LIST)).toEqual([
      { name: 'META-INF/com/android/build/gradle/app-metadata.properties', bytes: 56 },
      { name: 'classes.dex', bytes: 9449108 },
      { name: 'res/anim/abc_fade_in.xml', bytes: 388 },
      { name: 'res/drawable-hdpi-v4/abc_ab_share_pack_mtrl_alpha.9.png', bytes: 272 },
      { name: 'res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png', bytes: 152926 },
    ]);
    expect(() => parseAaptList('Archive:  x.apk\n')).toThrow();
  });

  it('缺启动图图标、res/ 下有超过 256 KB 的文件、还留着 splash.png 都要报', () => {
    const info = parseBadging(BADGING);
    const noIcon = RESOURCES.replace('com.mengzhua.kahe:drawable/splash_icon:', '');
    expect(assertApk(info, PORTRAIT, noIcon, 1024, ENTRIES).join('\n')).toContain('drawable/splash_icon');
    // dex 不在 res/ 下，再大也不算；res/ 下正好 256 KB 不报，多 1 字节就报
    const edge = [...ENTRIES, { name: 'res/a.png', bytes: 256 * 1024 }];
    expect(assertApk(info, PORTRAIT, RESOURCES, 1024, edge)).toEqual([]);
    const big = [...ENTRIES, { name: 'res/Zx.png', bytes: 256 * 1024 + 1 }];
    expect(assertApk(info, PORTRAIT, RESOURCES, 1024, big).join('\n')).toContain('res/Zx.png');
    const splash = [...ENTRIES, { name: 'res/drawable-port-xxhdpi-v4/splash.png', bytes: 1000 }];
    expect(assertApk(info, PORTRAIT, RESOURCES, 1024, splash).join('\n')).toContain('splash.png');
  });
});

describe('Gradle 包装器缓存', () => {
  it('从包装器配置里读出官方地址和 sha256，去掉 \\: 转义', () => {
    expect(parseWrapperProperties(wrapperProperties(OFFICIAL_SHA))).toEqual({ url: OFFICIAL_URL, sha256: OFFICIAL_SHA });
    expect(() => parseWrapperProperties('distributionUrl=https\\://x/gradle.zip\n')).toThrow('distributionSha256Sum');
    expect(() => parseWrapperProperties(`distributionSha256Sum=${OFFICIAL_SHA}\n`)).toThrow('distributionUrl');
  });

  it('缓存目录名是地址 MD5 的 36 进制，和包装器算的一样', () => {
    const md5 = createHash('md5').update(OFFICIAL_URL).digest('hex');
    expect(BigInt(`0x${md5}`).toString(36)).toBe('5xecsnx1v1ypz0za8yyzm2yym');
    expect(wrapperDistHash(OFFICIAL_URL)).toBe('5xecsnx1v1ypz0za8yyzm2yym');
    const home = join('C:', 'Users', 'someone', '.gradle');
    expect(wrapperZipPath(home, OFFICIAL_URL)).toBe(
      join(home, 'wrapper', 'dists', 'gradle-9.8.2-all', '5xecsnx1v1ypz0za8yyzm2yym', 'gradle-9.8.2-all.zip'),
    );
  });

  it('GRADLE_USER_HOME 优先，没有就用主目录下的 .gradle', () => {
    expect(gradleUserHome('D:\\gradle-home', 'C:\\Users\\someone')).toBe('D:\\gradle-home');
    expect(gradleUserHome(undefined, 'C:\\Users\\someone')).toBe(join('C:\\Users\\someone', '.gradle'));
    expect(gradleUserHome('  ', 'C:\\Users\\someone')).toBe(join('C:\\Users\\someone', '.gradle'));
  });

  it('镜像只换掉域名和目录，不去 services.gradle.org', () => {
    expect(mirrorUrl(OFFICIAL_URL)).toBe('https://mirrors.cloud.tencent.com/gradle/gradle-9.8.2-all.zip');
  });

  it('有 .ok 就算装好；zip 的 sha256 对就交给包装器；否则下载', () => {
    expect(seedAction(true, null, OFFICIAL_SHA)).toBe('installed');
    expect(seedAction(true, 'bad', OFFICIAL_SHA)).toBe('installed');
    expect(seedAction(false, OFFICIAL_SHA.toUpperCase(), OFFICIAL_SHA)).toBe('ready');
    expect(seedAction(false, 'bad', OFFICIAL_SHA)).toBe('download');
    expect(seedAction(false, null, OFFICIAL_SHA)).toBe('download');
  });

  it('预置缓存：下到 .part 校验后改名，第二次跳过；装好后只认 .ok', () => {
    const home = temp();
    const props = wrapperProperties(sha256('fake gradle zip'));
    const zip = wrapperZipPath(home, OFFICIAL_URL);
    const urls: string[] = [];
    const download = (url: string, dest: string): void => {
      urls.push(url);
      writeFileSync(dest, 'fake gradle zip');
    };
    expect(seedGradleWrapper({ userHome: home, properties: props, download })).toBe('download');
    expect(urls).toEqual(['https://mirrors.cloud.tencent.com/gradle/gradle-9.8.2-all.zip']);
    expect(readFileSync(zip, 'utf8')).toBe('fake gradle zip');
    expect(existsSync(`${zip}.part`)).toBe(false);
    expect(seedGradleWrapper({ userHome: home, properties: props, download })).toBe('ready');
    // 包装器解压后会删掉 zip，只留 .ok
    rmSync(zip);
    writeFileSync(`${zip}.ok`, '');
    expect(seedGradleWrapper({ userHome: home, properties: props, download })).toBe('installed');
    expect(urls).toHaveLength(1);
  });

  it('下载的 sha256 不对：删掉 .part，不留 zip，中文报错', () => {
    const home = temp();
    const props = wrapperProperties(sha256('fake gradle zip'));
    const zip = wrapperZipPath(home, OFFICIAL_URL);
    const download = (_url: string, dest: string): void => writeFileSync(dest, 'truncated');
    expect(() => seedGradleWrapper({ userHome: home, properties: props, download })).toThrow(/sha256.*不对/);
    expect(existsSync(`${zip}.part`)).toBe(false);
    expect(existsSync(zip)).toBe(false);
  });
});
