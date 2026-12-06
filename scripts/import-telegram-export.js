#!/usr/bin/env node
'use strict';

/**
 * Converts a Telegram Desktop channel export (result.json) into src/data/derse/catalog.json.
 * Usage: node scripts/import-telegram-export.js path/to/result.json
 */

const fs = require('node:fs');
const path = require('node:path');
const { groupLessonsIntoSeries, cleanTitle } = require('./fetch-telegram-channel.js');

const CHANNEL = 'Abuzarehassenlmam';

function extractText(textField) {
  if (!textField) return '';
  if (typeof textField === 'string') return textField.trim();
  if (Array.isArray(textField)) {
    return textField
      .map((part) => (typeof part === 'string' ? part : part.text || ''))
      .join('')
      .trim();
  }
  return '';
}

function detectMediaType(msg) {
  if (msg.media_type === 'voice_message') return 'voice';
  if (msg.media_type === 'audio_file') return 'audio';
  if (msg.media_type === 'video_file' || msg.media_type === 'video_message') return 'video';
  if (msg.photo) return 'photo';
  if (msg.file) return 'document';
  return 'text';
}

function main() {
  const inputArg = process.argv[2];
  if (!inputArg) {
    console.error('Usage: node scripts/import-telegram-export.js <path-to-result.json>');
    process.exit(1);
  }

  const inputPath = path.resolve(inputArg);
  if (!fs.existsSync(inputPath)) {
    console.error(`File not found: ${inputPath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const messages = Array.isArray(raw.messages) ? raw.messages : [];
  const lessons = [];

  for (const msg of messages) {
    if (msg.type !== 'message' || typeof msg.id !== 'number') continue;
    const textNotes = extractText(msg.text);
    const mediaType = detectMediaType(msg);
    const rawMediaTitle = msg.title || msg.file_name || '';
    const title = cleanTitle(rawMediaTitle, textNotes, msg.id);

    lessons.push({
      id: `${CHANNEL}-${msg.id}`,
      postId: msg.id,
      title,
      date: msg.date || '',
      mediaType,
      durationSec: typeof msg.duration_seconds === 'number' ? msg.duration_seconds : null,
      sizeBytes: typeof msg.file_size === 'number' ? msg.file_size : null,
      audioUrl: null,
      telegramUrl: `https://t.me/${CHANNEL}/${msg.id}`,
      embedUrl: `https://t.me/${CHANNEL}/${msg.id}?embed=1`,
      textNotes,
    });
  }

  const series = groupLessonsIntoSeries(lessons);
  const catalog = {
    channel: CHANNEL,
    channelTitle: raw.name || 'ተቀርተው የተጠናቀቁ የሸይኽ አቡ ዘር ሐሰን ደርሶች - دروس الشيخ أبي ذر بن حسن الولوي',
    previewStatus: 'available',
    fetchedAt: new Date().toISOString(),
    series,
  };

  const outPath = path.resolve(__dirname, '..', 'src', 'data', 'derse', 'catalog.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(catalog, null, 2), 'utf8');

  console.log(`Imported ${lessons.length} messages across ${series.length} series into ${outPath}`);
}

main();
