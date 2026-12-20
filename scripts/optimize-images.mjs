#!/usr/bin/env node
/**
 * Batch-resizes images in public/images/ice-creams/ to max 1200px wide
 * while keeping exact filenames intact so data/menu.json stays in sync.
 *
 * Usage:
 *   npm install -D sharp
 *   npm run optimize-images
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const TARGET_DIR = path.join(process.cwd(), 'public', 'images', 'ice-creams');
const MAX_WIDTH = 1200;
const JPEG_QUALITY = 82;

async function run() {
  let entries;
  try {
    entries = await fs.readdir(TARGET_DIR);
  } catch {
    console.error(`Folder not found: ${TARGET_DIR}`);
    process.exit(1);
  }

  let totalBefore = 0;
  let totalAfter = 0;
  let processed = 0;

  for (const file of entries) {
    const ext = path.extname(file).toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;

    const fullPath = path.join(TARGET_DIR, file);
    const statBefore = await fs.stat(fullPath);
    totalBefore += statBefore.size;

    const inputBuffer = await fs.readFile(fullPath);
    let pipeline = sharp(inputBuffer)
      .rotate() // auto-orient EXIF
      .resize({ width: MAX_WIDTH, withoutEnlargement: true });

    if (ext === '.jpg' || ext === '.jpeg') {
      pipeline = pipeline.jpeg({ quality: JPEG_QUALITY, mozjpeg: true });
    } else if (ext === '.png') {
      pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 85 });
    } else if (ext === '.webp') {
      pipeline = pipeline.webp({ quality: 82 });
    }

    const outputBuffer = await pipeline.toBuffer();

    // Only overwrite if the optimized file is smaller
    if (outputBuffer.length < statBefore.size) {
      await fs.writeFile(fullPath, outputBuffer);
      totalAfter += outputBuffer.length;
      const savedPct = (((statBefore.size - outputBuffer.length) / statBefore.size) * 100).toFixed(1);
      console.log(
        `Optimized ${file}: ${(statBefore.size / 1024 / 1024).toFixed(2)} MB -> ${(outputBuffer.length / 1024).toFixed(0)} KB (-${savedPct}%)`
      );
    } else {
      totalAfter += statBefore.size;
      console.log(`Skipped ${file} (already optimized)`);
    }
    processed++;
  }

  console.log(
    `\nDone! Processed ${processed} images: ${(totalBefore / 1024 / 1024).toFixed(2)} MB -> ${(totalAfter / 1024 / 1024).toFixed(2)} MB`
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
