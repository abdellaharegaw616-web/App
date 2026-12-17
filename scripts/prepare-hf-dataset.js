#!/usr/bin/env node
'use strict';

/**
 * Structures Telegram Desktop HTML export (ChatExport_*) into:
 *   1. hf-dataset/ (ready to upload to https://huggingface.co/datasets/AbdellahO/ABUZER/upload/main)
 *      - hf-dataset/audio/<seriesId>/<postId>-<safeName>.<ext>
 *      - hf-dataset/pdf/<seriesId>/<postId>-<safeName>.pdf
 *      - hf-dataset/catalog.json
 *   2. src/data/derse/catalog.json (bundled in the mobile app)
 *   3. scripts/hf-prepare-report.md
 *
 * Usage:
 *   node scripts/prepare-hf-dataset.js [exportDir] [--copy]
 *   (Copies files by default; pass --dry-run to generate catalog.json without copying files)
 */

const fs = require('node:fs');
const path = require('node:path');
const {
  decodeHtmlEntities,
  parseDurationToSec,
  parseSizeToBytes,
  detectSeriesTitle,
  cleanTitle,
} = require('./fetch-telegram-channel.js');

const CHANNEL = 'Abuzarehassenlmam';
const HF_BASE_URL = 'https://huggingface.co/datasets/Abuzarehassenlmam';
const HF_DATASET_RESOLVE = 'https://huggingface.co/datasets/AbdellahO/ABUZER/resolve/main';

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.ogg', '.opus', '.wav', '.aac', '.amr', '.flac']);
const PDF_EXTS = new Set(['.pdf']);

function parseTelegramExportDate(raw) {
  if (!raw) return '';
  // Format: "13.03.2021 22:18:31 GMT+03:00"
  const m = raw.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s+GMT([+-]\d{2}:\d{2})$/);
  if (!m) return raw.trim();
  const [, dd, mm, yyyy, hh, min, ss, tz] = m;
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}${tz}`;
}

function asciiSafeFilename(postId, originalName, fallbackExt) {
  const ext = path.extname(originalName || '').toLowerCase() || fallbackExt;
  const base = path.basename(originalName || '', path.extname(originalName || ''));
  const ascii = base
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii ? `${postId}-${ascii}${ext}` : `lesson-${postId}${ext}`;
}

function slugifySeries(title) {
  if (!title || title === 'Other' || title === 'Other / ሌሎች') return 'other';
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (ascii && ascii.length >= 3) return ascii;
  // Deterministic short hash for Amharic/Arabic-only series titles
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return `series-${hash.toString(16)}`;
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

    const durationSec = parseDurationToSec(statusText);
    const sizeBytes = parseSizeToBytes(statusText);

    items.push({
      postId,
      date,
      textNotes,
      relHref,
      rawMediaTitle,
      durationSec,
      sizeBytes,
    });
  }

  return items;
}

function detectAnnouncementSeries(text) {
  if (!text) return null;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length < 4 || clean.length > 140) return null;
  if (/ሙሉ ደርስ|ኪታብ|ተፍሲር|ሰላሰቱል|ኡሱል|ተው[ሒሂ]ድ|ሐዲስ|አርበ|ፊቅህ|عقيدة|توحيد|تفسير|كتاب|أصول/i.test(clean)) {
    return clean.replace(/[👇🎙🔴📌📚📖]+/g, '').trim();
  }
  return null;
}

function getArgValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) {
    return args[idx + 1];
  }
  return null;
}

function mergeCatalogSeries(existingSeries, incomingSeries) {
  const map = new Map();
  const seenLessons = new Set();
  for (const s of existingSeries || []) {
    const lessons = (s.lessons || []).map((l) => {
      seenLessons.add(l.id);
      return { ...l };
    });
    map.set(s.id, { id: s.id, title: s.title, lessons });
  }
  for (const s of incomingSeries || []) {
    if (!map.has(s.id)) {
      map.set(s.id, { id: s.id, title: s.title, lessons: [] });
    }
    const target = map.get(s.id);
    for (const l of s.lessons || []) {
      if (!seenLessons.has(l.id)) {
        seenLessons.add(l.id);
        target.lessons.push({ ...l });
      }
    }
  }
  return Array.from(map.values()).map((s) => ({
    ...s,
    lessons: s.lessons.sort((a, b) => a.postId - b.postId),
  }));
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const shouldMerge = args.includes('--merge');
  const outArg = getArgValue(args, '--out');
  const exportDirArg =
    args.find((a, idx) => !a.startsWith('--') && args[idx - 1] !== '--out') ||
    'ChatExport_2026-12-08';

  const rootDir = path.resolve(__dirname, '..');
  const exportDir = path.resolve(rootDir, exportDirArg);
  if (!fs.existsSync(exportDir)) {
    console.error(`Export directory not found: ${exportDir}`);
    process.exit(1);
  }

  // Find messages*.html in natural order (messages.html, messages2.html, messages3.html...)
  const htmlFiles = fs
    .readdirSync(exportDir)
    .filter((f) => /^messages\d*\.html$/i.test(f))
    .sort((a, b) => {
      const na = a === 'messages.html' ? 1 : parseInt(a.replace(/\D+/g, ''), 10);
      const nb = b === 'messages.html' ? 1 : parseInt(b.replace(/\D+/g, ''), 10);
      return na - nb;
    });

  if (htmlFiles.length === 0) {
    console.error(`No messages*.html files found in ${exportDir}`);
    process.exit(1);
  }

  const allRawItems = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(exportDir, file), 'utf8');
    const parsed = parseExportHtmlFile(html);
    allRawItems.push(...parsed);
  }

  // Sort chronologically by postId
  allRawItems.sort((a, b) => a.postId - b.postId);

  const hfDir = outArg ? path.resolve(rootDir, outArg) : path.join(rootDir, 'hf-dataset');
  if (!dryRun) {
    fs.mkdirSync(hfDir, { recursive: true });
  }

  const seriesMap = new Map();
  let currentAnnouncementSeries = null;
  let audioCount = 0;
  let pdfCount = 0;
  let missingFiles = 0;
  let totalBytes = 0;

  for (const item of allRawItems) {
    // Check if this is an announcement post without a media file
    if (!item.relHref && item.textNotes) {
      const announced = detectAnnouncementSeries(item.textNotes);
      if (announced) {
        currentAnnouncementSeries = announced;
      }
      continue;
    }

    if (!item.relHref) continue;

    const srcFilePath = path.join(exportDir, item.relHref);
    const ext = path.extname(item.relHref).toLowerCase();
    const isAudio = AUDIO_EXTS.has(ext);
    const isPdf = PDF_EXTS.has(ext);
    if (!isAudio && !isPdf) continue;

    const fileExists = fs.existsSync(srcFilePath);
    if (!fileExists) {
      missingFiles += 1;
      continue;
    }

    const stat = fs.statSync(srcFilePath);
    const actualSize = stat.size;
    totalBytes += actualSize;

    const title = cleanTitle(item.rawMediaTitle || path.basename(item.relHref), item.textNotes, item.postId);
    const tempLesson = { title, textNotes: item.textNotes };
    const detected = detectSeriesTitle(tempLesson);
    const seriesTitle =
      detected !== 'Other'
        ? detected
        : currentAnnouncementSeries || 'Other / ሌሎች';
    const seriesId = slugifySeries(seriesTitle);

    const safeFile = asciiSafeFilename(item.postId, path.basename(item.relHref), ext);
    const bucket = isAudio ? 'audio' : 'pdf';
    const relHfPath = `${bucket}/${seriesId}/${safeFile}`;

    if (!dryRun) {
      const destPath = path.join(hfDir, relHfPath);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      if (!fs.existsSync(destPath)) {
        fs.copyFileSync(srcFilePath, destPath);
      }
    }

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
      id: `${CHANNEL}-${item.postId}`,
      postId: item.postId,
      title,
      date: item.date,
      mediaType: isAudio ? 'audio' : 'document',
      durationSec: item.durationSec,
      sizeBytes: item.sizeBytes ?? actualSize,
      audioUrl: `${HF_DATASET_RESOLVE}/${relHfPath}`,
      telegramUrl: `https://t.me/${CHANNEL}/${item.postId}`,
      embedUrl: `https://t.me/${CHANNEL}/${item.postId}?embed=1`,
      textNotes: item.textNotes,
    });
  }

  const seriesList = Array.from(seriesMap.values()).sort((a, b) => {
    if (a.id === 'other') return 1;
    if (b.id === 'other') return -1;
    return b.lessons.length - a.lessons.length;
  });

  const catalog = {
    channel: CHANNEL,
    channelTitle: "ተቀርተው የተጠናቀቁ የሸይኽ አቡ ዘር ሐሰን ደርሶች - دروس الشيخ أبي ذر بن حسن الولوي",
    previewStatus: 'available',
    fetchedAt: new Date().toISOString(),
    series: seriesList,
  };

  const appCatalogPath = path.join(rootDir, 'src', 'data', 'derse', 'catalog.json');
  fs.mkdirSync(path.dirname(appCatalogPath), { recursive: true });
  let finalAppCatalog = catalog;
  if (shouldMerge && fs.existsSync(appCatalogPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(appCatalogPath, 'utf8'));
      finalAppCatalog = {
        ...catalog,
        series: mergeCatalogSeries(existing.series, catalog.series),
      };
    } catch {
      // Fallback to incoming catalog if existing is unreadable
    }
  }
  fs.writeFileSync(appCatalogPath, JSON.stringify(finalAppCatalog, null, 2), 'utf8');

  if (!dryRun) {
    fs.writeFileSync(path.join(hfDir, 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');
    const hfReadme = [
      '---',
      'language:',
      '- am',
      '- ar',
      'license: cc-by-4.0',
      '---',
      '',
      '# ABUZER — Sheikh Abu Zer Hassen Al-Kombolcha (Hafizahullah) Lessons',
      '',
      `- **Audio files**: ${audioCount}`,
      `- **PDF files**: ${pdfCount}`,
      `- **Series**: ${seriesList.length}`,
      `- **Total size**: ${(totalBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`,
      '',
    ].join('\n');
    fs.writeFileSync(path.join(hfDir, 'README.md'), hfReadme, 'utf8');
  }

  const reportLines = [
    '# Hugging Face Dataset Preparation Report',
    '',
    `- **Source Export**: \`${exportDirArg}\` (${htmlFiles.length} HTML files)`,
    `- **HF Dataset Target**: https://huggingface.co/datasets/AbdellahO/ABUZER`,
    `- **Series**: ${seriesList.length}`,
    `- **Audio Lessons**: ${audioCount}`,
    `- **PDF Books/Documents**: ${pdfCount}`,
    `- **Skipped Missing Files**: ${missingFiles}`,
    `- **Total Media Size**: ${(totalBytes / (1024 * 1024)).toFixed(1)} MB`,
    '',
    '## Series Summary',
    ...seriesList.map((s) => `- **${s.title}** (\`${s.id}\`): ${s.lessons.length} items`),
  ];
  fs.writeFileSync(path.join(__dirname, 'hf-prepare-report.md'), `${reportLines.join('\n')}\n`, 'utf8');

  console.log(`Prepared ${audioCount} audios + ${pdfCount} PDFs across ${seriesList.length} series.`);
  console.log(`Total size: ${(totalBytes / (1024 * 1024)).toFixed(1)} MB (missing skipped: ${missingFiles})`);
  console.log(`App catalog: ${appCatalogPath}`);
  if (!dryRun) {
    console.log(`HF upload folder ready: ${hfDir}`);
  }
}

if (require.main === module) {
  main();
}
