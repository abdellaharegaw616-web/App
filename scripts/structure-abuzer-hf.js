#!/usr/bin/env node
'use strict';

/**
 * Recursively structures ALL audio, PDF, and image files inside a source directory
 * (e.g. C:\Users\STUDENT\Desktop\AbuzerHassen) into the exact Hugging Face layout:
 *
 *   <outDir>/
 *     audio/<seriesId>/<safeFilename>
 *     pdfs/<seriesId>/<safeFilename>.pdf
 *     images/<safeImageName>
 *     catalog/catalog.json
 *     metadata/series_summary.json
 *     metadata.json
 *
 * Usage:
 *   node scripts/structure-abuzer-hf.js "C:\Users\STUDENT\Desktop\AbuzerHassen"
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  decodeHtmlEntities,
  parseDurationToSec,
  parseSizeToBytes,
  detectSeriesTitle,
  cleanTitle,
} = require('./fetch-telegram-channel.js');

const CHANNEL = 'Abuzarehassenlmam';
const HF_RESOLVE = 'https://huggingface.co/datasets/AbdellahO/ABUZER/resolve/main';

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.ogg', '.opus', '.wav', '.aac', '.amr', '.flac']);
const PDF_EXTS = new Set(['.pdf']);
const IMG_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function parseTelegramExportDate(raw) {
  if (!raw) return '';
  const m = raw
    .trim()
    .match(/^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s+GMT([+-]\d{2}:\d{2})$/);
  if (!m) return raw.trim();
  const [, dd, mm, yyyy, hh, min, ss, tz] = m;
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}${tz}`;
}

function slugifySeries(title) {
  if (!title || title === 'Other' || title === 'Other / ሌሎች') return 'other';
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (ascii && ascii.length >= 3) return ascii;
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return `series-${hash.toString(16)}`;
}

function asciiSafeName(indexOrId, originalName, fallbackExt) {
  const ext = path.extname(originalName || '').toLowerCase() || fallbackExt;
  const base = path.basename(originalName || '', path.extname(originalName || ''));
  const ascii = base
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii ? `${indexOrId}-${ascii}${ext}` : `item-${indexOrId}${ext}`;
}

function parseExportHtmlFile(html) {
  const blocks = html.split(/<div class="message default clearfix[^"]*"\s+id="message(\d+)"/);
  const items = [];
  for (let i = 1; i < blocks.length; i += 2) {
    const postId = parseInt(blocks[i], 10);
    const body = blocks[i + 1] || '';
    if (!Number.isFinite(postId)) continue;

    const dateMatch = body.match(/<div class="pull_right date details" title="([^"]+)">/);
    const date = dateMatch ? parseTelegramExportDate(dateMatch[1]) : '';
    const textMatch = body.match(/<div class="text">([\s\S]*?)<\/div>/);
    const textNotes = textMatch ? decodeHtmlEntities(textMatch[1]) : '';
    const hrefMatch = body.match(/href="(files\/[^"]+)"/);
    const relHref = hrefMatch ? decodeHtmlEntities(hrefMatch[1]) : '';
    const titleMatch = body.match(/<div class="title bold">([\s\S]*?)<\/div>/);
    const rawMediaTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
    const statusMatch = body.match(/<div class="status details">([\s\S]*?)<\/div>/);
    const statusText = statusMatch ? decodeHtmlEntities(statusMatch[1]) : '';

    items.push({
      postId,
      date,
      textNotes,
      relHref,
      rawMediaTitle,
      durationSec: parseDurationToSec(statusText),
      sizeBytes: parseSizeToBytes(statusText),
    });
  }
  return items;
}

function walkFiles(dir, skipDirs, results = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name)) continue;
      walkFiles(fullPath, skipDirs, results);
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function hashFileSha256(filePath) {
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex');
}

function main() {
  const sourceDir = path.resolve(process.argv[2] || 'C:\\Users\\STUDENT\\Desktop\\AbuzerHassen');
  const outDir = path.resolve(process.argv[3] || path.join(sourceDir, 'hf-structured'));

  if (!fs.existsSync(sourceDir)) {
    console.error(`Source directory not found: ${sourceDir}`);
    process.exit(1);
  }

  const skipDirs = new Set(['hf-dataset', 'hf-structured', 'css', 'js', 'node_modules', '.git']);
  const allFiles = walkFiles(sourceDir, skipDirs);

  // Build HTML metadata map keyed by normalized filename
  const metaByFilename = new Map();
  const htmlFiles = allFiles.filter((f) => /^messages\d*\.html$/i.test(path.basename(f)));
  for (const hf of htmlFiles) {
    const html = fs.readFileSync(hf, 'utf8');
    const items = parseExportHtmlFile(html);
    for (const item of items) {
      if (!item.relHref) continue;
      const base = path.basename(item.relHref).toLowerCase();
      if (!metaByFilename.has(base)) {
        metaByFilename.set(base, item);
      }
    }
  }

  // Clean audio/ and pdfs/ so there are zero stale/duplicate files
  for (const sub of ['audio', 'pdfs']) {
    const target = path.join(outDir, sub);
    if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
  for (const sub of ['audio', 'pdfs', 'images', 'catalog', 'metadata']) {
    fs.mkdirSync(path.join(outDir, sub), { recursive: true });
  }

  const seriesMap = new Map();
  const seenHashes = new Set(); // exact SHA-256 content deduplication
  const usedDestNames = new Set();
  let audioCount = 0;
  let pdfCount = 0;
  let imageCount = 0;
  let duplicatesSkipped = 0;
  let totalBytes = 0;
  let fallbackPostId = 100000;

  for (const fullPath of allFiles) {
    const ext = path.extname(fullPath).toLowerCase();
    const baseName = path.basename(fullPath);

    // Skip thumbnails and Telegram UI asset icons
    if (/_thumb\./i.test(baseName)) continue;
    if (fullPath.includes(`${path.sep}images${path.sep}`)) continue;

    const isAudio = AUDIO_EXTS.has(ext);
    const isPdf = PDF_EXTS.has(ext);
    const isImg = IMG_EXTS.has(ext);
    if (!isAudio && !isPdf && !isImg) continue;

    const stat = fs.statSync(fullPath);
    const sha256 = hashFileSha256(fullPath);
    if (seenHashes.has(sha256)) {
      duplicatesSkipped += 1;
      continue;
    }
    seenHashes.add(sha256);
    totalBytes += stat.size;

    if (isImg) {
      imageCount += 1;
      const safeImg = asciiSafeName(imageCount, baseName, ext);
      const destImg = path.join(outDir, 'images', safeImg);
      if (!fs.existsSync(destImg)) {
        fs.copyFileSync(fullPath, destImg);
      }
      continue;
    }

    const meta = metaByFilename.get(baseName.toLowerCase());
    const postId = meta ? meta.postId : (fallbackPostId += 1);
    const textNotes = meta ? meta.textNotes : '';
    const title = cleanTitle(meta?.rawMediaTitle || baseName, textNotes, postId);
    const detected = detectSeriesTitle({ title, textNotes });
    const seriesTitle = detected === 'Other' ? 'Other / ሌሎች' : detected;
    const seriesId = slugifySeries(seriesTitle);

    const bucket = isAudio ? 'audio' : 'pdfs';
    let safeFile = asciiSafeName(postId, baseName, ext);
    while (usedDestNames.has(`${bucket}/${safeFile}`)) {
      safeFile = asciiSafeName(`${postId}-${sha256.slice(0, 6)}`, baseName, ext);
    }
    usedDestNames.add(`${bucket}/${safeFile}`);

    const relHfPath = `${bucket}/${safeFile}`;
    const destPath = path.join(outDir, relHfPath);
    fs.copyFileSync(fullPath, destPath);

    if (isAudio) audioCount += 1;
    else pdfCount += 1;

    if (!seriesMap.has(seriesId)) {
      seriesMap.set(seriesId, {
        id: seriesId,
        title: seriesTitle,
        lessons: [],
      });
    }

    seriesMap.get(seriesId).lessons.push({
      id: `${CHANNEL}-${postId}`,
      postId,
      title,
      date: meta?.date || stat.mtime.toISOString(),
      mediaType: isAudio ? 'audio' : 'document',
      durationSec: meta?.durationSec ?? null,
      sizeBytes: meta?.sizeBytes ?? stat.size,
      audioUrl: `${HF_RESOLVE}/${relHfPath}`,
      telegramUrl: `https://t.me/${CHANNEL}/${postId}`,
      embedUrl: `https://t.me/${CHANNEL}/${postId}?embed=1`,
      textNotes,
    });
  }

  const seriesList = Array.from(seriesMap.values())
    .map((s) => ({
      ...s,
      lessons: s.lessons.sort((a, b) => a.postId - b.postId),
    }))
    .sort((a, b) => {
      if (a.id === 'other') return 1;
      if (b.id === 'other') return -1;
      return b.lessons.length - a.lessons.length;
    });

  const now = new Date().toISOString();
  const catalog = {
    channel: CHANNEL,
    channelTitle: "ተቀርተው የተጠናቀቁ የሸይኽ አቡ ዘር ሐሰን ደርሶች - دروس الشيخ أبي ذر بن حسن الولوي",
    previewStatus: 'available',
    fetchedAt: now,
    series: seriesList,
  };

  // Write catalog/catalog.json
  fs.writeFileSync(path.join(outDir, 'catalog', 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');

  // Write metadata/series_summary.json
  const seriesSummary = seriesList.map((s) => ({
    id: s.id,
    title: s.title,
    totalLessons: s.lessons.length,
    audioCount: s.lessons.filter((l) => l.mediaType === 'audio').length,
    pdfCount: s.lessons.filter((l) => l.mediaType === 'document').length,
  }));
  fs.writeFileSync(
    path.join(outDir, 'metadata', 'series_summary.json'),
    JSON.stringify(seriesSummary, null, 2),
    'utf8'
  );

  // Write root metadata.json
  const rootMetadata = {
    dataset: 'AbdellahO/ABUZER',
    scholar: 'Sheikh Abu Zer Hassen Al-Kombolcha (Hafizahullah)',
    channel: `https://t.me/${CHANNEL}`,
    languages: ['am', 'ar'],
    counts: {
      series: seriesList.length,
      audio: audioCount,
      pdfs: pdfCount,
      images: imageCount,
    },
    totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    generatedAt: now,
  };
  fs.writeFileSync(path.join(outDir, 'metadata.json'), JSON.stringify(rootMetadata, null, 2), 'utf8');

  // Also update app's bundled catalog unless --no-app-catalog is passed
  if (!process.argv.includes('--no-app-catalog')) {
    const appCatalogPath = path.resolve(__dirname, '..', 'src', 'data', 'derse', 'catalog.json');
    fs.writeFileSync(appCatalogPath, JSON.stringify(catalog, null, 2), 'utf8');
  }

  console.log(`Structured ALL unique files into: ${outDir}`);
  console.log(`Audio: ${audioCount} | PDFs: ${pdfCount} | Images: ${imageCount} | Duplicates skipped: ${duplicatesSkipped}`);
  console.log(`Total Size: ${(totalBytes / (1024 * 1024)).toFixed(1)} MB`);
}

main();
