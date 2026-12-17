import bundledCatalog from '../data/derse/catalog.json';
import { DerseCatalog, DerseLesson, DerseSeries } from '../types/derse';
import { mergeCatalogs } from '../utils/catalogMerge';
import { loadCachedCatalog, saveCachedCatalog } from './userStorage';

const CHANNEL = 'Abuzarehassenlmam';
const HF_CATALOG_URL = 'https://huggingface.co/datasets/AbdellahO/ABUZER/resolve/main/catalog/catalog.json';

export function getBundledCatalog(): DerseCatalog {
  return bundledCatalog as DerseCatalog;
}

export async function getInitialCatalog(): Promise<DerseCatalog> {
  const bundled = getBundledCatalog();
  const cached = await loadCachedCatalog();
  if (!cached) return bundled;
  return mergeCatalogs(bundled, cached);
}

function decodeHtml(input: string): string {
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
    .replace(/\r\n/g, '\n')
    .trim();
}

function parseClientHtml(html: string): DerseLesson[] {
  const blocks = html.split(/<div class="tgme_widget_message_wrap\b/);
  const lessons: DerseLesson[] = [];

  for (let i = 1; i < blocks.length; i += 1) {
    const block = blocks[i];
    const postMatch = block.match(new RegExp(`data-post="${CHANNEL}/(\\d+)"`));
    if (!postMatch) continue;
    const postId = parseInt(postMatch[1], 10);
    if (!Number.isFinite(postId)) continue;

    const dateMatch = block.match(/<time[^>]*datetime="([^"]+)"/);
    const date = dateMatch ? dateMatch[1] : '';

    const textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    const textNotes = textMatch ? decodeHtml(textMatch[1]) : '';

    let mediaType: DerseLesson['mediaType'] = 'text';
    if (/tgme_widget_message_voice/.test(block)) mediaType = 'voice';
    else if (/tgme_widget_message_audio/.test(block)) mediaType = 'audio';
    else if (/tgme_widget_message_document/.test(block)) mediaType = 'document';
    else if (/tgme_widget_message_video/.test(block)) mediaType = 'video';
    else if (/tgme_widget_message_photo/.test(block)) mediaType = 'photo';

    const audioMatch =
      block.match(/<audio[^>]*\ssrc="(https?:\/\/[^"]+)"/i) ||
      block.match(/data-audio="(https?:\/\/[^"]+)"/i);
    const audioUrl = audioMatch ? decodeHtml(audioMatch[1]) : null;

    const firstLine = textNotes
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith('http'));

    lessons.push({
      id: `${CHANNEL}-${postId}`,
      postId,
      title: firstLine ? firstLine.slice(0, 110) : `ደርስ #${postId}`,
      date,
      mediaType,
      durationSec: null,
      sizeBytes: null,
      audioUrl,
      telegramUrl: `https://t.me/${CHANNEL}/${postId}`,
      embedUrl: `https://t.me/${CHANNEL}/${postId}?embed=1`,
      textNotes,
    });
  }

  return lessons;
}

export async function refreshCatalogFromTelegram(
  currentCatalog: DerseCatalog
): Promise<{ status: 'updated' | 'unavailable' | 'error'; catalog: DerseCatalog }> {
  try {
    // 1. Try Hugging Face dataset catalog.json first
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
      // Fallback to Telegram public preview below
    }

    // 2. Fallback to Telegram public preview
    const response = await fetch(`https://t.me/s/${CHANNEL}`);
    if (!response.ok) {
      return { status: 'error', catalog: currentCatalog };
    }
    const finalUrl = response.url || '';
    const html = await response.text();

    if (!finalUrl.includes('/s/') || !html.includes('tgme_widget_message')) {
      const updatedMeta: DerseCatalog = {
        ...currentCatalog,
        previewStatus: 'unavailable',
        fetchedAt: new Date().toISOString(),
      };
      await saveCachedCatalog(updatedMeta);
      return { status: 'unavailable', catalog: updatedMeta };
    }

    const lessons = parseClientHtml(html);
    const incoming: DerseCatalog = {
      channel: CHANNEL,
      previewStatus: 'available',
      fetchedAt: new Date().toISOString(),
      series: [
        {
          id: 'other',
          title: 'Other / ሌሎች',
          lessons,
        },
      ],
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

  const postId = params.postId && Number.isFinite(params.postId)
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
    telegramUrl: `https://t.me/${CHANNEL}/${postId}`,
    embedUrl: `https://t.me/${CHANNEL}/${postId}?embed=1`,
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
