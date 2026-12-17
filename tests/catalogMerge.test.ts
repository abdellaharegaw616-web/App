import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeCatalogs,
  searchAndSortSeries,
  sortLessons,
  formatDuration,
  containsArabic,
} from '../src/utils/catalogMerge.ts';
import type { DerseCatalog } from '../src/types/derse.ts';

const EXISTING: DerseCatalog = {
  channel: 'Abuzarehassenlmam',
  fetchedAt: '2025-05-01T00:00:00Z',
  series: [
    {
      id: 'tawhid',
      title: 'ኪታቡ ተውሒድ',
      lessons: [
        {
          id: 'Abuzarehassenlmam-10',
          postId: 10,
          title: 'ክፍል 1',
          date: '2025-05-01T00:00:00Z',
          mediaType: 'audio',
          durationSec: 600,
          sizeBytes: null,
          audioUrl: 'https://cdn.example.com/10.mp3',
          telegramUrl: 'https://t.me/Abuzarehassenlmam/10',
          embedUrl: 'https://t.me/Abuzarehassenlmam/10?embed=1',
          textNotes: '',
        },
      ],
    },
  ],
};

const INCOMING: DerseCatalog = {
  channel: 'Abuzarehassenlmam',
  fetchedAt: '2025-05-02T00:00:00Z',
  series: [
    {
      id: 'tawhid',
      title: 'ኪታቡ ተውሒድ',
      lessons: [
        {
          id: 'Abuzarehassenlmam-10',
          postId: 10,
          title: 'ክፍል 1 (Updated)',
          date: '2025-05-01T00:00:00Z',
          mediaType: 'audio',
          durationSec: 600,
          sizeBytes: null,
          audioUrl: null,
          telegramUrl: 'https://t.me/Abuzarehassenlmam/10',
          embedUrl: 'https://t.me/Abuzarehassenlmam/10?embed=1',
          textNotes: 'Updated note',
        },
        {
          id: 'Abuzarehassenlmam-11',
          postId: 11,
          title: 'ክፍል 2',
          date: '2025-05-02T00:00:00Z',
          mediaType: 'voice',
          durationSec: 900,
          sizeBytes: null,
          audioUrl: null,
          telegramUrl: 'https://t.me/Abuzarehassenlmam/11',
          embedUrl: 'https://t.me/Abuzarehassenlmam/11?embed=1',
          textNotes: 'كتاب التوحيد',
        },
      ],
    },
  ],
};

test('mergeCatalogs preserves existing audioUrl and adds new lessons without duplicates', () => {
  const merged = mergeCatalogs(EXISTING, INCOMING);
  assert.equal(merged.series.length, 1);
  assert.equal(merged.series[0].lessons.length, 2);

  const l10 = merged.series[0].lessons.find((l) => l.postId === 10);
  assert.ok(l10);
  assert.equal(l10.title, 'ክፍል 1 (Updated)');
  assert.equal(l10.audioUrl, 'https://cdn.example.com/10.mp3');

  const l11 = merged.series[0].lessons.find((l) => l.postId === 11);
  assert.ok(l11);
});

test('searchAndSortSeries searches Amharic, Arabic, and sorts newest/oldest', () => {
  const merged = mergeCatalogs(EXISTING, INCOMING);

  const arabicMatch = searchAndSortSeries(merged.series, 'التوحيد', 'newest');
  assert.equal(arabicMatch.length, 1);
  assert.equal(arabicMatch[0].lessons.length, 1);
  assert.equal(arabicMatch[0].lessons[0].postId, 11);

  const amharicNewest = searchAndSortSeries(merged.series, 'ክፍል', 'newest');
  assert.equal(amharicNewest[0].lessons[0].postId, 11);

  const amharicOldest = searchAndSortSeries(merged.series, 'ክፍል', 'oldest');
  assert.equal(amharicOldest[0].lessons[0].postId, 10);
});

test('formatDuration and containsArabic work as expected', () => {
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(null), '--:--');
  assert.equal(containsArabic('كتاب التوحيد'), true);
  assert.equal(containsArabic('ኪታቡ ተውሒድ'), false);
});

test('sortLessons follows teacher sequence (Intro -> Lessons -> Continuation -> Final) and respects orderIndex', () => {
  const sample = [
    { id: '6', postId: 100006, title: 'Final lesson', date: '', mediaType: 'audio' as const, durationSec: null, sizeBytes: null, audioUrl: null, telegramUrl: '', embedUrl: '', textNotes: '' },
    { id: '3', postId: 100003, title: 'Lesson 2', date: '', mediaType: 'audio' as const, durationSec: null, sizeBytes: null, audioUrl: null, telegramUrl: '', embedUrl: '', textNotes: '' },
    { id: '1', postId: 100001, title: 'Introduction to the kitab', date: '', mediaType: 'audio' as const, durationSec: null, sizeBytes: null, audioUrl: null, telegramUrl: '', embedUrl: '', textNotes: '' },
    { id: '5', postId: 100005, title: 'Continuation of the explanation', date: '', mediaType: 'audio' as const, durationSec: null, sizeBytes: null, audioUrl: null, telegramUrl: '', embedUrl: '', textNotes: '' },
    { id: '2', postId: 100002, title: 'Lesson 1', date: '', mediaType: 'audio' as const, durationSec: null, sizeBytes: null, audioUrl: null, telegramUrl: '', embedUrl: '', textNotes: '' },
    { id: '4', postId: 100004, title: 'Lesson 3', date: '', mediaType: 'audio' as const, durationSec: null, sizeBytes: null, audioUrl: null, telegramUrl: '', embedUrl: '', textNotes: '' },
  ];

  const sorted = sortLessons(sample, 'oldest');
  assert.deepEqual(
    sorted.map((l) => l.title),
    [
      'Introduction to the kitab',
      'Lesson 1',
      'Lesson 2',
      'Lesson 3',
      'Continuation of the explanation',
      'Final lesson',
    ]
  );

  // Explicit orderIndex overrides title heuristics
  const withOrderIndex = [
    { ...sample[0], orderIndex: 1 },
    { ...sample[2], orderIndex: 2 },
  ];
  assert.deepEqual(
    sortLessons(withOrderIndex, 'oldest').map((l) => l.title),
    ['Final lesson', 'Introduction to the kitab']
  );
});
