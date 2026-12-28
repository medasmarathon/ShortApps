// Builds dist/wobblets-abc.apk straight with the Android SDK tools. No Gradle, no downloads, a few seconds.
//   npm run apk               build
//   npm run apk -- --install  build, then install on the connected phone
// Needs: a JDK (11+) and an Android SDK with one build-tools (30+) and one platform (android-30+).
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const fail = (msg) => { console.error(`\n${msg}`); process.exit(1); };

const sdk = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'), join(homedir(), 'Library/Android/sdk'), join(homedir(), 'Android/Sdk')]
  .find((p) => p && existsSync(join(p, 'build-tools')));
if (!sdk) fail('Android SDK not found. Set ANDROID_HOME.');

const byVersion = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const newest = (dir, ok) => readdirSync(join(sdk, dir)).filter(ok).sort(byVersion).pop();
const toolsName = newest('build-tools', (n) => parseInt(n, 10) >= 30);
const platformName = newest('platforms', (n) => /^android-\d+$/.test(n) && Number(n.slice(8)) >= 30 && existsSync(join(sdk, 'platforms', n, 'android.jar')));
if (!toolsName || !platformName) fail('Install a build-tools (30+) and a platform (android-30+) with sdkmanager.');
const tools = join(sdk, 'build-tools', toolsName);
const androidJar = join(sdk, 'platforms', platformName, 'android.jar');

const exe = (name) => (win ? `${name}.exe` : name);
const jdk = (name) => (process.env.JAVA_HOME && existsSync(join(process.env.JAVA_HOME, 'bin', exe(name))) ? join(process.env.JAVA_HOME, 'bin', exe(name)) : name);
// d8 and apksigner ship as .bat wrappers on Windows; calling their jars directly avoids quoting trouble.
const jar = (name, ...args) => run(jdk('java'), ['-cp', join(tools, 'lib', name), ...args]);
function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8' });
  if (r.error || r.status !== 0) fail(`${cmd} ${args.join(' ')}\n${r.error || ''}${r.stdout || ''}${r.stderr || ''}`);
  return r.stdout;
}

const work = join(root, 'build'), dist = join(root, 'dist'), src = join(root, 'android');
rmSync(work, { recursive: true, force: true });
['classes', 'assets', 'dex'].forEach((d) => mkdirSync(join(work, d), { recursive: true }));
mkdirSync(dist, { recursive: true });
console.log(`build-tools ${toolsName}, ${platformName}`);

// 1. The web app becomes the APK's assets.
cpSync(join(root, 'web'), join(work, 'assets'), { recursive: true });

// 2. Resources and manifest.
const aapt2 = join(tools, exe('aapt2'));
run(aapt2, ['compile', '--dir', join(src, 'res'), '-o', join(work, 'res.zip')]);
run(aapt2, ['link', '-I', androidJar, '--manifest', join(src, 'AndroidManifest.xml'), '-o', join(work, 'raw.apk'), join(work, 'res.zip')]);

// 3. The one Java class.
run(jdk('javac'), ['-nowarn', '-source', '8', '-target', '8', '-Xlint:-options', '-bootclasspath', [androidJar, join(tools, 'core-lambda-stubs.jar')].join(delimiter), '-d', join(work, 'classes'), join(src, 'src/com/neungaming/wobblets/MainActivity.java')]);
const classDir = join(work, 'classes/com/neungaming/wobblets');
jar('d8.jar', 'com.android.tools.r8.D8', '--release', '--min-api', '24', '--lib', androidJar, '--output', join(work, 'dex'), ...readdirSync(classDir).map((f) => join(classDir, f)));
// Assets go in with jar, not aapt2: on Windows aapt2 stores nested files as "css\app.css", which Android cannot open.
run(jdk('jar'), ['uMf', join(work, 'raw.apk'), '-C', join(work, 'dex'), 'classes.dex', '-C', work, 'assets']);
const listing = run(jdk('jar'), ['tf', join(work, 'raw.apk')]).split(/\r?\n/);
for (const need of ['classes.dex', 'assets/index.html', 'assets/css/app.css', 'assets/js/main.js', 'assets/js/games/trace.js', 'assets/pics/apple.svg']) {
  if (!listing.includes(need)) fail(`The APK is missing ${need}`);
}

// 4. Align and sign. The key is made once and kept out of git; keep it, or phones will refuse updates.
run(join(tools, exe('zipalign')), ['-f', '-p', '4', join(work, 'raw.apk'), join(work, 'aligned.apk')]);
const key = process.env.WOBBLETS_KEYSTORE || join(root, 'android', 'wobblets.keystore');
const pass = process.env.WOBBLETS_KEYSTORE_PASS || 'wobblets';
if (!existsSync(key)) {
  run(jdk('keytool'), ['-genkeypair', '-keystore', key, '-storepass', pass, '-keypass', pass, '-alias', 'wobblets', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Wobblets ABC']);
  console.log(`made a signing key: ${key}`);
}
const apk = join(dist, 'wobblets-abc.apk');
jar('apksigner.jar', 'com.android.apksigner.ApkSignerTool', 'sign', '--ks', key, '--ks-pass', `pass:${pass}`, '--ks-key-alias', 'wobblets', '--out', apk, join(work, 'aligned.apk'));
jar('apksigner.jar', 'com.android.apksigner.ApkSignerTool', 'verify', apk);
rmSync(`${apk}.idsig`, { force: true });
rmSync(work, { recursive: true, force: true });
console.log(`${apk}  (${(statSync(apk).size / 1024).toFixed(0)} KB)`);

if (process.argv.includes('--install')) {
  const sdkAdb = join(sdk, 'platform-tools', exe('adb'));
  console.log(run(existsSync(sdkAdb) ? sdkAdb : 'adb', ['install', '-r', apk]));
}
