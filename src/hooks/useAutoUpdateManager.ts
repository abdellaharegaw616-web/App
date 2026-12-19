import { useCallback, useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { checkAndApplyOtaUpdate } from '../services/appUpdateService';
import { useDerse } from '../context/DerseContext';

const CATALOG_SYNC_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
let lastCatalogSyncAt = 0;

export function useAutoUpdateManager(): void {
  const { userData, refreshCatalog, t } = useDerse();

  const runSilentUpdateCheck = useCallback(async () => {
    if (userData.offlineMode) return;

    // 1. Over-the-air JS/UI update (in-place inside installed APK, no re-download)
    checkAndApplyOtaUpdate({
      title: t('updateReadyTitle'),
      body: t('updateReadyBody'),
      applyNowLabel: t('retry') === 'Retry' ? 'Update Now' : t('ok'),
      laterLabel: t('cancel'),
    }).catch(() => {});

    // 2. Background catalog sync (new lessons, audio links, PDFs)
    const now = Date.now();
    if (now - lastCatalogSyncAt >= CATALOG_SYNC_COOLDOWN_MS) {
      lastCatalogSyncAt = now;
      refreshCatalog().catch(() => {});
    }
  }, [userData.offlineMode, refreshCatalog, t]);

  useEffect(() => {
    // Initial check shortly after launch so startup renders instantly
    const bootTimer = setTimeout(() => {
      runSilentUpdateCheck().catch(() => {});
    }, 3500);

    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        runSilentUpdateCheck().catch(() => {});
      }
    });

    return () => {
      clearTimeout(bootTimer);
      sub.remove();
    };
  }, [runSilentUpdateCheck]);
}
