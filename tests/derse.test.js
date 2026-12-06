'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseChannelHtml,
  groupLessonsIntoSeries,
  parseDurationToSec,
  parseSizeToBytes,
} = require('../scripts/fetch-telegram-channel.js');

const SAMPLE_HTML = `
<div class="tgme_widget_message_wrap">
  <div class="tgme_widget_message" data-post="Abuzarehassenlmam/101">
    <div class="tgme_widget_message_audio_wrap">
      <div class="tgme_widget_message_audio_title">ኪታቡ ተውሒድ ክፍል 1</div>
      <div class="tgme_widget_message_audio_duration">42:15</div>
      <audio src="https://cdn.example.com/tawhid-1.mp3"></audio>
    </div>
    <div class="tgme_widget_message_text">كتاب التوحيد - የሸይኽ አቡ ዘር ሐሰን ደርስ #ኪታቡ_ተውሂድ</div>
    <time datetime="2025-05-01T10:00:00+00:00"></time>
  </div>
</div>
<div class="tgme_widget_message_wrap">
  <div class="tgme_widget_message" data-post="Abuzarehassenlmam/102">
    <div class="tgme_widget_message_voice_player">
      <div class="tgme_widget_message_voice_duration">1:05:30</div>
    </div>
    <div class="tgme_widget_message_text">አርበዒን አን-ነወዊያ ደርስ 2</div>
    <time datetime="2025-05-02T12:30:00+00:00"></time>
  </div>
</div>
<div class="tgme_widget_message_wrap">
  <div class="tgme_widget_message" data-post="Abuzarehassenlmam/103">
    <div class="tgme_widget_message_document_wrap">
      <div class="tgme_widget_message_document_title">ጠቃሚ ማስታወሻ</div>
      <div class="tgme_widget_message_document_extra">12.5 MB</div>
    </div>
    <div class="tgme_widget_message_text">ጠቃሚ ምክር ለተማሪዎች</div>
    <time datetime="2025-05-03T08:00:00+00:00"></time>
  </div>
</div>
`;

test('parseDurationToSec parses MM:SS and HH:MM:SS', () => {
  assert.equal(parseDurationToSec('42:15'), 42 * 60 + 15);
  assert.equal(parseDurationToSec('1:05:30'), 3600 + 5 * 60 + 30);
  assert.equal(parseDurationToSec('invalid'), null);
});

test('parseSizeToBytes parses KB and MB', () => {
  assert.equal(parseSizeToBytes('12.5 MB'), Math.round(12.5 * 1024 * 1024));
  assert.equal(parseSizeToBytes('500 KB'), 500 * 1024);
  assert.equal(parseSizeToBytes(''), null);
});

test('parseChannelHtml extracts posts, UTF-8 Amharic/Arabic, audioUrl, and null fallback', () => {
  const lessons = parseChannelHtml(SAMPLE_HTML, 'Abuzarehassenlmam');
  assert.equal(lessons.length, 3);

  const first = lessons[0];
  assert.equal(first.postId, 101);
  assert.equal(first.title, 'ኪታቡ ተውሒድ ክፍል 1');
  assert.equal(first.mediaType, 'audio');
  assert.equal(first.durationSec, 2535);
  assert.equal(first.audioUrl, 'https://cdn.example.com/tawhid-1.mp3');
  assert.equal(first.telegramUrl, 'https://t.me/Abuzarehassenlmam/101');
  assert.equal(first.embedUrl, 'https://t.me/Abuzarehassenlmam/101?embed=1');
  assert.ok(first.textNotes.includes('كتاب التوحيد'));

  const second = lessons[1];
  assert.equal(second.postId, 102);
  assert.equal(second.mediaType, 'voice');
  assert.equal(second.durationSec, 3930);
  assert.equal(second.audioUrl, null);

  const third = lessons[2];
  assert.equal(third.mediaType, 'document');
  assert.equal(third.sizeBytes, Math.round(12.5 * 1024 * 1024));
  assert.equal(third.audioUrl, null);
});

test('groupLessonsIntoSeries groups by hashtag, numbering/keywords, and Other fallback', () => {
  const lessons = parseChannelHtml(SAMPLE_HTML, 'Abuzarehassenlmam');
  const series = groupLessonsIntoSeries(lessons);

  assert.equal(series.length, 3);
  const titles = series.map((s) => s.title);
  assert.ok(titles.includes('ኪታቡ ተውሂድ'));
  assert.ok(titles.some((t) => t.includes('አርበዒን')));
  assert.equal(series[series.length - 1].id, 'other');
});
