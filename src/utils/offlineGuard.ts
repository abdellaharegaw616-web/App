import { Alert } from 'react-native';

export function isRemoteHttpUrl(uri: string | null | undefined): boolean {
  return Boolean(uri && /^https?:\/\//i.test(uri));
}

export function isNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /network|internet|offline|unable to resolve|unknownhost|no address|host|dns|failed to connect|connectexception|unabletodownload|failed to cache|failed to download|unreachable|timeout|econn|enotfound|socket|ssl|fetch failed/i.test(
    msg
  );
}

export function showDownloadFirstAlert(params: {
  kind: 'audio' | 'pdf';
  title: string;
  body: string;
  okLabel: string;
  switchOnlineLabel: string;
  downloadsLabel: string;
  offlineModeActive: boolean;
  onSwitchOnline?: () => void;
  onOpenDownloads?: () => void;
}): void {
  const buttons: {
    text: string;
    style?: 'default' | 'cancel' | 'destructive';
    onPress?: () => void;
  }[] = [];

  if (params.offlineModeActive && params.onSwitchOnline) {
    buttons.push({
      text: params.switchOnlineLabel,
      onPress: params.onSwitchOnline,
    });
  }

  if (params.onOpenDownloads) {
    buttons.push({
      text: params.downloadsLabel,
      onPress: params.onOpenDownloads,
    });
  }

  buttons.push({
    text: params.okLabel,
    style: 'cancel',
  });

  Alert.alert(params.title, params.body, buttons);
}
