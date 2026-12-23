import * as FileSystem from 'expo-file-system/legacy';
import { Linking, Platform } from 'react-native';

export interface ApkDownloadProgress {
  progress: number; // 0..1
  writtenBytes: number;
  totalBytes: number;
}

const UPDATE_DIR = `${FileSystem.cacheDirectory ?? ''}updates/`;
const APK_FILENAME = 'sheikh-abu-zer-update.apk';
const MIN_VALID_APK_BYTES = 1024 * 1024; // 1 MB guard against HTML error bodies

// Android Intent constants
const ACTION_VIEW = 'android.intent.action.VIEW';
const APK_MIME = 'application/vnd.android.package-archive';
const FLAG_GRANT_READ_URI_PERMISSION = 1;
const FLAG_ACTIVITY_NEW_TASK = 268435456;

async function ensureUpdateDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(UPDATE_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(UPDATE_DIR, { intermediates: true });
  }
}

export function getUpdateApkUri(): string {
  return `${UPDATE_DIR}${APK_FILENAME}`;
}

/**
 * Downloads the release APK inside the app cache with live progress updates.
 * Never opens Chrome.
 */
export async function downloadApkInApp(
  downloadUrl: string,
  onProgress: (p: ApkDownloadProgress) => void
): Promise<string> {
  if (!downloadUrl || !/^https?:\/\//i.test(downloadUrl)) {
    throw new Error('Invalid APK download URL');
  }

  await ensureUpdateDir();
  const targetUri = getUpdateApkUri();

  // Remove any previous cached APK before downloading the fresh release
  await FileSystem.deleteAsync(targetUri, { idempotent: true }).catch(() => {});

  const resumable = FileSystem.createDownloadResumable(
    downloadUrl,
    targetUri,
    {},
    (dp) => {
      const total = dp.totalBytesExpectedToWrite > 0 ? dp.totalBytesExpectedToWrite : 0;
      const ratio = total > 0 ? Math.max(0, Math.min(1, dp.totalBytesWritten / total)) : 0;
      onProgress({
        progress: ratio,
        writtenBytes: dp.totalBytesWritten,
        totalBytes: total,
      });
    }
  );

  const result = await resumable.downloadAsync();
  if (!result || !result.uri) {
    throw new Error('APK download failed');
  }

  const info = await FileSystem.getInfoAsync(result.uri);
  const sizeBytes = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;
  if (sizeBytes < MIN_VALID_APK_BYTES) {
    await FileSystem.deleteAsync(result.uri, { idempotent: true }).catch(() => {});
    throw new Error('Downloaded file is not a valid APK');
  }

  onProgress({ progress: 1, writtenBytes: sizeBytes, totalBytes: sizeBytes });
  return result.uri;
}

/**
 * Launches Android's built-in Package Installer directly for a locally downloaded APK.
 * Uses expo-intent-launcher when compiled in the native binary, with a Linking fallback.
 */
export async function launchApkInstaller(localApkUri: string): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  const contentUri = await FileSystem.getContentUriAsync(localApkUri);

  try {
    // Load dynamically so older APKs without the native module don't crash on import
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const IntentLauncher = require('expo-intent-launcher') as typeof import('expo-intent-launcher');
    if (IntentLauncher && typeof IntentLauncher.startActivityAsync === 'function') {
      await IntentLauncher.startActivityAsync(ACTION_VIEW, {
        data: contentUri,
        type: APK_MIME,
        flags: FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK,
      });
      return true;
    }
  } catch {
    // Fall through to Linking content URI attempt
  }

  try {
    await Linking.openURL(contentUri);
    return true;
  } catch {
    return false;
  }
}
