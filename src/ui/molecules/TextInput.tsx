import { useState } from 'react';
import { Platform, StyleSheet, TextInput as RNTextInput, View, type TextInputProps as RNTextInputProps } from 'react-native';
import { fontFamily, palette, radius, sizes } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Text } from '../atoms/Text';
import { IconButton } from '../atoms/IconButton';

export type InputState = 'default' | 'valid' | 'error';

export interface TextInputProps extends Omit<RNTextInputProps, 'style'> {
  label?: string;
  helper?: string;
  error?: string;
  /** Tampilkan centang hijau di kanan bila nilai valid. */
  valid?: boolean;
  /** Ikon mata untuk kolom password. */
  secure?: boolean;
  pill?: boolean;
  leftIcon?: 'search';
}

/** Input 52px, latar gray-50 tanpa border; fokus: putih + border teal-700 (Design System §4.8). */
export function TextInput({ label, helper, error, valid, secure, pill, leftIcon, onFocus, onBlur, ...rest }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secure);
  const state: InputState = error ? 'error' : valid ? 'valid' : 'default';

  return (
    <View>
      {label ? (
        <Text variant="bodySm" style={styles.label}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.box,
          pill && { borderRadius: radius.pill },
          focused && styles.focus,
          state === 'error' && styles.error,
        ]}
      >
        {leftIcon ? <Icon name={leftIcon} size={20} color={palette.gray500} /> : null}
        <RNTextInput
          {...rest}
          secureTextEntry={secure ? hidden : rest.secureTextEntry}
          accessibilityLabel={label ?? rest.placeholder}
          placeholderTextColor={palette.gray600}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={styles.input}
        />
        {state === 'valid' ? <Icon name="checkCircle" size={22} color={palette.success} /> : null}
        {state === 'error' ? <Icon name="alertCircle" size={22} color={palette.danger} /> : null}
        {secure ? <IconButton variant="ghost" onPress={() => setHidden((h) => !h)} icon={hidden ? 'eye' : 'eyeOff'} label={hidden ? 'Tampilkan password' : 'Sembunyikan password'} /> : null}
      </View>
      {error ? (
        <Text variant="caption" color={palette.danger} style={styles.msg}>
          {error}
        </Text>
      ) : valid && helper ? (
        <Text variant="caption" color={palette.success} style={styles.msg}>
          {helper}
        </Text>
      ) : helper ? (
        <Text variant="caption" color={palette.gray600} style={styles.msg}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fontFamily.semibold, marginBottom: 8 },
  box: {
    minHeight: sizes.input,
    borderRadius: radius.input,
    backgroundColor: palette.gray50,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  focus: { backgroundColor: palette.white, borderColor: palette.teal700 },
  error: { borderColor: palette.danger, backgroundColor: palette.white },
  // Web: hilangkan outline bawaan browser; fokus sudah ditandai border kotak.
  input: { flex: 1, fontFamily: fontFamily.medium, fontSize: 15, color: palette.gray900, paddingVertical: 12, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  msg: { marginTop: 6 },
});
