import bundledCatalog from '../data/derse/catalog.json';
import { DerseCatalog, DerseLesson, DerseSeries } from '../types/derse';
import { mergeCatalogs } from '../utils/catalogMerge';
import { loadCachedCatalog, saveCachedCatalog } from './userStorage';

const CHANNEL = 'Abuzarehassenlmam';
const HF_REPO = 'AbdellahO/ABUZER';
const HF_CATALOG_URL = `https://huggingface.co/datasets/${HF_REPO}/resolve/main/catalog/catalog.json`;
const HF_API_BASE = `https://huggingface.co/api/datasets/${HF_REPO}/tree/main`;
const HF_RESOLVE_BASE = `https://huggingface.co/datasets/${HF_REPO}/resolve/main`;

const AUDIO_EXTS = /\.(mp3|m4a|ogg|opus|wav|aac|amr|flac)$/i;
const PDF_EXTS = /\.pdf$/i;

export function getBundledCatalog(): DerseCatalog {
  return bundledCatalog as DerseCatalog;
}

export async function getInitialCatalog(): Promise<DerseCatalog> {
  const bundled = getBundledCatalog();
  const cached = await loadCachedCatalog();
  if (!cached) return bundled;
  return mergeCatalogs(bundled, cached);
}

async function fetchHfTreeFiles(dirPath = ''): Promise<{ path: string; size: number }[]> {
  let nextUrl: string | null = dirPath
    ? `${HF_API_BASE}/${encodeURIComponent(dirPath)}?limit=1000`
    : `${HF_API_BASE}?limit=1000`;
  const files: { path: string; size: number }[] = [];
  while (nextUrl) {
    const res: Response = await fetch(nextUrl);
    if (!res.ok) break;
    const entries = (await res.json()) as { type: string; path: string; size?: number }[];
    for (const entry of entries) {
      if (entry.type === 'file') {
        files.push({ path: entry.path, size: entry.size ?? 0 });
      } else if (entry.type === 'directory') {
        const sub = await fetchHfTreeFiles(entry.path);
        files.push(...sub);
      }
    }
    const linkHeader = res.headers.get('link') || '';
    const nextMatch = linkHeader.match(/<([^>]+)>;\s*rel="next"/i);
    nextUrl = nextMatch ? nextMatch[1] : null;
  }
  return files;
}

export async function refreshCatalogFromTelegram(
  currentCatalog: DerseCatalog
): Promise<{ status: 'updated' | 'unavailable' | 'error'; catalog: DerseCatalog }> {
  try {
    // 1. Try pre-built catalog/catalog.json on Hugging Face
    try {
      const hfRes = await fetch(HF_CATALOG_URL);
      if (hfRes.ok) {
        const incoming = (await hfRes.json()) as DerseCatalog;
        if (incoming && Array.isArray(incoming.series) && incoming.series.length > 0) {
          const merged = mergeCatalogs(currentCatalog, incoming);
          await saveCachedCatalog(merged);
          return { status: 'updated', catalog: merged };
        }
      }
    } catch {
      // Fallback to live Hugging Face tree API below
    }

    // 2. Fetch live files directly from Hugging Face dataset tree API
    const liveFiles = await fetchHfTreeFiles('');
    const mediaFiles = liveFiles.filter(
      (f) => AUDIO_EXTS.test(f.path) || PDF_EXTS.test(f.path)
    );
    if (mediaFiles.length === 0) {
      return { status: 'unavailable', catalog: currentCatalog };
    }

    const existingUrls = new Set<string>();
    for (const s of currentCatalog.series) {
      for (const l of s.lessons) {
        if (l.audioUrl) existingUrls.add(l.audioUrl);
      }
    }

    const seriesMap = new Map<string, DerseSeries>();
    let fallbackId = 300000;

    const normalizeForMatch = (text: string) =>
      text
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/\s+/g, ' ')
        .trim();

    const classifyHfItem = (rawTitle: string): { id: string; title: string; category: DerseSeries['category'] } => {
      const title = normalizeForMatch(rawTitle);
      if (/ኡሱሉ|ኡሡል|ሰላሰቱል|اصول\s*الثلاثه|ثلاثه\s*الاصول/iu.test(title)) {
        return { id: '01-usul-ath-thalathah', title: "1. ኡሱሉ'ሠላሠህ - ثلاثة الأصول", category: 'Aqeedah / Tawheed' };
      }
      if (/አርባ[ዑዒ]ን|(?:ال)?اربع[وي]ن\s*النوويه/iu.test(title)) {
        return { id: '02-arbaun-an-nawawiyyah', title: '2. አርባዑን አነወዊየህ - الأربعون النووية', category: 'Hadith' };
      }
      if (/ተው[ሒሂ]ድ|كتاب\s*التوحيد/iu.test(title)) {
        return { id: '03-kitab-at-tawhid', title: "3. ኪታቡ አት'ተውሒድ - كتاب التوحيد", category: 'Aqeedah / Tawheed' };
      }
      if (/አዕላሙ|اعلام\s*السنه/iu.test(title)) {
        return { id: '04-alam-as-sunnah', title: '4. አዕላሙ ሱናህ - أعلام السنة المنشورة', category: 'Aqeedah / Tawheed' };
      }
      if (/በርበሃሪይ|شرح\s*السنه/iu.test(title)) {
        return { id: '05-sharh-as-sunnah', title: '5. ሸርሁ ሱነህ በርበሃሪይ - شرح السنة', category: 'Aqeedah / Tawheed' };
      }
      if (/አጅዊበ|አጂዊበ|الاجوبه\s*المفيده/iu.test(title)) {
        return { id: '06-al-ajwibah-al-mufidah', title: '6. አል አጅዊበቱል ሙፊዳህ - الأجوبة المفيدة', category: 'Manhaj' };
      }
      if (/ጀዘሪ|الجزريه/iu.test(title)) {
        return { id: '07-al-jazariyyah', title: '7. አል-ጀዘሪየህ - الجزرية', category: 'Tafsir & Tajweed' };
      }
      if (/ቱ[ሕህ]ፈቱል|تحفه\s*الاطفال/iu.test(title)) {
        return { id: '08-tuhfat-al-atfal', title: '8. ቱሕፈቱል አጥፋል - تحفة الأطفال', category: 'Tafsir & Tajweed' };
      }
      if (/ተፍሲር|تفسير/iu.test(title)) {
        return { id: '10-usul-at-tafsir', title: '10. ሙቀዲመቱ ኡሱሊ ተፍሲር - مقدمة أصول التفسير', category: 'Tafsir & Tajweed' };
      }
      if (/መውሪድ|المورد\s*الع[ذز]ب/iu.test(title)) {
        return { id: '13-al-mawrid-al-adhb', title: "13. አል-መውሪዱል ዐዝቡ'ዙላል - المورد العذب الزلال", category: 'Aqeedah / Tawheed' };
      }
      if (/ጠ[ሓሐ]ዊ|الطحاويه/iu.test(title)) {
        return { id: '14-aqeedah-at-tahawiyyah', title: '14. አል ዐቂደቱ አጠሓዊያህ - العقيدة الطحاوية', category: 'Aqeedah / Tawheed' };
      }
      if (/ዋሲጢ|الواسطيه/iu.test(title)) {
        return { id: '17-aqeedah-al-wasitiyyah', title: '17. አል ዐቂደቱል ዋሲጢየህ - العقيدة الواسطية', category: 'Aqeedah / Tawheed' };
      }
      if (/ቡሉጉል|بلوغ\s*المرام/iu.test(title)) {
        return { id: '18-bulugh-al-maram', title: '18. ቡሉጉል መራም - بلوغ المرام', category: 'Hadith' };
      }
      if (/ፊቅህ|ፊቅ|فقه|صلاة/iu.test(title)) {
        return { id: '39-shurut-as-salah', title: '39. ሹሩጡ ሶላት - شروط الصلاة', category: 'Fiqh' };
      }
      if (/ወረቃት|الورقات|أصول\s*الفقه/iu.test(title)) {
        return { id: '35-al-waraqat', title: '35. አል-ወረቃት - الورقات', category: 'Usul al-Fiqh' };
      }
      if (/ነሕው|ሙስተጧብ|النحو|الصرف|شذا/iu.test(title)) {
        return { id: '12-an-nahw-al-mustatab-2', title: '12. አነ—ሕዉል ሙስተጧብ ክፍል ② - النحو المستطاب الجزء الثاني', category: 'Arabic Language' };
      }
      if (/መንሀጅ|منهج|الرد|መጅሙዑ|إعلام/iu.test(title)) {
        return { id: '41-al-majmu-ar-rasin', title: '41. አልመጅሙዑ ረሲን - المجموع الرصين', category: 'Manhaj' };
      }
      return { id: 'other', title: 'Other / ሌሎች', category: 'Other Studies' };
    };

    for (const f of mediaFiles) {
      const encodedUrl = `${HF_RESOLVE_BASE}/${f.path.split('/').map(encodeURIComponent).join('/')}`;
      if (existingUrls.has(encodedUrl)) continue;
      const isPdf = PDF_EXTS.test(f.path);
      const base = f.path.split('/').pop() || f.path;
      const title = base
        .replace(/\.(mp3|m4a|ogg|opus|wav|aac|amr|flac|pdf)$/i, '')
        .replace(/^\d+-/, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      const postId = fallbackId++;
      const target = classifyHfItem(title);
      if (!seriesMap.has(target.id)) {
        seriesMap.set(target.id, {
          id: target.id,
          title: target.title,
          category: target.category,
          lessons: [],
        });
      }
      seriesMap.get(target.id)!.lessons.push({
        id: `hf-${postId}`,
        postId,
        title: title || base,
        date: '',
        mediaType: isPdf ? 'document' : 'audio',
        durationSec: null,
        sizeBytes: f.size,
        audioUrl: encodedUrl,
        telegramUrl: '',
        embedUrl: '',
        textNotes: '',
      });
    }

    const incoming: DerseCatalog = {
      channel: CHANNEL,
      previewStatus: 'available',
      fetchedAt: new Date().toISOString(),
      series: Array.from(seriesMap.values()),
    };

    const merged = mergeCatalogs(currentCatalog, incoming);
    await saveCachedCatalog(merged);
    return { status: 'updated', catalog: merged };
  } catch {
    return { status: 'error', catalog: currentCatalog };
  }
}

export async function addManualLessonToCatalog(
  currentCatalog: DerseCatalog,
  params: {
    seriesTitle: string;
    lessonTitle: string;
    postId?: number;
    textNotes?: string;
  }
): Promise<DerseCatalog> {
  const cleanSeries = params.seriesTitle.trim() || 'Other / ሌሎች';
  const seriesId =
    cleanSeries === 'Other / ሌሎች'
      ? 'other'
      : cleanSeries
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, '-')
          .replace(/^-+|-+$/g, '') || `series-${Date.now()}`;

  const postId =
    params.postId && Number.isFinite(params.postId)
      ? params.postId
      : Math.floor(Date.now() / 1000);

  const newLesson: DerseLesson = {
    id: `manual-${postId}-${Date.now()}`,
    postId,
    title: params.lessonTitle.trim(),
    date: new Date().toISOString(),
    mediaType: 'audio',
    durationSec: null,
    sizeBytes: null,
    audioUrl: null,
    telegramUrl: '',
    embedUrl: '',
    textNotes: (params.textNotes || '').trim(),
  };

  const incomingSeries: DerseSeries = {
    id: seriesId,
    title: cleanSeries,
    lessons: [newLesson],
  };

  const merged = mergeCatalogs(currentCatalog, {
    channel: currentCatalog.channel,
    fetchedAt: new Date().toISOString(),
    series: [incomingSeries],
  });

  await saveCachedCatalog(merged);
  return merged;
}
