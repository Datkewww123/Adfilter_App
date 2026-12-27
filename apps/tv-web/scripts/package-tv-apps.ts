import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

function copyDirContents(srcDir: string, destDir: string): void {
  mkdirSync(destDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = join(srcDir, entry.name);
    const destPath = join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirContents(srcPath, destPath);
    } else if (entry.isFile()) {
      writeFileSync(destPath, readFileSync(srcPath));
    }
  }
}

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(appRoot, 'public');
const tizenConfigPath = join(appRoot, 'platforms', 'tizen', 'config.xml');
const webosAppInfoPath = join(appRoot, 'platforms', 'webos', 'appinfo.json');
const distRoot = join(appRoot, 'dist');
const tizenOutDir = join(distRoot, 'tizen');
const webosOutDir = join(distRoot, 'webos');

if (!existsSync(publicDir) || !existsSync(tizenConfigPath) || !existsSync(webosAppInfoPath)) {
  throw new Error('Missing apps/tv-web public assets or platform manifests.');
}

rmSync(distRoot, { recursive: true, force: true });
mkdirSync(tizenOutDir, { recursive: true });
mkdirSync(webosOutDir, { recursive: true });

// 1. Đóng gói staging Samsung Tizen (.wgt)
copyDirContents(publicDir, tizenOutDir);
writeFileSync(join(tizenOutDir, 'config.xml'), readFileSync(tizenConfigPath));
const tizenXml = readFileSync(tizenConfigPath, 'utf8');
if (!tizenXml.includes('tv-samsung') || !tizenXml.includes('hwkey-event="enable"')) {
  throw new Error('Invalid Tizen config.xml: missing tv-samsung profile or hwkey-event');
}
writeFileSync(
  join(tizenOutDir, 'PACKAGE_README.txt'),
  'Build .wgt: tizen package -t wgt -s <SamsungCertProfile> -o . -- dist/tizen\n',
);

// 2. Đóng gói staging LG webOS (.ipk)
copyDirContents(publicDir, webosOutDir);
writeFileSync(join(webosOutDir, 'appinfo.json'), readFileSync(webosAppInfoPath));
const webosInfo = JSON.parse(readFileSync(webosAppInfoPath, 'utf8')) as {
  id?: string;
  version?: string;
  disableBackHistoryAPI?: boolean;
};
if (!webosInfo.id || !webosInfo.version || webosInfo.disableBackHistoryAPI !== true) {
  throw new Error('Invalid webOS appinfo.json: missing id/version/disableBackHistoryAPI');
}
writeFileSync(
  join(webosOutDir, 'PACKAGE_README.txt'),
  'Build .ipk: ares-package dist/webos -o dist/\n',
);

console.log(
  `TV Web staging packaged OK -> tizen=dist/tizen (ready for .wgt), ` +
    `webos=dist/webos (id=${webosInfo.id}, v${webosInfo.version}, ready for .ipk)`,
);
