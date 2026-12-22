const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { patchAudioGradleText, patchAudioModuleText } = require('../plugins/withAmrSeeking');

const ROOT = process.cwd();

test('withAmrSeeking patches expo-audio build.gradle and AudioModule.kt idempotently', () => {
  const gradleSrc = fs.readFileSync(
    path.join(ROOT, 'node_modules', 'expo-audio', 'android', 'build.gradle'),
    'utf8'
  );
  const patchedGradle = patchAudioGradleText(gradleSrc);
  assert.match(patchedGradle, /androidx\.media3:media3-extractor:\$androidxMedia3Version/);
  assert.equal(patchAudioGradleText(patchedGradle), patchedGradle);

  const moduleSrc = fs.readFileSync(
    path.join(
      ROOT,
      'node_modules',
      'expo-audio',
      'android',
      'src',
      'main',
      'java',
      'expo',
      'modules',
      'audio',
      'AudioModule.kt'
    ),
    'utf8'
  );
  const patchedModule = patchAudioModuleText(moduleSrc);
  assert.match(patchedModule, /import androidx\.media3\.extractor\.DefaultExtractorsFactory/);
  assert.match(patchedModule, /import androidx\.media3\.extractor\.amr\.AmrExtractor/);
  assert.match(patchedModule, /\.setConstantBitrateSeekingEnabled\(true\)/);
  assert.match(
    patchedModule,
    /\.setAmrExtractorFlags\(AmrExtractor\.FLAG_ENABLE_CONSTANT_BITRATE_SEEKING\)/
  );
  assert.equal(patchAudioModuleText(patchedModule), patchedModule);
});
