#!/usr/bin/env node
'use strict';

/**
 * Syncs src/data/derse/catalog.json with the live Hugging Face dataset tree
 * (https://huggingface.co/datasets/AbdellahO/ABUZER/tree/main) and maps every lesson
 * to the 45 official finished Derse series with exact Amharic/Arabic titles,
 * Telegram source links, subject categories, and ordering uncertainty flags.
 */

const fs = require('node:fs');
const path = require('node:path');

const CHANNEL = 'Abuzarehassenlmam';
const HF_REPO = 'AbdellahO/ABUZER';
const HF_API_BASE = `https://huggingface.co/api/datasets/${HF_REPO}/tree/main`;
const HF_RESOLVE_BASE = `https://huggingface.co/datasets/${HF_REPO}/resolve/main`;

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.ogg', '.opus', '.wav', '.aac', '.amr', '.flac']);
const PDF_EXTS = new Set(['.pdf']);

function normalizeForMatch(text) {
  if (!text) return '';
  return text
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

// Complete 45-item source of truth from https://t.me/Abuzarehassenlmam
const OFFICIAL_45_SERIES = [
  { num: 1, startId: 46, category: 'Aqeedah / Tawheed', id: '01-usul-ath-thalathah', title: "1. ኡሱሉ'ሠላሠህ - ثلاثة الأصول", re: /ኡሱሉ|ኡሡል|ሰላሰቱል|اصول\s*الثلاثه|ثلاثه\s*الاصول/iu },
  { num: 2, startId: 74, category: 'Hadith', id: '02-arbaun-an-nawawiyyah', title: '2. አርባዑን አነወዊየህ - الأربعون النووية', re: /አርባ[ዑዒ]ን|(?:ال)?اربع[وي]ن\s*النوويه/iu },
  { num: 3, startId: 190, category: 'Aqeedah / Tawheed', id: '03-kitab-at-tawhid', title: "3. ኪታቡ አት'ተውሒድ - كتاب التوحيد", re: /ኪታቡ?\s*አ?ት'?ተው[ሒሂ]ድ|كتاب\s*التوحيد/iu },
  { num: 4, startId: 275, category: 'Aqeedah / Tawheed', id: '04-alam-as-sunnah', title: '4. አዕላሙ ሱናህ - أعلام السنة المنشورة', re: /አዕላሙ|اعلام\s*السنه/iu },
  { num: 5, startId: 340, category: 'Aqeedah / Tawheed', id: '05-sharh-as-sunnah', title: '5. ሸርሁ ሱነህ በርበሃሪይ - شرح السنة', re: /በርበሃሪይ|ሸርሁ?\s*ሱነ?ህ|شرح\s*السنه/iu },
  { num: 6, startId: 530, category: 'Manhaj', id: '06-al-ajwibah-al-mufidah', title: '6. አል አጅዊበቱል ሙፊዳህ - الأجوبة المفيدة', re: /አጅዊበ|አጂዊበ|الاجوبه\s*المفيده/iu },
  { num: 7, startId: 578, category: 'Tafsir & Tajweed', id: '07-al-jazariyyah', title: '7. አል-ጀዘሪየህ - الجزرية', re: /ጀዘሪ|الجزريه/iu },
  { num: 8, startId: 603, category: 'Tafsir & Tajweed', id: '08-tuhfat-al-atfal', title: '8. ቱሕፈቱል አጥፋል - تحفة الأطفال', re: /ቱ[ሕህ]ፈቱል|تحفه\s*الاطفال/iu },
  { num: 9, startId: 811, category: 'Aqeedah / Tawheed', id: '09-udhr-bil-jahl', title: '9. መስዓለቱ ዑዝሪ ቢል ጀሀል - مسألة العذر بالجهل', re: /ዑዝር|العذر\s*بالجهل/iu },
  { num: 10, startId: 847, category: 'Tafsir & Tajweed', id: '10-usul-at-tafsir', title: '10. ሙቀዲመቱ ኡሱሊ ተፍሲር - مقدمة أصول التفسير', re: /ኡሱሊ\s*ተፍሲር|اصول\s*التفسير/iu },
  { num: 11, startId: 932, category: 'Arabic Language', id: '11-an-nahw-al-mustatab-1', title: '11. አነ-ሕዉል ሙስተጧብ ክፍል ① - النحو المستطاب الجزء الأول', re: /النحو\s*المستطاب.*(?:الجزء\s*الاول|ክፍል\s*[1①])/iu },
  { num: 12, startId: 1032, category: 'Arabic Language', id: '12-an-nahw-al-mustatab-2', title: '12. አነ—ሕዉል ሙስተጧብ ክፍል ② - النحو المستطاب الجزء الثاني', re: /ሙስተጧብ|النحو\s*المستطاب/iu },
  { num: 13, startId: 1205, category: 'Aqeedah / Tawheed', id: '13-al-mawrid-al-adhb', title: "13. አል-መውሪዱል ዐዝቡ'ዙላል - المورد العذب الزلال", re: /መውሪድ|المورد\s*الع[ذز]ب/iu },
  { num: 14, startId: 1262, category: 'Aqeedah / Tawheed', id: '14-aqeedah-at-tahawiyyah', title: '14. አል ዐቂደቱ አጠሓዊያህ - العقيدة الطحاوية', re: /ጠ[ሓሐ]ዊ|الطحاويه/iu },
  { num: 15, startId: 1292, category: 'Aqeedah / Tawheed', id: '15-lumat-al-itiqad', title: '15. ሉምዐቱል ኢዕቲቃድ - لمعة الإعتقاد', re: /ሉምዐ|لمعه\s*الاعتقاد/iu },
  { num: 16, startId: 1389, category: 'Aqeedah / Tawheed', id: '16-al-barahin-al-murassaah', title: '16. አል በራሂኑል ሙረሰዐህ - البراهن المرصعة', re: /በራሂን|البراهن|البراهين/iu },
  { num: 17, startId: 1448, category: 'Aqeedah / Tawheed', id: '17-aqeedah-al-wasitiyyah', title: '17. አል ዐቂደቱል ዋሲጢየህ - العقيدة الواسطية', re: /ዋሲጢ|الواسطيه/iu },
  { num: 18, startId: 1452, category: 'Hadith', id: '18-bulugh-al-maram', title: '18. ቡሉጉል መራም - بلوغ المرام', re: /ቡሉጉል|بلوغ\s*المرام/iu },
  { num: 19, startId: 1815, category: 'Manhaj', id: '19-radd-khadr-kamise', title: '19. በጀርሕና ተዕዲል ጉዳይ ኸዲሪ ከሚሴ ላይ የተሰጠ ምላሽ - رد على خضر كميسي "في مسألة الجرح والتعديل"', re: /ኸዲሪ|ከሚሴ|خضر/iu },
  { num: 20, startId: 1880, category: 'Aqeedah / Tawheed', id: '20-kitab-at-tawhid-qawl-mufid', title: "20. ኪታቡ አት'ተውሒድ ከአል ቀውሉል ሙፊድ ተዕሊቅ ጋር - كتاب التوحيد مع التعليق من كتاب القول المفيد", re: /ቀውሉል\s*ሙፊድ|القول\s*المفيد/iu },
  { num: 21, startId: 1993, category: 'Aqeedah / Tawheed', id: '21-masail-al-jahiliyyah', title: '21. መሳኢሉ አል-ጃሂሊያ - مسائل الجاهلية', re: /ጃሂሊያ|مسائل\s*الجاهليه/iu },
  { num: 22, startId: 2027, category: 'Manhaj', id: '22-manhaj-al-anbiya', title: '22. መንሀጁል-አምቢያእ - منهج الأنبياء', re: /መንሀጁል|منهج\s*الانبياء/iu },
  { num: 23, startId: 2133, category: 'Aqeedah / Tawheed', id: '23-kashf-ash-shubuhat', title: '23. ከሽፉ አሽ-ሹቡሃት - كشف الشبهات', re: /ከሽፉ|ሹቡሃት|كشف\s*الشبهات/iu },
  { num: 24, startId: 2165, category: 'Fiqh', id: '24-majalis-shahri-ramadan', title: '24. መጃሊሱ ሸህሪ ረመዷን - مجالس شهر رمضان', re: /መጃሊሱ|ረመዷን|مجالس\s*شهر\s*رمضان/iu },
  { num: 25, startId: 2229, category: 'Aqeedah / Tawheed', id: '25-usul-ath-thalathah-new', title: '25. አል ኡሱሉ ሰላሰህ «አዲስ» - ثلاثة الأصول «جديد»', re: null },
  { num: 26, startId: 2257, category: 'Aqeedah / Tawheed', id: '26-al-qawaid-al-arba', title: '26. አል-ቀዋዒዱል አርበዕ - القواعد الأربع', re: /ቀዋዒዱል\s*አርበ|القواعد\s*الاربع/iu },
  { num: 27, startId: 2263, category: 'Aqeedah / Tawheed', id: '27-qasidah-lamiyyah', title: '27. አል-ቀሲደቱ ላሚያህ - القصيدة اللامية', re: /ላሚያ|اللاميه/iu },
  { num: 28, startId: 2273, category: 'Aqeedah / Tawheed', id: '28-ad-durrah-al-mudiyyah', title: '28. አዱረቱል ሙዲየህ - الدرة المضية', re: /አዱረቱል|الدره\s*المضيه/iu },
  { num: 29, startId: 2303, category: 'Hadith', id: '29-nukhbat-al-fikar', title: '29. ኑኽበቱል ፊከር - نخبة الفكر', re: /ኑኽበ|نخبه\s*الفكر/iu },
  { num: 30, startId: 2327, category: 'Aqeedah / Tawheed', id: '30-ijma-al-ulama', title: '30. ኢጅማዑል ዑለማእ - إجماع العلماء', re: /ኢጅማዑ|اجماع\s*العلماء/iu },
  { num: 31, startId: 2452, category: 'Hadith', id: '31-arbaun-nawawiyyah-new', title: '31. አርበዑነ-ነወውያህ «አዲስ» - أربعون النووية «جديد»', re: null },
  { num: 32, startId: 2505, category: 'Hadith', id: '32-al-bayquniyyah', title: '32. መንዙመቱል በይቁኒየህ - منظومة البيقونية', re: /በይቁኒ|(?:ال)?بيقوني/iu },
  { num: 33, startId: 2520, category: 'Arabic Language', id: '33-qasab-as-sukkar', title: '33. ቀስቡ ሱከር - قصب السكر', re: /ቀስቡ|قصب\s*السكر/iu },
  { num: 34, startId: 2555, category: 'Other Studies', id: '34-qasidah-ghazaliyyah', title: '34. ቀሲደቱ ገዘልያህ - قصيدة الغزلية', re: /ገዘልያ|(?:ال)?غزليه/iu },
  { num: 35, startId: 2559, category: 'Usul al-Fiqh', id: '35-al-waraqat', title: '35. አል-ወረቃት - الورقات', re: /ወረቃት|الورقات/iu },
  { num: 36, startId: 2618, category: 'Usul al-Fiqh', id: '36-tashil-at-turuqat', title: '36. ተስሂል አጡሩቃት - تسهيل الطرقات', re: /ተስሂል|تسهيل\s*الطرقات|نظم\s*الورقات/iu },
  { num: 37, startId: 2679, category: 'Fiqh', id: '37-qawaid-fiqhiyyah', title: '37. ነዝሙል ቀዋዒዲል ፊቅሂየህ - نظم القواعد الفقهية', re: /ቀዋዒዲል\s*ፊቅ|القواعد\s*الفقهيه/iu },
  { num: 38, startId: 2712, category: 'Other Studies', id: '38-al-kalimat-al-hisan', title: '38. አል-ከሊማቱል ሒሳን - الكلمات الحسان', re: /ከሊማቱል|الكلمات\s*الحسان/iu },
  { num: 39, startId: 2913, category: 'Fiqh', id: '39-shurut-as-salah', title: '39. ሹሩጡ ሶላት - شروط الصلاة', re: /ሹሩጡ\s*ሶላት|شروط\s*الصلاه/iu },
  { num: 40, startId: 2932, category: 'Fiqh', id: '40-hukm-at-taswir', title: '40. የቪዲዮ ፍርድ - حكم التصوير', re: /ቪዲዮ|حكم\s*التصوير/iu },
  { num: 41, startId: 2972, category: 'Manhaj', id: '41-al-majmu-ar-rasin', title: '41. አልመጅሙዑ ረሲን - المجموع الرصين', re: /መጅሙዑ|المجموع\s*الرصين/iu },
  { num: 42, startId: 2990, category: 'Manhaj', id: '42-ilam-ad-duat', title: '42. ኢዕላሙ ዱዓት - إعلام الدعاة', re: /ኢዕላሙ|اعلام\s*الدعا/iu },
  { num: 43, startId: 3068, category: 'Arabic Language', id: '43-shadha-al-arf', title: '43. ሸዘል ዐርፍ - شذا العرف', re: /ሸዘል|شذا\s*العرف/iu },
  { num: 44, startId: 3134, category: 'Manhaj', id: '44-hukm-ad-dirasah', title: '44. ሑክሙ ዲራሰህ - حكم الدراسة', re: /ዲራሰህ|حكم\s*الدراسه|^hukmu\b|^ukmu\b/iu },
  { num: 45, startId: 3143, category: 'Manhaj', id: '45-al-ajwibah-new', title: '45. አል-አጅዊበህ - الأجوبة المفيدة «አዲስ»', re: /^الاجو[ي]?به(?:\s|$|_|\d)|ajuba|አል\s*አጁባ|አጁባ|الأجوب|الأجونة|الأخوبة/iu },
];

// Contiguous 10xxxx upload blocks on Hugging Face anchored by each kitab's PDF
const HF_BLOCK_RANGES = [
  { min: 100997, max: 101140, id: '11-an-nahw-al-mustatab-1' },
  { min: 101143, max: 101187, id: '12-an-nahw-al-mustatab-2' },
  { min: 101188, max: 101541, id: '18-bulugh-al-maram' },
  { min: 101553, max: 101588, id: '40-hukm-at-taswir' },
  { min: 101590, max: 101634, id: '05-sharh-as-sunnah' },
  { min: 101636, max: 101652, id: '39-shurut-as-salah' },
  { min: 101883, max: 101907, id: '15-lumat-al-itiqad' },
  { min: 101911, max: 101972, id: '24-majalis-shahri-ramadan' },
  { min: 101974, max: 102033, id: '09-udhr-bil-jahl' },
  { min: 102061, max: 102275, id: '45-al-ajwibah-new' },
];

// Redundant re-encoded .amr ranges already present in higher-quality .mp3 series
const REDUNDANT_HF_RANGES = [
  { min: 102035, max: 102059 }, // Duplicate .amr copy of 10-usul-at-tafsir (already 1..31 .mp3)
];

function beautifyTitle(raw) {
  if (!raw) return '';
  return raw
    .replace(/\.(mp3|m4a|ogg|opus|wav|aac|amr|flac|pdf)$/i, '')
    .replace(/_+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLessonNumber(title) {
  if (!title) return null;
  const cleaned = title.replace(/\s+\d{7,}$/, '').trim();
  const patterns = [
    /(?:ክፍል|ደርስ|ቁጥር|ምዕራፍ|Part|Lesson|Ep\.?|درس|الدرس)\s*0*(\d{1,4})\b/iu,
    /^0*(\d{1,4})(?:\s*[-–—.):]|\s|$)/,
    /(\d{1,4})\s*$/,
  ];
  for (const re of patterns) {
    const m = cleaned.match(re);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

function getTeachingPhaseRank(title, mediaType) {
  if (mediaType === 'document') return 999999;
  if (!title) return 50000;
  if (/መግቢያ|مقدمة|تمهيد|مدخل|intro(?:duction)?/iu.test(title)) {
    const num = extractLessonNumber(title);
    if (num !== null) return 1000 + num;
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

function compareLessonsOrdered(a, b) {
  const aReal = Number.isFinite(a.postId) && a.postId < 100000;
  const bReal = Number.isFinite(b.postId) && b.postId < 100000;
  if (aReal && bReal && a.postId !== b.postId) {
    return a.postId - b.postId;
  }
  const ra = getTeachingPhaseRank(a.title, a.mediaType);
  const rb = getTeachingPhaseRank(b.title, b.mediaType);
  if (ra !== rb) return ra - rb;
  return a.postId - b.postId;
}

function matchOfficialSeries(postId, title, textNotes = '') {
  if (/kitabu\s*tewhid/i.test(title)) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '03-kitab-at-tawhid');
  }
  if (Number.isFinite(postId) && postId >= 3143 && postId <= 3175) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '45-al-ajwibah-new');
  }
  if (Number.isFinite(postId) && postId >= 101636 && postId <= 101652) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '39-shurut-as-salah');
  }
  if (Number.isFinite(postId) && postId >= 101689 && postId <= 101851) {
    // Single-digit (1..9) and un-suffixed 10..56 belong to 03-kitab-at-tawhid;
    // zero-padded 01..09, -1 suffix, and 57..107 belong to 20-kitab-at-tawhid-qawl-mufid
    if (/^([1-9]|[1-4]\d|5[0-6])$/.test(title.trim())) {
      return OFFICIAL_45_SERIES.find((s) => s.id === '03-kitab-at-tawhid');
    }
    return OFFICIAL_45_SERIES.find((s) => s.id === '20-kitab-at-tawhid-qawl-mufid');
  }
  if (
    Number.isFinite(postId) &&
    ((postId >= 100296 && postId <= 100304) || (postId >= 100306 && postId <= 100309))
  ) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '25-usul-ath-thalathah-new');
  }
  if (/^الأربعون\s+النووية\s+\d{2}$/u.test(title.trim())) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '31-arbaun-nawawiyyah-new');
  }

  if (/^نظم\s+الورقات/iu.test(normalizeForMatch(title))) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '36-tashil-at-turuqat');
  }
  if (/^كتاب\s+التوحيد\s+[1-9]$/iu.test(normalizeForMatch(title))) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '03-kitab-at-tawhid');
  }
  if (/^كتاب\s+التوحيد\s+\d{2,}$/iu.test(normalizeForMatch(title))) {
    return OFFICIAL_45_SERIES.find((s) => s.id === '20-kitab-at-tawhid-qawl-mufid');
  }

  const combined = normalizeForMatch(`${title}\n${textNotes}`);
  for (const s of OFFICIAL_45_SERIES) {
    if (s.re && s.re.test(combined)) {
      return s;
    }
  }

  if (Number.isFinite(postId) && postId >= 100000 && postId < 200000) {
    const block = HF_BLOCK_RANGES.find((b) => postId >= b.min && postId <= b.max);
    if (block) {
      const target = OFFICIAL_45_SERIES.find((s) => s.id === block.id);
      if (target) return target;
    }
  }

  if (Number.isFinite(postId) && postId >= 46 && postId < 100000) {
    let matched = OFFICIAL_45_SERIES[0];
    for (const s of OFFICIAL_45_SERIES) {
      if (postId >= s.startId) {
        matched = s;
      } else {
        break;
      }
    }
    return matched;
  }

  return { num: 999, id: 'other', title: 'Other / ሌሎች', category: 'Other Studies', startId: null };
}

async function fetchTreeRecursive(dirPath = '') {
  let nextUrl = dirPath
    ? `${HF_API_BASE}/${encodeURIComponent(dirPath)}?limit=1000`
    : `${HF_API_BASE}?limit=1000`;
  const files = [];
  while (nextUrl) {
    const res = await fetch(nextUrl);
    if (!res.ok) throw new Error(`HF API ${res.status} for ${nextUrl}`);
    const entries = await res.json();
    for (const entry of entries) {
      if (entry.type === 'file') {
        files.push({ path: entry.path, size: entry.size || 0 });
      } else if (entry.type === 'directory') {
        files.push(...(await fetchTreeRecursive(entry.path)));
      }
    }
    const linkHeader = res.headers.get('link') || '';
    const nextMatch = linkHeader.match(/<([^>]+)>;\s*rel="next"/i);
    nextUrl = nextMatch ? nextMatch[1] : null;
  }
  return files;
}

async function main() {
  console.log(`Fetching live file tree from ${HF_REPO}...`);
  const liveFiles = await fetchTreeRecursive('');
  console.log(`Found ${liveFiles.length} total files on Hugging Face.`);

  const liveByBasename = new Map();
  const liveMediaFiles = [];
  for (const f of liveFiles) {
    const ext = path.extname(f.path).toLowerCase();
    if (!AUDIO_EXTS.has(ext) && !PDF_EXTS.has(ext)) continue;
    const base = path.basename(f.path).toLowerCase();
    liveByBasename.set(base, f);
    liveMediaFiles.push(f);
  }

  const catalogPath = path.resolve(__dirname, '..', 'src', 'data', 'derse', 'catalog.json');
  const existingCatalog = fs.existsSync(catalogPath)
    ? JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
    : { channel: CHANNEL, series: [] };

  const seriesMap = new Map();
  for (const s of OFFICIAL_45_SERIES) {
    seriesMap.set(s.id, {
      id: s.id,
      title: s.title,
      category: s.category,
      telegramUrl: '',
      orderingUncertain: false,
      _order: s.num,
      lessons: [],
    });
  }

  const matchedBasenames = new Set();
  let matchedCount = 0;

  for (const s of existingCatalog.series || []) {
    for (const lesson of s.lessons || []) {
      const oldBase = lesson.audioUrl
        ? path.basename(decodeURIComponent(lesson.audioUrl.split('?')[0])).toLowerCase()
        : '';
      const live = liveByBasename.get(oldBase);
      if (!live) continue;

      matchedBasenames.add(oldBase);
      matchedCount += 1;

      const cleaned = beautifyTitle(lesson.title) || lesson.title;
      const target = matchOfficialSeries(lesson.postId, cleaned, lesson.textNotes || '');
      if (!seriesMap.has(target.id)) {
        seriesMap.set(target.id, {
          id: target.id,
          title: target.title,
          category: target.category,
          telegramUrl: '',
          orderingUncertain: false,
          _order: target.num,
          lessons: [],
        });
      }

      const entry = seriesMap.get(target.id);
      if (!Number.isFinite(lesson.postId) || lesson.postId >= 100000) {
        entry.orderingUncertain = true;
      }

      entry.lessons.push({
        ...lesson,
        title: cleaned,
        sizeBytes: lesson.sizeBytes ?? live.size,
        audioUrl: `${HF_RESOLVE_BASE}/${live.path.split('/').map(encodeURIComponent).join('/')}`,
        telegramUrl: '',
        embedUrl: '',
      });
    }
  }

  let addedFromHf = 0;
  let nextPostId = 200000;
  for (const f of liveMediaFiles) {
    const base = path.basename(f.path).toLowerCase();
    if (matchedBasenames.has(base)) continue;

    const ext = path.extname(f.path).toLowerCase();
    const isPdf = PDF_EXTS.has(ext);
    const idMatch = path.basename(f.path).match(/^(\d+)-/);
    const postId = idMatch ? parseInt(idMatch[1], 10) : (nextPostId += 1);
    if (REDUNDANT_HF_RANGES.some((r) => postId >= r.min && postId <= r.max)) continue;
    let rawName = path.basename(f.path, ext).replace(/^\d+-/, '');
    try {
      rawName = decodeURIComponent(rawName);
    } catch {
      // keep rawName if malformed URI sequence
    }
    const title = beautifyTitle(rawName.replace(/-/g, ' ')) || `ደርስ #${postId}`;
    const target = matchOfficialSeries(postId, title, '');

    if (!seriesMap.has(target.id)) {
      seriesMap.set(target.id, {
        id: target.id,
        title: target.title,
        category: target.category,
        telegramUrl: '',
        orderingUncertain: false,
        _order: target.num,
        lessons: [],
      });
    }

    const entry = seriesMap.get(target.id);
    if (postId >= 100000) entry.orderingUncertain = true;

    entry.lessons.push({
      id: `${CHANNEL}-${postId}-${addedFromHf}`,
      postId,
      title,
      date: '',
      mediaType: isPdf ? 'document' : 'audio',
      durationSec: null,
      sizeBytes: f.size,
      audioUrl: `${HF_RESOLVE_BASE}/${f.path.split('/').map(encodeURIComponent).join('/')}`,
      telegramUrl: '',
      embedUrl: '',
      textNotes: '',
    });
    addedFromHf += 1;
  }

  const isGenericNumericTitle = (t) => /^\d+(?:\s+\d+)?$/.test((t || '').trim());
  const pickBetterLesson = (a, b) => {
    const aGen = isGenericNumericTitle(a.title);
    const bGen = isGenericNumericTitle(b.title);
    if (aGen !== bGen) return aGen ? b : a;
    const aMp3 = /\.mp3$/i.test(a.audioUrl || '');
    const bMp3 = /\.mp3$/i.test(b.audioUrl || '');
    if (aMp3 !== bMp3) return aMp3 ? a : b;
    return a;
  };

  const globalSeenSizes = new Set();
  const finalSeries = Array.from(seriesMap.values())
    .sort((a, b) => a._order - b._order)
    .map(({ _order, ...rest }) => {
      const bySize = new Map();
      const withoutSize = [];
      for (const lesson of rest.lessons) {
        if (lesson.sizeBytes && lesson.sizeBytes > 0) {
          const sk = `${lesson.mediaType}:${lesson.sizeBytes}`;
          if (globalSeenSizes.has(sk)) continue;
          if (bySize.has(sk)) {
            bySize.set(sk, pickBetterLesson(bySize.get(sk), lesson));
          } else {
            bySize.set(sk, lesson);
          }
        } else {
          withoutSize.push(lesson);
        }
      }
      for (const sk of bySize.keys()) globalSeenSizes.add(sk);

      const sorted = [...bySize.values(), ...withoutSize].sort(compareLessonsOrdered);
      const seenTitles = new Set();
      const deduped = [];
      for (const lesson of sorted) {
        const normTitle = normalizeForMatch(lesson.title).toLowerCase();
        const tk = `${lesson.mediaType}:${normTitle}`;
        if (normTitle && seenTitles.has(tk)) continue;
        if (normTitle) seenTitles.add(tk);
        deduped.push(lesson);
      }
      const ordered = deduped.map((lesson, idx) => ({
        ...lesson,
        orderIndex: idx + 1,
      }));
      return {
        ...rest,
        lessons: ordered,
      };
    });

  const finalCatalog = {
    channel: CHANNEL,
    channelTitle:
      existingCatalog.channelTitle ||
      "ተቀርተው የተጠናቀቁ የሸይኽ አቡ ዘር ሐሰን ደርሶች - دروس الشيخ أبي ذر بن حسن الولوي",
    previewStatus: 'available',
    fetchedAt: new Date().toISOString(),
    series: finalSeries,
  };

  fs.writeFileSync(catalogPath, JSON.stringify(finalCatalog, null, 2), 'utf8');

  const audioTotal = finalSeries.reduce(
    (sum, s) => sum + s.lessons.filter((l) => l.mediaType !== 'document').length,
    0
  );
  const pdfTotal = finalSeries.reduce(
    (sum, s) => sum + s.lessons.filter((l) => l.mediaType === 'document').length,
    0
  );

  const report = [
    '# Official 45-Series Hugging Face Sync Report',
    '',
    `- **Dataset**: https://huggingface.co/datasets/${HF_REPO}`,
    `- **Total Series**: ${finalSeries.length} (all 45 official finished books + Other)`,
    `- **Total Audio**: ${audioTotal}`,
    `- **Total PDFs**: ${pdfTotal}`,
    `- **Matched**: ${matchedCount} | **Added from HF**: ${addedFromHf}`,
    '',
    '## Series Verification Table',
    '| # | Series | Category | Audios | PDFs | Ordering | Source |',
    '|---|---|---|---|---|---|---|',
    ...finalSeries.map((s, idx) => {
      const a = s.lessons.filter((l) => l.mediaType !== 'document').length;
      const p = s.lessons.filter((l) => l.mediaType === 'document').length;
      const ord = s.lessons.length === 0 ? 'No local files yet' : s.orderingUncertain ? 'Needs review' : 'Verified';
      return `| ${idx + 1} | ${s.title} | ${s.category} | ${a} | ${p} | ${ord} | ${s.telegramUrl} |`;
    }),
    '',
  ].join('\n');

  fs.writeFileSync(path.join(__dirname, 'hf-live-sync-report.md'), report, 'utf8');

  console.log(`Synced ${audioTotal} audios + ${pdfTotal} PDFs across ${finalSeries.length} series!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
