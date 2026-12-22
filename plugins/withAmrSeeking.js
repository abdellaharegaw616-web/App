const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const EXTRACTOR_DEP =
  '  implementation "androidx.media3:media3-extractor:$androidxMedia3Version"';
const EXOPLAYER_DEP_ANCHOR =
  '  implementation "androidx.media3:media3-exoplayer:$androidxMedia3Version"';

const IMPORT_ANCHOR = 'import androidx.media3.exoplayer.source.ProgressiveMediaSource';
const IMPORT_ADDITIONS = [
  'import androidx.media3.extractor.DefaultExtractorsFactory',
  'import androidx.media3.extractor.amr.AmrExtractor',
].join('\n');

const FACTORY_TARGET = '      CONTENT_TYPE_OTHER -> ProgressiveMediaSource.Factory(factory)';
const FACTORY_REPLACEMENT = [
  '      CONTENT_TYPE_OTHER -> ProgressiveMediaSource.Factory(',
  '        factory,',
  '        DefaultExtractorsFactory()',
  '          .setConstantBitrateSeekingEnabled(true)',
  '          .setAmrExtractorFlags(AmrExtractor.FLAG_ENABLE_CONSTANT_BITRATE_SEEKING)',
  '      )',
].join('\n');

function patchAudioGradleText(source) {
  if (source.includes('androidx.media3:media3-extractor')) {
    return source;
  }
  if (!source.includes(EXOPLAYER_DEP_ANCHOR)) {
    throw new Error('withAmrSeeking: could not find media3-exoplayer dependency anchor in expo-audio build.gradle');
  }
  return source.replace(EXOPLAYER_DEP_ANCHOR, `${EXOPLAYER_DEP_ANCHOR}\n${EXTRACTOR_DEP}`);
}

function patchAudioModuleText(source) {
  let out = source;
  if (!out.includes('androidx.media3.extractor.DefaultExtractorsFactory')) {
    if (!out.includes(IMPORT_ANCHOR)) {
      throw new Error('withAmrSeeking: could not find ProgressiveMediaSource import anchor in AudioModule.kt');
    }
    out = out.replace(IMPORT_ANCHOR, `${IMPORT_ANCHOR}\n${IMPORT_ADDITIONS}`);
  }
  if (!out.includes('setAmrExtractorFlags')) {
    if (!out.includes(FACTORY_TARGET)) {
      throw new Error('withAmrSeeking: could not find ProgressiveMediaSource.Factory anchor in AudioModule.kt');
    }
    out = out.replace(FACTORY_TARGET, FACTORY_REPLACEMENT);
  }
  return out;
}

function applyAmrSeekingPatch(projectRoot) {
  const gradlePath = path.join(projectRoot, 'node_modules', 'expo-audio', 'android', 'build.gradle');
  const modulePath = path.join(
    projectRoot,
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
  );

  if (!fs.existsSync(gradlePath) || !fs.existsSync(modulePath)) {
    throw new Error('withAmrSeeking: expo-audio Android sources not found under node_modules');
  }

  const nextGradle = patchAudioGradleText(fs.readFileSync(gradlePath, 'utf8'));
  fs.writeFileSync(gradlePath, nextGradle, 'utf8');

  const nextModule = patchAudioModuleText(fs.readFileSync(modulePath, 'utf8'));
  fs.writeFileSync(modulePath, nextModule, 'utf8');
}

const withAmrSeeking = (config) =>
  withDangerousMod(config, [
    'android',
    async (modConfig) => {
      applyAmrSeekingPatch(modConfig.modRequest.projectRoot);
      return modConfig;
    },
  ]);

module.exports = withAmrSeeking;
module.exports.patchAudioGradleText = patchAudioGradleText;
module.exports.patchAudioModuleText = patchAudioModuleText;
module.exports.applyAmrSeekingPatch = applyAmrSeekingPatch;
