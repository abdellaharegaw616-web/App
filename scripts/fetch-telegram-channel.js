#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CHANNEL = 'Abuzarehassenlmam';
const BASE_URL = `https://t.me/s/${CHANNEL}`;
const POLITE_DELAY_MS = 1100;
const MAX_RETRIES = 3;
const MAX_PAGES = 200; // safety guard against infinite loops

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function decodeHtmlEntities(input) {
  if (!input) return '';
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseDurationToSec(raw) {
  if (!raw) return null;
  const match = raw.trim().match(/(?:(\d+):)?(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = match[1] ? parseInt(match[1], 10) : 0;
  const mins = parseInt(match[2], 10);
  const secs = parseInt(match[3], 10);
  return hours * 3600 + mins * 60 + secs;
}

function parseSizeToBytes(raw) {
  if (!raw) return null;
  const match = raw.trim().match(/([\d.]+)\s*(B|KB|MB|GB)/i);
  if (!match) return null;
  const value = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  const multipliers = { B: 1, KB: 1024, MB: 1024 * 1024, GB: 1024 * 1024 * 1024 };
  return Math.round(value * (multipliers[unit] || 1));
}

function cleanTitle(rawTitle, textNotes, postId) {
  const candidate = (rawTitle || '').trim();
  if (candidate) {
    return candidate.replace(/\s+/g, ' ').trim();
  }
  if (textNotes) {
    const firstLine = textNotes
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith('http'));
    if (firstLine) {
      const cleaned = firstLine.replace(/\s+/g, ' ').trim();
      return cleaned.length > 110 ? `${cleaned.slice(0, 107)}...` : cleaned;
    }
  }
  return `ደርስ #${postId}`;
}

/**
 * Extract individual message blocks from Telegram public channel preview HTML.
 */
function parseChannelHtml(html, channel = CHANNEL) {
  if (!html || typeof html !== 'string') return [];

  const blocks = html.split(/<div class="tgme_widget_message_wrap\b/);
  const lessons = [];

  for (let i = 1; i < blocks.length; i += 1) {
    const block = blocks[i];
    const postMatch = block.match(new RegExp(`data-post="${channel}/(\\d+)"`));
    if (!postMatch) continue;

    const postId = parseInt(postMatch[1], 10);
    if (!Number.isFinite(postId)) continue;

    const dateMatch = block.match(/<time[^>]*datetime="([^"]+)"/);
    const date = dateMatch ? dateMatch[1] : '';

    // Text/caption
    let textNotes = '';
    const textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?:<div class="tgme_widget_message_footer|<\/div>)/);
    if (textMatch) {
      textNotes = decodeHtmlEntities(textMatch[1]);
    } else {
      const altTextMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
      if (altTextMatch) {
        textNotes = decodeHtmlEntities(altTextMatch[1]);
      }
    }

    // Media type detection
    let mediaType = 'text';
    if (/tgme_widget_message_voice/.test(block)) {
      mediaType = 'voice';
    } else if (/tgme_widget_message_audio/.test(block)) {
      mediaType = 'audio';
    } else if (/tgme_widget_message_document/.test(block)) {
      mediaType = 'document';
    } else if (/tgme_widget_message_video/.test(block) || /<video\b/.test(block)) {
      mediaType = 'video';
    } else if (/tgme_widget_message_photo/.test(block)) {
      mediaType = 'photo';
    }

    // Direct audio URL ONLY if exposed in HTML
    let audioUrl = null;
    const audioTagMatch =
      block.match(/<audio[^>]*\ssrc="(https?:\/\/[^"]+)"/i) ||
      block.match(/<source[^>]*\ssrc="(https?:\/\/[^"]+\.(?:mp3|m4a|ogg|opus|wav|aac)[^"]*)"/i) ||
      block.match(/data-audio="(https?:\/\/[^"]+)"/i);
    if (audioTagMatch) {
      audioUrl = decodeHtmlEntities(audioTagMatch[1]);
    }

    // Duration
    const durationMatch =
      block.match(/class="tgme_widget_message_voice_duration[^"]*"[^>]*>([^<]+)</) ||
      block.match(/class="tgme_widget_message_audio_duration[^"]*"[^>]*>([^<]+)</) ||
      block.match(/class="message_video_duration[^"]*"[^>]*>([^<]+)</);
    const durationSec = durationMatch ? parseDurationToSec(durationMatch[1]) : null;

    // File size
    const sizeMatch = block.match(/class="tgme_widget_message_document_extra[^"]*"[^>]*>([^<]+)</);
    const sizeBytes = sizeMatch ? parseSizeToBytes(sizeMatch[1]) : null;

    // Audio / Document title
    const audioTitleMatch =
      block.match(/class="tgme_widget_message_audio_title[^"]*"[^>]*>([\s\S]*?)<\/div>/) ||
      block.match(/class="tgme_widget_message_document_title[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    const rawMediaTitle = audioTitleMatch ? decodeHtmlEntities(audioTitleMatch[1]) : '';

    const title = cleanTitle(rawMediaTitle, textNotes, postId);

    lessons.push({
      id: `${channel}-${postId}`,
      postId,
      title,
      date,
      mediaType,
      durationSec,
      sizeBytes,
      audioUrl,
      telegramUrl: `https://t.me/${channel}/${postId}`,
      embedUrl: `https://t.me/${channel}/${postId}?embed=1`,
      textNotes,
    });
  }

  return lessons;
}

function slugifySeriesId(title) {
  if (!title || title === 'Other') return 'other';
  const normalized = title
    .toLowerCase()
    .replace(/[#@]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || `series-${Buffer.from(title).toString('hex').slice(0, 8)}`;
}

/**
 * Determine series/topic title from hashtags, numbering patterns, or caption keywords.
 */
function detectSeriesTitle(lesson) {
  const combined = `${lesson.title || ''}\n${lesson.textNotes || ''}`;

  // 1. Hashtags (e.g. #ኪታቡ_ተውሂድ or #Aqeedah)
  const hashtagMatch = combined.match(/#([\p{L}\p{N}_]{3,})/u);
  if (hashtagMatch) {
    return hashtagMatch[1].replace(/_/g, ' ').trim();
  }

  // 2. Numbering patterns like "<Series Name> ክፍል 1", "<Series Name> ደርስ 3", "<Series Name> Part 2"
  const lines = combined.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const numPattern = line.match(
      /^(.{3,60}?)\s*(?:[-–—|:]\s*)?(?:ክፍል|ደርስ|ቁጥር|ምዕራፍ|Part|Lesson|Ep\.?|Episode|درس|الدرس)\s*[\d፩-፼]+/iu
    );
    if (numPattern && numPattern[1]) {
      const prefix = numPattern[1].replace(/[-–—|:]+$/, '').trim();
      if (prefix.length >= 3) {
        return prefix;
      }
    }
  }

  // 3. Common Islamic book/topic keywords
  const keywordPatterns = [
    { re: /ኪታቡ?\s*ተው[ሒሂ]ድ|كتاب\s*التوحيد/iu, label: 'ኪታቡ ተውሒድ (Kitab at-Tawhid)' },
    { re: /አርበ[ዐዓ]ኢን|አርባ[ዐዓ]\s*ሐዲስ|الأربعين\s*النووية/iu, label: 'አርበዒን አን-ነወዊያ (40 Hadith)' },
    { re: /ዑምደቱል\s*አ[ሕህ]ካም|عمدة\s*الأحكام/iu, label: 'ዑምደቱል አሕካም (Umdat al-Ahkam)' },
    { re: /ቡሉጉል\s*መራም|بلوغ\s*المرام/iu, label: 'ቡሉጉል መራም (Bulugh al-Maram)' },
    { re: /ሪያ[ዱዷ]\s*ሷሊ[ሒሂ]ን|رياض\s*الصالحين/iu, label: 'ሪያዱ ሷሊሒን (Riyad as-Salihin)' },
    { re: /ተፍሲር|تفسير/iu, label: 'ተፍሲር (Tafsir)' },
    { re: /ዐቂዳ|አቂዳ|عقيدة/iu, label: 'ዐቂዳ (Aqeedah)' },
    { re: /ፊቅህ|فقه/iu, label: 'ፊቅህ (Fiqh)' },
    { re: /ሲራ|سيرة/iu, label: 'ሲራ (Seerah)' },
    { re: /ኹጥባ|ጁሙዓ|خطبة/iu, label: 'ኹጥባ (Khutbah)' },
  ];

  for (const { re, label } of keywordPatterns) {
    if (re.test(combined)) {
      return label;
    }
  }

  return 'Other';
}

function groupLessonsIntoSeries(lessons) {
  const map = new Map();

  for (const lesson of lessons) {
    const seriesTitle = detectSeriesTitle(lesson);
    const seriesId = slugifySeriesId(seriesTitle);
    if (!map.has(seriesId)) {
      map.set(seriesId, {
        id: seriesId,
        title: seriesTitle === 'Other' ? 'Other / ሌሎች' : seriesTitle,
        lessons: [],
      });
    }
    map.get(seriesId).lessons.push(lesson);
  }

  // Sort lessons inside each series by postId ascending (oldest -> newest)
  const seriesList = Array.from(map.values()).map((s) => ({
    ...s,
    lessons: s.lessons.sort((a, b) => a.postId - b.postId),
  }));

  // Put "other" at the end, sort named series by lesson count desc then title
  seriesList.sort((a, b) => {
    if (a.id === 'other') return 1;
    if (b.id === 'other') return -1;
    if (b.lessons.length !== a.lessons.length) {
      return b.lessons.length - a.lessons.length;
    }
    return a.title.localeCompare(b.title);
  });

  return seriesList;
}

async function fetchWithRetry(url, retries = MAX_RETRIES) {
  let attempt = 0;
  while (attempt <= retries) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'am,ar,en-US;q=0.9,en;q=0.8',
        },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      return {
        html: await response.text(),
        finalUrl: response.url || url,
      };
    } catch (err) {
      attempt += 1;
      if (attempt > retries) {
        throw err;
      }
      const backoff = POLITE_DELAY_MS * Math.pow(2, attempt - 1);
      await sleep(backoff);
    }
  }
  throw new Error('Unreachable');
}

function extractMetaContent(html, property) {
  const match = html.match(new RegExp(`<meta\\s+property="${property}"\\s+content="([^"]*)"`, 'i'));
  return match ? decodeHtmlEntities(match[1]) : '';
}

async function fetchAllPosts(channel = CHANNEL) {
  const byPostId = new Map();
  const failures = [];
  let before = null;
  let pages = 0;
  let channelTitle = '';
  let channelDescription = '';
  let previewStatus = 'available';

  while (pages < MAX_PAGES) {
    const url = before ? `https://t.me/s/${channel}?before=${before}` : `https://t.me/s/${channel}`;
    pages += 1;
    console.log(`[fetch] Page ${pages}: ${url}`);

    let result;
    try {
      result = await fetchWithRetry(url);
    } catch (err) {
      failures.push({ url, error: err.message });
      console.error(`[error] Failed ${url}: ${err.message}`);
      break;
    }

    const { html, finalUrl } = result;
    if (!channelTitle) {
      channelTitle = extractMetaContent(html, 'og:title');
      channelDescription = extractMetaContent(html, 'og:description');
    }

    if (pages === 1 && !finalUrl.includes('/s/')) {
      previewStatus = 'unavailable';
      const msg = `Public web preview is unavailable: ${url} redirected to ${finalUrl} (channel web preview is disabled on Telegram).`;
      failures.push({ url, error: msg });
      console.warn(`[warn] ${msg}`);
      break;
    }

    const parsed = parseChannelHtml(html, channel);
    if (parsed.length === 0) {
      console.log('[fetch] No more posts found, stopping.');
      break;
    }

    let minId = Infinity;
    let newCount = 0;
    for (const lesson of parsed) {
      if (lesson.postId < minId) minId = lesson.postId;
      if (!byPostId.has(lesson.postId)) {
        byPostId.set(lesson.postId, lesson);
        newCount += 1;
      }
    }

    console.log(`[fetch] Parsed ${parsed.length} posts (${newCount} new), minId=${minId}`);

    if (newCount === 0 || !Number.isFinite(minId) || (before !== null && minId >= before)) {
      console.log('[fetch] Reached beginning of channel.');
      break;
    }

    before = minId;
    await sleep(POLITE_DELAY_MS);
  }

  return {
    lessons: Array.from(byPostId.values()).sort((a, b) => a.postId - b.postId),
    failures,
    pagesFetched: pages,
    channelTitle,
    channelDescription,
    previewStatus,
  };
}

async function main() {
  const { lessons, failures, pagesFetched, channelTitle, channelDescription, previewStatus } =
    await fetchAllPosts(CHANNEL);
  const series = groupLessonsIntoSeries(lessons);
  const fetchedAt = new Date().toISOString();

  const catalog = {
    channel: CHANNEL,
    channelTitle: channelTitle || 'የሸይኽ አቡ ዘር ሐሰን አል-ኮምቦልቻ ሐፊዘሑ\'ሏህ ትምህርቶች',
    channelDescription,
    previewStatus,
    fetchedAt,
    series,
  };

  const outDir = path.resolve(__dirname, '..', 'src', 'data', 'derse');
  fs.mkdirSync(outDir, { recursive: true });
  const catalogPath = path.join(outDir, 'catalog.json');
  fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');

  const withAudioUrl = lessons.filter((l) => Boolean(l.audioUrl)).length;
  const telegramOnly = lessons.length - withAudioUrl;

  const reportLines = [
    '# Telegram Channel Fetch Report',
    '',
    `- **Channel**: https://t.me/s/${CHANNEL}`,
    `- **Channel Title (from og:title)**: ${catalog.channelTitle}`,
    `- **Preview Status**: ${previewStatus}`,
    `- **Fetched At**: ${fetchedAt}`,
    `- **Pages Fetched**: ${pagesFetched}`,
    `- **Total Posts**: ${lessons.length}`,
    `- **Total Series**: ${series.length}`,
    `- **Posts with Direct Audio URL**: ${withAudioUrl}`,
    `- **Posts with Telegram Link Only**: ${telegramOnly}`,
    `- **Failures**: ${failures.length}`,
    '',
  ];

  if (failures.length > 0) {
    reportLines.push('## Failures & Unavailable Data');
    for (const f of failures) {
      reportLines.push(`- ${f.url}: ${f.error}`);
    }
    reportLines.push('');
  }

  reportLines.push('## Series Breakdown');
  if (series.length === 0) {
    reportLines.push('- No posts available from public web preview.');
  } else {
    for (const s of series) {
      reportLines.push(`- **${s.title}** (\`${s.id}\`): ${s.lessons.length} lessons`);
    }
  }

  const reportPath = path.join(__dirname, 'fetch-report.md');
  fs.writeFileSync(reportPath, `${reportLines.join('\n')}\n`, 'utf8');

  console.log(`\nDone! Saved ${lessons.length} lessons across ${series.length} series (status: ${previewStatus}).`);
  console.log(`Catalog: ${catalogPath}`);
  console.log(`Report:  ${reportPath}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}

module.exports = {
  parseChannelHtml,
  groupLessonsIntoSeries,
  detectSeriesTitle,
  parseDurationToSec,
  parseSizeToBytes,
  decodeHtmlEntities,
  cleanTitle,
};
