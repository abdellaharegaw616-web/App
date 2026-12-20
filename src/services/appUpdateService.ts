import * as Updates from 'expo-updates';
import { Alert } from 'react-native';

export type OtaUpdateResult = 'updated' | 'up_to_date' | 'unavailable' | 'error';

let isChecking = false;
let isUpdateDownloaded = false;

function showMandatoryUpdateAlert(options?: {
  title?: string;
  body?: string;
  applyNowLabel?: string;
}): void {
  Alert.alert(
    options?.title || 'Update Ready',
    options?.body ||
      'A new update has been downloaded automatically. Please tap "Update Now" to apply it and continue.',
    [
      {
        text: options?.applyNowLabel || 'Update Now',
        onPress: () => {
          Updates.reloadAsync().catch(() => {
            showMandatoryUpdateAlert(options);
          });
        },
      },
    ],
    { cancelable: false }
  );
}

export async function checkAndApplyOtaUpdate(options?: {
  silent?: boolean;
  title?: string;
  body?: string;
  applyNowLabel?: string;
}): Promise<OtaUpdateResult> {
  if (__DEV__ || !Updates.isEnabled) {
    return 'unavailable';
  }
  if (isUpdateDownloaded) {
    showMandatoryUpdateAlert(options);
    return 'updated';
  }
  if (isChecking) return 'up_to_date';
  isChecking = true;

  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return 'up_to_date';
    }

    const fetched = await Updates.fetchUpdateAsync();
    if (!fetched.isNew) {
      return 'up_to_date';
    }

    isUpdateDownloaded = true;
    showMandatoryUpdateAlert(options);

    return 'updated';
  } catch {
    return 'error';
  } finally {
    isChecking = false;
  }
}
