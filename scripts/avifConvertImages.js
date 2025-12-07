const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const inputDir = path.join(__dirname, '../src/assets');
const outputDir = path.join(__dirname, '../src/assets/avif');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

fs.readdirSync(inputDir).forEach(file => {
  const ext = path.extname(file).toLowerCase();
  if (['.jpg', '.jpeg', '.png'].includes(ext)) {
    const inputPath = path.join(inputDir, file);
    const outputPath = path.join(
      outputDir,
      `${path.basename(file, ext)}.avif`
    );

    sharp(inputPath)
      .avif({ quality: 50 }) // качество от 0 до 100
      .toFile(outputPath)
      .then(() =>
        console.log(`Converted: ${file} → ${outputPath}`)
      )
      .catch(err =>
        console.error(`Error converting ${file}:`, err)
      );
  }
});
