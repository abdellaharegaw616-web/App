import * as Updates from 'expo-updates';
import {
  APP_JS_VERSION,
  compareVersions,
  GITHUB_LATEST_RELEASE_API,
  GITHUB_LATEST_RELEASE_PAGE,
} from '../constants/appVersion';

export type OtaUpdateResult = 'updated' | 'up_to_date' | 'unavailable' | 'error';

export interface MandatoryUpdateState {
  required: boolean;
  kind: 'ota' | 'apk';
  latestVersion?: string;
  downloadUrl?: string;
}

type Listener = (state: MandatoryUpdateState) => void;

let isChecking = false;
let currentState: MandatoryUpdateState = { required: false, kind: 'ota' };
const listeners = new Set<Listener>();

function emit(next: MandatoryUpdateState) {
  currentState = next;
  listeners.forEach((fn) => fn(next));
}

export function getMandatoryUpdateState(): MandatoryUpdateState {
  return currentState;
}

export function subscribeMandatoryUpdate(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export async function applyOtaReload(): Promise<boolean> {
  if (__DEV__ || !Updates.isEnabled) return false;
  try {
    await Updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
}

async function checkRemoteApkVersion(): Promise<{
  latestVersion: string;
  downloadUrl: string;
} | null> {
  try {
    const res = await fetch(GITHUB_LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      assets?: { name?: string; browser_download_url?: string }[];
    };
    const tag = (data.tag_name || '').trim();
    if (!tag || compareVersions(APP_JS_VERSION, tag) >= 0) {
      return null;
    }
    const apkAsset = data.assets?.find((a) => (a.name || '').toLowerCase().endsWith('.apk'));
    return {
      latestVersion: tag,
      downloadUrl: apkAsset?.browser_download_url || data.html_url || GITHUB_LATEST_RELEASE_PAGE,
    };
  } catch {
    return null;
  }
}

export async function checkAndApplyOtaUpdate(): Promise<OtaUpdateResult> {
  if (currentState.required) {
    return 'updated';
  }
  if (isChecking) return 'up_to_date';
  isChecking = true;

  try {
    // 1. Check EAS Update (in-place OTA update without re-downloading APK)
    if (!__DEV__ && Updates.isEnabled) {
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        const fetched = await Updates.fetchUpdateAsync();
        if (fetched.isNew) {
          // Immediately reload into the latest version automatically — no button or cancel option
          const reloaded = await applyOtaReload();
          if (!reloaded) {
            emit({ required: true, kind: 'ota' });
          }
          return 'updated';
        }
      }
    }

    // 2. Also check GitHub latest release in case a newer APK/runtime exists
    if (!__DEV__) {
      const newer = await checkRemoteApkVersion();
      if (newer) {
        emit({
          required: true,
          kind: 'apk',
          latestVersion: newer.latestVersion,
          downloadUrl: newer.downloadUrl,
        });
        return 'updated';
      }
    }

    return __DEV__ || !Updates.isEnabled ? 'unavailable' : 'up_to_date';
  } catch {
    return 'error';
  } finally {
    isChecking = false;
  }
}
