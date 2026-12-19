import { File, FileMode } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import {
  AmrHeaderInfo,
  AmrIndex,
  computeCbrAmrIndex,
  createAmrFrameScanner,
  getAmrSlicePoint,
  getCbrSampleOffsets,
  parseAmrHeader,
} from '../utils/amrParser';

const AUDIO_CACHE_DIR = `${FileSystem.cacheDirectory ?? ''}durus_audio/`;
const SLICE_DIR = `${FileSystem.cacheDirectory ?? ''}durus_slices/`;
const SCAN_CHUNK_SIZE = 512 * 1024;
const COPY_CHUNK_SIZE = 2 * 1024 * 1024;
let cleanedOnBoot = false;

const amrIndexCache = new Map<string, AmrIndex>();
const inFlightDownloads = new Map<string, Promise<string>>();

function sanitizeKey(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function inferAudioExtension(url: string): string {
  const clean = url.split('?')[0];
  const match = clean.match(/\.(amr|mp3|m4a|ogg|opus|wav|aac|mp4)$/i);
  return match ? `.${match[1].toLowerCase()}` : '.mp3';
}

export function isAmrUrlOrUri(uri: string): boolean {
  const clean = uri.split('?')[0];
  return /\.amr$/i.test(clean);
}

async function ensureDir(dirUri: string): Promise<void> {
  if (!dirUri) return;
  const info = await FileSystem.getInfoAsync(dirUri);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dirUri, { intermediates: true });
  }
}

export async function ensureCachedAudioUri(
  lessonId: string,
  remoteUrl: string,
  onProgress?: (ratio: number) => void
): Promise<string> {
  if (!/^https?:\/\//i.test(remoteUrl)) {
    return remoteUrl;
  }

  const ext = inferAudioExtension(remoteUrl);
  const safeId = sanitizeKey(lessonId);
  const finalUri = `${AUDIO_CACHE_DIR}${safeId}${ext}`;
  const partUri = `${finalUri}.part`;

  const existing = await FileSystem.getInfoAsync(finalUri);
  if (existing.exists && 'size' in existing && typeof existing.size === 'number' && existing.size > 1024) {
    onProgress?.(1);
    return finalUri;
  }

  const active = inFlightDownloads.get(finalUri);
  if (active) {
    return active;
  }

  const downloadPromise = (async () => {
    try {
      await ensureDir(AUDIO_CACHE_DIR);
      await FileSystem.deleteAsync(partUri, { idempotent: true }).catch(() => {});

      const resumable = FileSystem.createDownloadResumable(
        remoteUrl,
        partUri,
        {},
        (dp) => {
          if (dp.totalBytesExpectedToWrite > 0) {
            onProgress?.(Math.min(1, dp.totalBytesWritten / dp.totalBytesExpectedToWrite));
          }
        }
      );

      const res = await resumable.downloadAsync();
      if (!res || !res.uri) {
        throw new Error('Failed to cache audio file');
      }

      const info = await FileSystem.getInfoAsync(res.uri);
      if (!info.exists || !('size' in info) || typeof info.size !== 'number' || info.size <= 0) {
        await FileSystem.deleteAsync(partUri, { idempotent: true }).catch(() => {});
        throw new Error('Downloaded audio file is empty');
      }

      await FileSystem.deleteAsync(finalUri, { idempotent: true }).catch(() => {});
      await FileSystem.moveAsync({ from: partUri, to: finalUri });
      onProgress?.(1);
      return finalUri;
    } finally {
      inFlightDownloads.delete(finalUri);
    }
  })();

  inFlightDownloads.set(finalUri, downloadPromise);
  return downloadPromise;
}

export function detectAmrHeader(localUri: string): AmrHeaderInfo | null {
  try {
    const file = new File(localUri);
    if (!file.exists) return null;
    const handle = file.open(FileMode.ReadOnly);
    try {
      const head = handle.readBytesSync(9);
      return parseAmrHeader(head);
    } finally {
      handle.close();
    }
  } catch {
    return null;
  }
}

export async function buildAmrIndex(localUri: string): Promise<AmrIndex | null> {
  try {
    const file = new File(localUri);
    if (!file.exists) return null;
    const fileSize = file.size ?? 0;
    if (fileSize <= 10) return null;

    const cacheKey = `${localUri}:${fileSize}`;
    const cached = amrIndexCache.get(cacheKey);
    if (cached) return cached;

    const handle = file.open(FileMode.ReadOnly);
    try {
      const probe = handle.readBytesSync(12);
      const header = parseAmrHeader(probe);
      if (!header || probe.length <= header.headerLength) {
        return null;
      }

      const firstFrameByte = probe[header.headerLength];
      const firstFt = (firstFrameByte >> 3) & 0x0f;
      const cbrCandidate = computeCbrAmrIndex(header, fileSize, firstFrameByte);

      if (cbrCandidate) {
        // Verify 16 evenly spaced frames across the file share the same AMR frame type
        const sampleOffsets = getCbrSampleOffsets(cbrCandidate, 16);
        let matchesCbr = true;
        for (const offset of sampleOffsets) {
          handle.offset = offset;
          const b = handle.readBytesSync(1);
          if (b.length === 0 || ((b[0] >> 3) & 0x0f) !== firstFt) {
            matchesCbr = false;
            break;
          }
        }
        if (matchesCbr) {
          amrIndexCache.set(cacheKey, cbrCandidate);
          return cbrCandidate;
        }
      }

      // VBR fallback: scan full file in 256 KB chunks to build exact 0.2s seek checkpoints
      handle.offset = 0;
      const scanner = createAmrFrameScanner(header, fileSize, 10);
      while (true) {
        const chunk = await handle.readBytes(SCAN_CHUNK_SIZE);
        if (chunk.length === 0) break;
        scanner.feed(chunk);
      }
      const vbrIndex = scanner.finalize();
      if (vbrIndex.frameCount <= 0) return null;
      amrIndexCache.set(cacheKey, vbrIndex);
      return vbrIndex;
    } finally {
      handle.close();
    }
  } catch {
    return null;
  }
}

export interface AmrSliceResult {
  uri: string;
  startSec: number;
  isSlice: boolean;
}

export async function createAmrSlice(
  localUri: string,
  index: AmrIndex,
  targetSec: number,
  tag: string
): Promise<AmrSliceResult> {
  const point = getAmrSlicePoint(index, targetSec);
  if (point.isStart) {
    return {
      uri: localUri,
      startSec: 0,
      isSlice: false,
    };
  }

  await ensureDir(SLICE_DIR);
  if (!cleanedOnBoot) {
    cleanedOnBoot = true;
    cleanupAllSlices().catch(() => {});
  }
  const safeTag = sanitizeKey(tag);
  const sliceUri = `${SLICE_DIR}slice_${safeTag}_${Date.now()}_${Math.floor(Math.random() * 1000)}.amr`;
  const srcFile = new File(localUri);
  const dstFile = new File(sliceUri);
  dstFile.create({ intermediates: true, overwrite: true });

  const srcHandle = srcFile.open(FileMode.ReadOnly);
  const dstHandle = dstFile.open(FileMode.WriteOnly);

  try {
    await dstHandle.writeBytes(index.headerBytes);
    srcHandle.offset = point.byteOffset;
    while (true) {
      const chunk = await srcHandle.readBytes(COPY_CHUNK_SIZE);
      if (chunk.length === 0) break;
      await dstHandle.writeBytes(chunk);
    }
    return {
      uri: dstFile.uri,
      startSec: point.startSec,
      isSlice: true,
    };
  } catch (err) {
    try {
      await FileSystem.deleteAsync(sliceUri, { idempotent: true });
    } catch {
      // Ignore cleanup errors
    }
    throw err;
  } finally {
    srcHandle.close();
    dstHandle.close();
  }
}

export async function cleanupSliceFile(uri: string | null | undefined): Promise<void> {
  if (!uri || !uri.includes('durus_slices/')) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // Ignore missing slice file
  }
}

export async function cleanupAllSlices(keepUri?: string | null): Promise<void> {
  if (!SLICE_DIR) return;
  try {
    const info = await FileSystem.getInfoAsync(SLICE_DIR);
    if (!info.exists) return;
    const files = await FileSystem.readDirectoryAsync(SLICE_DIR);
    await Promise.all(
      files.map(async (name) => {
        const uri = `${SLICE_DIR}${name}`;
        if (keepUri && uri === keepUri) return;
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      })
    );
  } catch {
    // Ignore cleanup errors
  }
}
