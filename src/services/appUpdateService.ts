import * as Updates from 'expo-updates';
import { Alert } from 'react-native';

export type OtaUpdateResult = 'updated' | 'up_to_date' | 'unavailable' | 'error';

let isChecking = false;

export async function checkAndApplyOtaUpdate(options?: {
  silent?: boolean;
  title?: string;
  body?: string;
  applyNowLabel?: string;
  laterLabel?: string;
}): Promise<OtaUpdateResult> {
  if (__DEV__ || !Updates.isEnabled) {
    return 'unavailable';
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

    if (options?.silent === false) {
      Alert.alert(
        options.title || 'Update Ready',
        options.body || 'A new update was downloaded automatically. Restart to apply now?',
        [
          { text: options.laterLabel || 'Later', style: 'cancel' },
          {
            text: options.applyNowLabel || 'Update Now',
            onPress: () => {
              Updates.reloadAsync().catch(() => {});
            },
          },
        ]
      );
    } else if (options?.title && options?.body) {
      Alert.alert(options.title, options.body, [
        { text: options.laterLabel || 'Later', style: 'cancel' },
        {
          text: options.applyNowLabel || 'Update Now',
          onPress: () => {
            Updates.reloadAsync().catch(() => {});
          },
        },
      ]);
    }

    return 'updated';
  } catch {
    return 'error';
  } finally {
    isChecking = false;
  }
}
