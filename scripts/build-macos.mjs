import { mkdir, writeFile, cp, readFile, mkdtemp, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

if (process.platform !== 'darwin') throw new Error('App này cần build trên macOS.');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const {version}=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
// iCloud Drive can reattach FinderInfo while codesign is reading an app in Documents.
const staging = await mkdtemp(resolve(tmpdir(), 'phatquoc-app-'));
const app = resolve(staging, 'Phật Quốc 3D.app');
const destination = resolve(root, 'dist/macos/Phật Quốc 3D.app');
const cache = resolve(root, '.data/swift-cache');
const temporary = resolve(root, '.data/app-build');
const contents = resolve(app, 'Contents');
const resources = resolve(contents, 'Resources');
for (const dir of [cache, temporary, resolve(contents, 'MacOS'), resources]) await mkdir(dir, { recursive: true });
const run = (command, args) => execFileSync(command, args, { cwd: root, stdio: 'inherit' });
run('/usr/bin/swiftc', ['-O', '-module-cache-path', cache, '-target', `${process.arch === 'arm64' ? 'arm64' : 'x86_64'}-apple-macosx13.0`,
  'desktop/PhatQuoc.swift', '-o', resolve(contents, 'MacOS/PhatQuoc')]);
const png = resolve(root, 'desktop/PhatQuoc-icon.png');
const iconset = resolve(temporary, 'PhatQuoc.iconset');
await mkdir(iconset, { recursive: true });
for (const n of [16, 32, 128, 256, 512]) for (const scale of [1, 2]) {
  run('/usr/bin/sips', ['-z', String(n * scale), String(n * scale), png, '--out', resolve(iconset, `icon_${n}x${n}${scale === 2 ? '@2x' : ''}.png`)]);
}
run('/usr/bin/iconutil', ['-c', 'icns', iconset, '-o', resolve(resources, 'PhatQuoc.icns')]);
// Keep the checked-in web icons and the already-built localhost client in sync with the Dock icon.
for (const [size, name] of [[32, 'phat-quoc-favicon.png'], [256, 'phat-quoc-icon.png']]) {
  const image = resolve(iconset, `icon_${size}x${size}.png`);
  await cp(image, resolve(root, 'client/public', name));
  await cp(image, resolve(root, 'dist/client', name));
}
await writeFile(resolve(resources, 'launcher.json'), JSON.stringify({ projectPath: root, nodePath: process.execPath }, null, 2));
await writeFile(resolve(contents, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Phật Quốc 3D</string>
<key>CFBundleDisplayName</key><string>Phật Quốc 3D</string>
<key>CFBundleIdentifier</key><string>local.phatquoc.game</string>
<key>CFBundleExecutable</key><string>PhatQuoc</string>
<key>CFBundleIconFile</key><string>PhatQuoc.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>${version}</string>
<key>CFBundleVersion</key><string>7</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSDocumentsFolderUsageDescription</key><string>Phật Quốc 3D cần đọc dự án và lưu tiến độ xây chùa trong thư mục Documents/ChatGPT/Phật Quốc 3D.</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>\n`);
await cp(resolve(root, 'docs/DESKTOP-APP.md'), resolve(resources, 'CACH-DUNG.md'));
run('/usr/bin/codesign', ['--force', '--sign', '-', app]);
run('/usr/bin/codesign', ['--verify', '--strict', app]);
await mkdir(dirname(destination), { recursive:true });
run('/usr/bin/ditto', ['--norsrc', '--noextattr', app, destination]);
run('/usr/bin/codesign', ['--verify', destination]);
await rm(staging, {recursive:true,force:true});
console.log(`App đã tạo: ${destination}`);
