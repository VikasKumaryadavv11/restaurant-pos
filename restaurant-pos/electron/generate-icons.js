/**
 * generate-icons.js
 * Converts icon.svg → icon.ico (multi-size) + icon.png (512x512) + tray.png (32x32)
 *
 * Run once before building:
 *   node generate-icons.js
 *
 * Requires:
 *   npm install --save-dev sharp png-to-ico
 */

const path  = require('path');
const fs    = require('fs');

async function main() {
  let sharp, pngToIco;

  try {
    sharp    = require('sharp');
    pngToIco = require('png-to-ico');
  } catch {
    console.error('Missing dependencies. Run: npm install --save-dev sharp png-to-ico');
    process.exit(1);
  }

  const assetsDir = path.join(__dirname, 'assets', 'icons');
  fs.mkdirSync(assetsDir, { recursive: true });

  const svgPath = path.join(__dirname, 'assets', 'icon.svg');
  const svgBuf  = fs.readFileSync(svgPath);

  console.log('Generating icons…');

  // 512×512 PNG (used by electron-builder for Linux/macOS)
  await sharp(svgBuf).resize(512, 512).png().toFile(path.join(assetsDir, 'icon.png'));
  console.log('✓ icon.png (512×512)');

  // 32×32 tray icon
  await sharp(svgBuf).resize(32, 32).png().toFile(path.join(assetsDir, 'tray.png'));
  console.log('✓ tray.png (32×32)');

  // Generate multiple PNG sizes for ICO
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const pngBuffers = await Promise.all(
    icoSizes.map(size => sharp(svgBuf).resize(size, size).png().toBuffer())
  );

  // Build ICO file
  const icoBuffer = await pngToIco(pngBuffers);
  fs.writeFileSync(path.join(assetsDir, 'icon.ico'), icoBuffer);
  console.log('✓ icon.ico (multi-size: 16,24,32,48,64,128,256)');

  // Installer icon (same as main icon)
  fs.copyFileSync(
    path.join(assetsDir, 'icon.ico'),
    path.join(assetsDir, 'installer.ico')
  );
  console.log('✓ installer.ico');

  console.log('\nAll icons generated in:', assetsDir);
}

main().catch(err => {
  console.error('Icon generation failed:', err.message);
  process.exit(1);
});
