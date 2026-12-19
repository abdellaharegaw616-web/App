import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AMR_NB_MAGIC,
  AMR_WB_MAGIC,
  computeCbrAmrIndex,
  createAmrFrameScanner,
  getAmrSlicePoint,
  getCbrSampleOffsets,
  parseAmrHeader,
} from '../src/utils/amrParser.ts';

test('parseAmrHeader recognizes AMR-NB and AMR-WB and rejects MP3', () => {
  const nb = parseAmrHeader(new Uint8Array([...AMR_NB_MAGIC, 0x3c, 0x00]));
  assert.ok(nb);
  assert.equal(nb.kind, 'nb');
  assert.equal(nb.headerLength, 6);

  const wb = parseAmrHeader(new Uint8Array([...AMR_WB_MAGIC, 0x0c, 0x00]));
  assert.ok(wb);
  assert.equal(wb.kind, 'wb');
  assert.equal(wb.headerLength, 9);

  assert.equal(parseAmrHeader(new Uint8Array([0x49, 0x44, 0x33, 0x03])), null);
});

test('computeCbrAmrIndex computes exact AMR-NB CBR duration and slice offsets', () => {
  // Real example: Usul ath-Thalathah 1 (5,099,590 bytes, MR122 = 32 B/frame)
  const fileSize = 5099590;
  const header = parseAmrHeader(AMR_NB_MAGIC)!;
  const index = computeCbrAmrIndex(header, fileSize, 0x3c)!;
  assert.ok(index);
  assert.equal(index.isCbr, true);
  assert.equal(index.cbrFrameSize, 32);
  assert.equal(index.frameCount, 159362);
  assert.equal(Math.round(index.durationSec), 3187);

  const samples = getCbrSampleOffsets(index, 16);
  assert.equal(samples.length, 16);
  assert.equal(samples[0], 6);
  assert.equal(samples[15], 6 + 159361 * 32);

  const sliceStart = getAmrSlicePoint(index, 0.05);
  assert.equal(sliceStart.isStart, true);
  assert.equal(sliceStart.byteOffset, 6);

  const sliceMid = getAmrSlicePoint(index, 600);
  assert.equal(sliceMid.isStart, false);
  assert.equal(sliceMid.frameIndex, 30000);
  assert.equal(sliceMid.startSec, 600);
  assert.equal(sliceMid.byteOffset, 6 + 30000 * 32);
});

test('computeCbrAmrIndex computes exact AMR-WB CBR duration (06-al-ajwibah-al-mufidah)', () => {
  // 24 bytes/frame (FT=1 = 8.85 kbps = 0x0c)
  const frameCount = 233261;
  const fileSize = 9 + frameCount * 24;
  const header = parseAmrHeader(AMR_WB_MAGIC)!;
  const index = computeCbrAmrIndex(header, fileSize, 0x0c)!;
  assert.ok(index);
  assert.equal(index.kind, 'wb');
  assert.equal(index.cbrFrameSize, 24);
  assert.equal(index.frameCount, frameCount);
  assert.equal(Math.abs(index.durationSec - frameCount * 0.02) < 0.001, true);

  const slice = getAmrSlicePoint(index, 1200.0);
  assert.equal(slice.startSec, 1200);
  assert.equal(slice.byteOffset, 9 + 60000 * 24);
});

test('createAmrFrameScanner indexes VBR AMR-NB frames across chunk boundaries', () => {
  // Build synthetic VBR stream: 25 frames alternating FT=7 (32B), FT=0 (13B), FT=8 SID (6B)
  const parts: number[] = [...AMR_NB_MAGIC];
  const expectedOffsets: number[] = [];
  let cursor = AMR_NB_MAGIC.length;

  for (let i = 0; i < 25; i++) {
    expectedOffsets.push(cursor);
    const [hdr, size] = i % 3 === 0 ? [0x3c, 32] : i % 3 === 1 ? [0x04, 13] : [0x44, 6];
    parts.push(hdr);
    for (let j = 1; j < size; j++) parts.push(j & 0xff);
    cursor += size;
  }

  const stream = new Uint8Array(parts);
  const header = parseAmrHeader(stream)!;
  const scanner = createAmrFrameScanner(header, stream.length, 10);

  // Feed in awkward 7-byte chunks to split magic header and frames across boundaries
  for (let pos = 0; pos < stream.length; pos += 7) {
    scanner.feed(stream.subarray(pos, Math.min(stream.length, pos + 7)));
  }

  const index = scanner.finalize();
  assert.equal(index.isCbr, false);
  assert.equal(index.frameCount, 25);
  assert.equal(Math.abs(index.durationSec - 0.5) < 0.001, true);
  assert.deepEqual(index.checkpointOffsets, [
    expectedOffsets[0],
    expectedOffsets[10],
    expectedOffsets[20],
  ]);

  const slice = getAmrSlicePoint(index, 0.2);
  assert.equal(slice.isStart, false);
  assert.equal(slice.frameIndex, 10);
  assert.equal(slice.byteOffset, expectedOffsets[10]);
});
