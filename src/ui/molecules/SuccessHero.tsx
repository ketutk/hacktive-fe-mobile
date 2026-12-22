import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export interface SuccessHeroProps {
  /** Kosongkan bila layar menampilkan Banner sebagai pengganti judul (keadaan error). */
  title?: string;
  message?: string;
}

/** Molecule · tanda centang berlapis (halo lime) + judul + pesan, untuk layar hasil berhasil (M-08). */
export function SuccessHero({ title, message }: SuccessHeroProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.haloOuter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.haloInner}>
          <View style={styles.check}>
            <Icon name="check" size={36} color={palette.white} strokeWidth={3} />
          </View>
        </View>
      </View>
      {title ? (
        <Text variant="h2" align="center" style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {message ? (
        <Text variant="bodySm" color={palette.gray600} align="center" style={styles.message}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  haloOuter: { width: 136, height: 136, borderRadius: 68, backgroundColor: palette.lime200, alignItems: 'center', justifyContent: 'center' },
  haloInner: { width: 108, height: 108, borderRadius: 54, backgroundColor: palette.lime300 + '66', alignItems: 'center', justifyContent: 'center' },
  check: { width: 72, height: 72, borderRadius: 36, backgroundColor: palette.success, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: space[6] },
  message: { marginTop: space[2], maxWidth: 280 },
});
