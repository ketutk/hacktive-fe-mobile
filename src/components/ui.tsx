import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { ApiError } from '../api/errors';
import { COLORS } from '../theme/colors';

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export type BadgeTone = 'teal' | 'success' | 'warning' | 'danger' | 'neutral';

const BADGE_COLORS: Record<BadgeTone, { bg: string; fg: string }> = {
  teal: { bg: COLORS.primarySoft, fg: COLORS.primary },
  success: { bg: COLORS.successSoft, fg: COLORS.success },
  warning: { bg: COLORS.warningSoft, fg: COLORS.warning },
  danger: { bg: COLORS.dangerSoft, fg: COLORS.danger },
  neutral: { bg: '#E9EEF0', fg: COLORS.textMuted },
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const palette = BADGE_COLORS[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'accent' | 'outline' | 'danger';
  style?: ViewStyle;
}) {
  const isOutline = variant === 'outline';
  const bgColor =
    variant === 'accent'
      ? COLORS.accent
      : variant === 'danger'
        ? COLORS.danger
        : isOutline
          ? 'transparent'
          : COLORS.primary;

  const textColor = isOutline ? COLORS.primary : '#FFFFFF';
  const borderStyle = isOutline ? { borderWidth: 1, borderColor: COLORS.primary } : undefined;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: bgColor },
        borderStyle,
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function FormInput({
  label,
  error,
  hint,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor="#8FA1A7"
        {...props}
        style={[styles.input, error ? styles.inputError : undefined, props.style]}
      />
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function ErrorBanner({ error }: { error: unknown }) {
  if (!error) return null;

  let code = 'ERROR';
  let message = 'Something went wrong';
  let requestId: string | undefined;

  if (error instanceof ApiError) {
    code = error.code;
    message = error.message;
    requestId = error.requestId;
  } else if (error instanceof Error) {
    message = error.message;
  } else {
    message = String(error);
  }

  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorBannerTitle}>
        {code}: {message}
      </Text>
      {requestId ? (
        <Text style={styles.errorBannerMeta}>Request ID: {requestId}</Text>
      ) : null}
    </View>
  );
}

export function InfoBanner({
  title,
  body,
  tone = 'warning',
}: {
  title: string;
  body: string;
  tone?: 'warning' | 'teal' | 'success';
}) {
  const palette =
    tone === 'success'
      ? { bg: COLORS.successSoft, border: '#B5E3CB', fg: COLORS.success }
      : tone === 'teal'
        ? { bg: COLORS.primarySoft, border: '#B9E0E4', fg: COLORS.primaryDark }
        : { bg: COLORS.warningSoft, border: '#F2D2A9', fg: COLORS.warning };

  return (
    <View style={[styles.infoBanner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.infoBannerTitle, { color: palette.fg }]}>{title}</Text>
      <Text style={styles.infoBannerBody}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  button: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  fieldWrap: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: '500',
  },
  hintText: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  errorBanner: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: '#F5C2C2',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorBannerTitle: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBannerMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  infoBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  infoBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  infoBannerBody: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.text,
  },
});
