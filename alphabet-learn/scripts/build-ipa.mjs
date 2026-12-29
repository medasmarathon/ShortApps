// Builds dist/wobblets-abc.ipa for iPhone and iPad. No Mac and no Xcode needed, a few seconds.
//   npm run ipa
//   npm run ipa -- --simulator   on a Mac: dist/Wobblets.app for the iPhone simulator (used by the GitHub check)
// Needs Zig, which brings a C compiler and linker for Apple systems:  pip install ziglang==0.16.0
// (0.17.1 cannot link this app: "could not calculate size of lazy binding section").
// The result is not signed by Apple. A sideloading app signs it with your Apple ID while installing (see README).
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, crc32 } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'ios'), work = join(root, 'build', 'ios'), dist = join(root, 'dist'), sdk = join(work, 'sdk');
const fail = (msg) => { console.error(`\n${msg}`); process.exit(1); };
const OLDEST = '14.0'; // keep in step with MinimumOSVersion in Info.plist
const sim = process.argv.includes('--simulator') ? '-simulator' : '';
const intel = sim && (process.env.SIM_ARCH || process.arch) === 'x64'; // the simulator runs the Mac's own kind of code

const zig = [[process.env.ZIG], ['zig'], ['python', '-m', 'ziglang'], ['python3', '-m', 'ziglang'], ['py', '-m', 'ziglang']]
  .find((c) => c[0] && spawnSync(c[0], [...c.slice(1), 'version']).status === 0);
if (!zig) fail('Zig not found. Install it with:  pip install ziglang==0.16.0   (or set ZIG to its path)');
function cc(args) {
  const r = spawnSync(zig[0], [...zig.slice(1), 'cc', '-target', `${intel ? 'x86_64' : 'aarch64'}-ios.${OLDEST}${sim}`, ...args], { cwd: root, encoding: 'utf8' });
  if (r.error || r.status !== 0) fail(`zig cc ${args.join(' ')}\n${r.error || ''}${r.stdout || ''}${r.stderr || ''}`);
}

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(dist, { recursive: true });

// 1. The linker must know which system library each symbol lives in. Normally Apple's SDK says so; these are the
//    few we use. If the linker reports an undefined symbol after a change to main.m, add it here.
const libs = {
  'usr/lib/libSystem.tbd': ['/usr/lib/libSystem.B.dylib', 'dyld_stub_binder _dlsym __dispatch_main_q _dispatch_async __NSConcreteStackBlock __NSConcreteGlobalBlock __Block_object_assign __Block_object_dispose __Unwind_Resume'],
  'usr/lib/libobjc.tbd': ['/usr/lib/libobjc.A.dylib', `__objc_empty_cache _objc_alloc _objc_alloc_init _objc_autoreleasePoolPop
    _objc_autoreleasePoolPush _objc_lookUpClass _objc_msgSend _objc_msgSend_stret _objc_msgSendSuper2 _objc_release _objc_retain
    _objc_retainAutoreleasedReturnValue _objc_storeStrong _objc_unsafeClaimAutoreleasedReturnValue _objc_autoreleaseReturnValue _objc_destroyWeak _objc_loadWeakRetained _objc_storeWeak`, 'NSObject'],
};
const frameworks = {
  UIKit: ['_UIApplicationMain', 'UIResponder UIViewController'],
  CoreFoundation: ['___CFConstantStringClassReference'],
  Foundation: [], WebKit: [], AVFoundation: [], Speech: [],
};
for (const [name, has] of Object.entries(frameworks)) {
  const path = `System/Library/Frameworks/${name}.framework/${name}`;
  libs[`${path}.tbd`] = [`/${path}`, ...has];
}
for (const [file, [installed, symbols = '', classes = '']] of Object.entries(libs)) {
  const list = (s) => s.split(/\s+/).filter(Boolean).join(', ');
  mkdirSync(dirname(join(sdk, file)), { recursive: true });
  writeFileSync(join(sdk, file), `--- !tapi-tbd
tbd-version:     4
targets:         [ ${intel ? 'x86_64' : 'arm64'}-ios${sim} ]
install-name:    '${installed}'
exports:
  - targets:         [ ${intel ? 'x86_64' : 'arm64'}-ios${sim} ]
    symbols:         [ ${list(symbols)} ]
    objc-classes:    [ ${list(classes)} ]
...
`);
}

// 2. The one native file.
const object = join(work, 'main.o'), program = join(work, 'Wobblets');
cc(['-fobjc-arc', '-fblocks', '-Os', '-Wall', '-Werror', '-c', join(src, 'main.m'), '-o', object]);
cc([`--sysroot=${sdk}`, '-L/usr/lib', `-F${join(sdk, 'System/Library/Frameworks')}`, object, '-o', program, '-lobjc',
  ...Object.keys(frameworks).flatMap((f) => ['-framework', f]), '-Wl,-headerpad,0x1000', '-Wl,-s']);

// 3. An .ipa is a zip of Payload/<name>.app. Written here because the program must be marked executable,
//    which zip tools on Windows cannot do.
const files = [['Wobblets', readFileSync(program), 0o755], ['PkgInfo', Buffer.from('APPL????')]];
for (const f of readdirSync(src)) if (/\.png$|^Info\.plist$/.test(f)) files.push([f, readFileSync(join(src, f))]);
const web = join(root, 'web');
for (const e of readdirSync(web, { recursive: true, withFileTypes: true })) {
  const full = join(e.parentPath, e.name);
  if (e.isFile()) files.push([`www/${relative(web, full).split(sep).join('/')}`, readFileSync(full)]);
}
if (sim) {
  const app = join(dist, 'Wobblets.app');
  rmSync(app, { recursive: true, force: true });
  for (const [name, body, mode = 0o644] of files) {
    mkdirSync(dirname(join(app, name)), { recursive: true });
    writeFileSync(join(app, name), body);
    chmodSync(join(app, name), mode);
  }
  rmSync(work, { recursive: true, force: true });
  console.log(app);
  process.exit();
}
const ipa = join(dist, 'wobblets-abc.ipa');
writeFileSync(ipa, zip(files.map(([name, body, mode = 0o644]) => ({ name: `Payload/Wobblets.app/${name}`, body, mode }))));
rmSync(work, { recursive: true, force: true });
console.log(`${ipa}  (${(statSync(ipa).size / 1024).toFixed(0)} KB)`);

function zip(entries) {
  const parts = [], index = [];
  let at = 0;
  for (const { name, body, mode } of entries) {
    const path = Buffer.from(name), packed = deflateRawSync(body, { level: 9 });
    const same = Buffer.alloc(26); // the fields shared by the local header and the index
    same.writeUInt16LE(20, 0); // needs zip 2.0
    same.writeUInt16LE(8, 4); // deflate
    same.writeUInt16LE(0x21, 8); // 1 January 1980, so equal input gives an equal file
    same.writeUInt32LE(crc32(body), 10);
    same.writeUInt32LE(packed.length, 14);
    same.writeUInt32LE(body.length, 18);
    same.writeUInt16LE(path.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(((0o100000 | mode) << 16) >>> 0, 6); // a regular file with Unix permissions
    tail.writeUInt32LE(at, 10);
    index.push(Buffer.from('PK\x01\x02'), Buffer.from([20, 3]), same, tail, path); // 3: made on Unix
    parts.push(Buffer.from('PK\x03\x04'), same, path, packed);
    at += 30 + path.length + packed.length;
  }
  const toc = Buffer.concat(index), end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(toc.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, toc, end]);
}
