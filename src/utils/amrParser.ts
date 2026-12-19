export type AmrKind = 'nb' | 'wb';

export const AMR_NB_MAGIC = new Uint8Array([0x23, 0x21, 0x41, 0x4d, 0x52, 0x0a]); // #!AMR\n
export const AMR_WB_MAGIC = new Uint8Array([
  0x23, 0x21, 0x41, 0x4d, 0x52, 0x2d, 0x57, 0x42, 0x0a,
]); // #!AMR-WB\n

export const AMR_FRAME_DURATION_SEC = 0.02;

// Total bytes per frame INCLUDING the 1-byte TOC frame header (RFC 4867)
export const AMR_NB_FRAME_BYTES = [
  13, 14, 16, 18, 20, 21, 27, 32, 6, 1, 1, 1, 1, 1, 1, 1,
] as const;

export const AMR_WB_FRAME_BYTES = [
  18, 24, 33, 37, 41, 47, 51, 59, 61, 6, 1, 1, 1, 1, 1, 1,
] as const;

export interface AmrHeaderInfo {
  kind: AmrKind;
  headerBytes: Uint8Array;
  headerLength: number;
}

export interface AmrIndex {
  kind: AmrKind;
  headerBytes: Uint8Array;
  headerLength: number;
  fileSize: number;
  frameCount: number;
  durationSec: number;
  isCbr: boolean;
  cbrFrameSize?: number;
  checkpointFrames: number;
  checkpointOffsets?: number[];
}

export interface AmrSlicePoint {
  frameIndex: number;
  byteOffset: number;
  startSec: number;
  isStart: boolean;
}

function bytesEqualPrefix(bytes: Uint8Array, prefix: Uint8Array): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

export function parseAmrHeader(bytes: Uint8Array): AmrHeaderInfo | null {
  if (bytesEqualPrefix(bytes, AMR_WB_MAGIC)) {
    return {
      kind: 'wb',
      headerBytes: new Uint8Array(AMR_WB_MAGIC),
      headerLength: AMR_WB_MAGIC.length,
    };
  }
  if (bytesEqualPrefix(bytes, AMR_NB_MAGIC)) {
    return {
      kind: 'nb',
      headerBytes: new Uint8Array(AMR_NB_MAGIC),
      headerLength: AMR_NB_MAGIC.length,
    };
  }
  return null;
}

export function getAmrFrameSize(kind: AmrKind, frameHeaderByte: number): number {
  const ft = (frameHeaderByte >> 3) & 0x0f;
  return kind === 'wb' ? AMR_WB_FRAME_BYTES[ft] : AMR_NB_FRAME_BYTES[ft];
}

export function isValidAmrFrameHeader(kind: AmrKind, frameHeaderByte: number): boolean {
  const ft = (frameHeaderByte >> 3) & 0x0f;
  // Standard speech/SID/NO_DATA frame types (ignore reserved padding bits check for loose tolerance)
  if (kind === 'wb') {
    return ft <= 9 || ft === 14 || ft === 15;
  }
  return ft <= 8 || ft === 15;
}

export function computeCbrAmrIndex(
  header: AmrHeaderInfo,
  fileSize: number,
  firstFrameHeaderByte: number
): AmrIndex | null {
  if (!isValidAmrFrameHeader(header.kind, firstFrameHeaderByte)) {
    return null;
  }
  const frameSize = getAmrFrameSize(header.kind, firstFrameHeaderByte);
  if (frameSize <= 1) {
    return null;
  }
  const payloadSize = fileSize - header.headerLength;
  if (payloadSize <= 0 || payloadSize % frameSize !== 0) {
    return null;
  }
  const frameCount = payloadSize / frameSize;
  return {
    kind: header.kind,
    headerBytes: header.headerBytes,
    headerLength: header.headerLength,
    fileSize,
    frameCount,
    durationSec: frameCount * AMR_FRAME_DURATION_SEC,
    isCbr: true,
    cbrFrameSize: frameSize,
    checkpointFrames: 1,
  };
}

export function getCbrSampleOffsets(index: AmrIndex, sampleCount = 16): number[] {
  if (!index.isCbr || !index.cbrFrameSize || index.frameCount <= 0) return [];
  if (index.frameCount <= sampleCount) {
    return Array.from({ length: index.frameCount }, (_, i) => index.headerLength + i * index.cbrFrameSize!);
  }
  const offsets: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const frame = Math.floor((i * (index.frameCount - 1)) / (sampleCount - 1));
    offsets.push(index.headerLength + frame * index.cbrFrameSize);
  }
  return offsets;
}

export interface AmrFrameScanner {
  feed: (chunk: Uint8Array) => void;
  finalize: () => AmrIndex;
}

/**
 * Streaming AMR frame scanner for VBR files (or files spanning chunk boundaries).
 * Records byte offsets every `checkpointFrames` frames (default 10 = 0.2s seek precision).
 */
export function createAmrFrameScanner(
  header: AmrHeaderInfo,
  fileSize: number,
  checkpointFrames = 10
): AmrFrameScanner {
  let absPos = 0;
  let headerBytesSkipped = 0;
  let remainingInFrame = 0;
  let frameCount = 0;
  const checkpointOffsets: number[] = [];

  return {
    feed(chunk: Uint8Array) {
      let i = 0;
      const len = chunk.length;

      // Skip magic header bytes at start of file
      if (headerBytesSkipped < header.headerLength) {
        const toSkip = Math.min(header.headerLength - headerBytesSkipped, len);
        headerBytesSkipped += toSkip;
        i += toSkip;
        absPos += toSkip;
      }

      while (i < len) {
        if (remainingInFrame > 0) {
          const skip = Math.min(remainingInFrame, len - i);
          remainingInFrame -= skip;
          i += skip;
          absPos += skip;
          continue;
        }

        const headerByte = chunk[i];
        const frameSize = getAmrFrameSize(header.kind, headerByte);

        if (frameCount % checkpointFrames === 0) {
          checkpointOffsets.push(absPos);
        }
        frameCount += 1;

        if (frameSize <= 1) {
          i += 1;
          absPos += 1;
        } else {
          const advance = Math.min(frameSize, len - i);
          remainingInFrame = frameSize - advance;
          i += advance;
          absPos += advance;
        }
      }
    },
    finalize(): AmrIndex {
      return {
        kind: header.kind,
        headerBytes: header.headerBytes,
        headerLength: header.headerLength,
        fileSize,
        frameCount,
        durationSec: frameCount * AMR_FRAME_DURATION_SEC,
        isCbr: false,
        checkpointFrames,
        checkpointOffsets,
      };
    },
  };
}

export function getAmrSlicePoint(index: AmrIndex, targetSec: number): AmrSlicePoint {
  if (!Number.isFinite(targetSec) || targetSec < 0.2 || index.frameCount <= 1) {
    return {
      frameIndex: 0,
      byteOffset: index.headerLength,
      startSec: 0,
      isStart: true,
    };
  }

  const tailGuard = Math.min(0.5, index.durationSec * 0.1);
  const maxTarget = Math.max(0, index.durationSec - tailGuard);
  const clamped = Math.max(0, Math.min(targetSec, maxTarget));

  if (index.isCbr && index.cbrFrameSize) {
    const frameIndex = Math.min(
      Math.max(0, Math.round(clamped / AMR_FRAME_DURATION_SEC)),
      index.frameCount - 1
    );
    if (frameIndex <= 0) {
      return {
        frameIndex: 0,
        byteOffset: index.headerLength,
        startSec: 0,
        isStart: true,
      };
    }
    return {
      frameIndex,
      byteOffset: index.headerLength + frameIndex * index.cbrFrameSize,
      startSec: frameIndex * AMR_FRAME_DURATION_SEC,
      isStart: false,
    };
  }

  const checkpoints = index.checkpointOffsets ?? [];
  if (checkpoints.length <= 1) {
    return {
      frameIndex: 0,
      byteOffset: index.headerLength,
      startSec: 0,
      isStart: true,
    };
  }

  const stepSec = AMR_FRAME_DURATION_SEC * index.checkpointFrames;
  const cpIdx = Math.min(
    Math.max(0, Math.round(clamped / stepSec)),
    checkpoints.length - 1
  );
  if (cpIdx <= 0) {
    return {
      frameIndex: 0,
      byteOffset: index.headerLength,
      startSec: 0,
      isStart: true,
    };
  }

  const frameIndex = cpIdx * index.checkpointFrames;
  return {
    frameIndex,
    byteOffset: checkpoints[cpIdx],
    startSec: frameIndex * AMR_FRAME_DURATION_SEC,
    isStart: false,
  };
}
