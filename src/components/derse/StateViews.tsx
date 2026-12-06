import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { DurusPalette, FONT_FAMILY } from '../../theme/durusTheme';

export function LoadingView({ message, palette }: { message: string; palette: DurusPalette }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={palette.primary} />
      <Text style={[styles.message, { color: palette.textMuted }]}>{message}</Text>
    </View>
  );
}

export function EmptyView({
  icon = 'book-outline',
  title,
  body,
  palette,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  palette: DurusPalette;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <View style={[styles.center, styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Ionicons name={icon} size={44} color={palette.primary} />
      <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.body, { color: palette.textMuted }]}>{body}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={[styles.btn, { backgroundColor: palette.primary }]}
          accessibilityRole="button"
        >
          <Text style={styles.btnText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
      {secondaryLabel && onSecondaryAction ? (
        <Pressable
          onPress={onSecondaryAction}
          style={[styles.btnSecondary, { borderColor: palette.primary }]}
          accessibilityRole="button"
        >
          <Text style={[styles.btnSecondaryText, { color: palette.primary }]}>{secondaryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ErrorView({
  message,
  retryLabel,
  onRetry,
  palette,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
  palette: DurusPalette;
}) {
  return (
    <EmptyView
      icon="alert-circle-outline"
      title={message}
      body=""
      palette={palette}
      actionLabel={retryLabel}
      onAction={onRetry}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 12,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  message: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 16,
  },
  btn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    minWidth: 200,
    alignItems: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
  },
  btnSecondary: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    minWidth: 200,
    alignItems: 'center',
  },
  btnSecondaryText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
  },
});
