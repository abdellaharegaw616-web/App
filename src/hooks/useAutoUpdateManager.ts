import { useCallback, useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  checkAndApplyOtaUpdate,
  getMandatoryUpdateState,
  MandatoryUpdateState,
  subscribeMandatoryUpdate,
} from '../services/appUpdateService';
import { useDerse } from '../context/DerseContext';

const CATALOG_SYNC_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
let lastCatalogSyncAt = 0;

export function useAutoUpdateManager(): MandatoryUpdateState {
  const { userData, refreshCatalog } = useDerse();
  const [updateState, setUpdateState] = useState<MandatoryUpdateState>(getMandatoryUpdateState);

  useEffect(() => {
    return subscribeMandatoryUpdate(setUpdateState);
  }, []);

  const runUpdateCheck = useCallback(async () => {
    if (userData.offlineMode) return;

    // 1. Check EAS OTA update & GitHub latest release immediately (mandatory, no cancel)
    checkAndApplyOtaUpdate().catch(() => {});

    // 2. Background catalog sync (new lessons, audio links, PDFs)
    const now = Date.now();
    if (now - lastCatalogSyncAt >= CATALOG_SYNC_COOLDOWN_MS) {
      lastCatalogSyncAt = now;
      refreshCatalog().catch(() => {});
    }
  }, [userData.offlineMode, refreshCatalog]);

  useEffect(() => {
    // Check immediately on mount (no 3.5s delay so old versions are caught right away)
    const bootTimer = setTimeout(() => {
      runUpdateCheck().catch(() => {});
    }, 300);

    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        runUpdateCheck().catch(() => {});
      }
    });

    return () => {
      clearTimeout(bootTimer);
      sub.remove();
    };
  }, [runUpdateCheck]);

  return updateState;
}
