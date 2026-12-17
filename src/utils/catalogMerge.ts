import type { DerseCatalog, DerseLesson, DerseSeries, SortOption } from '../types/derse';

/**
 * Merges an incoming catalog into the existing catalog without losing existing lessons.
 * Matching is done by `lesson.postId` (or `lesson.id` for manually added lessons).
 */
export function mergeCatalogs(existing: DerseCatalog, incoming: DerseCatalog): DerseCatalog {
  const seriesMap = new Map<string, DerseSeries>();
  const lessonLocation = new Map<string, { seriesId: string; index: number }>();

  for (const series of existing.series) {
    const clonedLessons = series.lessons.map((l) => ({ ...l }));
    seriesMap.set(series.id, {
      id: series.id,
      title: series.title,
      category: series.category,
      telegramUrl: series.telegramUrl,
      orderingUncertain: series.orderingUncertain,
      lessons: clonedLessons,
    });
    clonedLessons.forEach((lesson, idx) => {
      lessonLocation.set(lesson.id, { seriesId: series.id, index: idx });
    });
  }

  for (const inSeries of incoming.series) {
    if (!seriesMap.has(inSeries.id)) {
      seriesMap.set(inSeries.id, {
        id: inSeries.id,
        title: inSeries.title,
        category: inSeries.category,
        telegramUrl: inSeries.telegramUrl,
        orderingUncertain: inSeries.orderingUncertain,
        lessons: [],
      });
    } else {
      const existingSeries = seriesMap.get(inSeries.id)!;
      existingSeries.category = inSeries.category ?? existingSeries.category;
      existingSeries.telegramUrl = inSeries.telegramUrl ?? existingSeries.telegramUrl;
      existingSeries.orderingUncertain =
        inSeries.orderingUncertain ?? existingSeries.orderingUncertain;
    }
    const targetSeries = seriesMap.get(inSeries.id)!;

    for (const inLesson of inSeries.lessons) {
      const existingLoc = lessonLocation.get(inLesson.id);
      if (existingLoc) {
        const owner = seriesMap.get(existingLoc.seriesId)!;
        const prev = owner.lessons[existingLoc.index];
        owner.lessons[existingLoc.index] = {
          ...prev,
          ...inLesson,
          // Preserve direct audioUrl if incoming lost it
          audioUrl: inLesson.audioUrl ?? prev.audioUrl,
        };
      } else {
        targetSeries.lessons.push({ ...inLesson });
        lessonLocation.set(inLesson.id, {
          seriesId: targetSeries.id,
          index: targetSeries.lessons.length - 1,
        });
      }
    }
  }

  const mergedSeries = Array.from(seriesMap.values()).map((s) => ({
    ...s,
    lessons: s.lessons.sort((a, b) => a.postId - b.postId),
  }));

  return {
    channel: incoming.channel || existing.channel,
    channelTitle: incoming.channelTitle || existing.channelTitle,
    channelDescription: incoming.channelDescription || existing.channelDescription,
    previewStatus: incoming.previewStatus ?? existing.previewStatus,
    fetchedAt: incoming.fetchedAt || existing.fetchedAt,
    series: mergedSeries,
  };
}

/**
 * Filter series and their lessons by Amharic, Arabic, or Latin query and sort according to SortOption.
 */
export function searchAndSortSeries(
  seriesList: DerseSeries[],
  query: string,
  sort: SortOption
): DerseSeries[] {
  const q = query.trim().toLowerCase();

  const filtered = seriesList
    .map((series) => {
      const seriesMatches = !q || series.title.toLowerCase().includes(q);
      const matchingLessons = seriesMatches
        ? [...series.lessons]
        : series.lessons.filter(
            (l) =>
              l.title.toLowerCase().includes(q) ||
              l.textNotes.toLowerCase().includes(q)
          );

      if (matchingLessons.length === 0) return null;

      const sortedLessons = sortLessons(matchingLessons, sort);
      return {
        ...series,
        lessons: sortedLessons,
      };
    })
    .filter((s): s is DerseSeries => s !== null);

  if (sort === 'series') {
    return filtered.sort((a, b) => {
      if (a.id === 'other') return 1;
      if (b.id === 'other') return -1;
      return a.title.localeCompare(b.title);
    });
  }

  if (sort === 'newest') {
    return filtered.sort((a, b) => maxPostId(b.lessons) - maxPostId(a.lessons));
  }

  return filtered.sort((a, b) => minPostId(a.lessons) - minPostId(b.lessons));
}

export function extractLessonNumber(title: string): number | null {
  if (!title) return null;
  const patterns = [
    /(?:ክፍል|ደርስ|ቁጥር|ምዕራፍ|Part|Lesson|Ep\.?|درس|الدرس)\s*0*(\d+)/iu,
    /^0*(\d+)(?:\s*[-–—.):]|\s|$)/,
    /\s0*(\d+)$/,
  ];
  for (const re of patterns) {
    const m = title.match(re);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

export function getTeachingPhaseRank(title: string): number {
  if (!title) return 50000;
  if (/መግቢያ|مقدمة|تمهيد|مدخل|intro(?:duction)?/iu.test(title)) {
    return 0;
  }
  const num = extractLessonNumber(title);
  if (num !== null) {
    return 1000 + num;
  }
  if (/ቀጣይ|ተከታይ|تتمة|تكملة|تابع|continuation/iu.test(title)) {
    return 100000;
  }
  if (/መጨረሻ|ማጠቃለያ|خاتمة|ختام|الأخير|final|conclusion/iu.test(title)) {
    return 200000;
  }
  return 50000;
}

export function sortLessons(lessons: DerseLesson[], sort: SortOption): DerseLesson[] {
  const copy = [...lessons];
  const cmpAsc = (a: DerseLesson, b: DerseLesson) => {
    if (
      typeof a.orderIndex === 'number' &&
      typeof b.orderIndex === 'number' &&
      a.orderIndex !== b.orderIndex
    ) {
      return a.orderIndex - b.orderIndex;
    }
    const ra = getTeachingPhaseRank(a.title);
    const rb = getTeachingPhaseRank(b.title);
    if (ra !== rb) return ra - rb;
    return a.postId - b.postId;
  };
  if (sort === 'newest') {
    return copy.sort((a, b) => cmpAsc(b, a));
  }
  return copy.sort(cmpAsc);
}

function maxPostId(lessons: DerseLesson[]): number {
  return lessons.reduce((max, l) => (l.postId > max ? l.postId : max), 0);
}

function minPostId(lessons: DerseLesson[]): number {
  return lessons.reduce((min, l) => (l.postId < min ? l.postId : min), Infinity);
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '--:--';
  }
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}
