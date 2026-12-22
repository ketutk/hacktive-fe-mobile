import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SCREEN_PADDING } from '../../../theme';
import type { IconName } from '../../atoms/Icon';
import { Tile } from '../Tile';

export interface QuickAction {
  icon: IconName;
  label: string;
  color: string;
}

export interface QuickActionRowProps {
  actions: readonly QuickAction[];
  onPress: (action: QuickAction) => void;
  style?: StyleProp<ViewStyle>;
}

/** Molecule · baris ikon cepat (Tile 60) di layar Login (M-01), dibagi rata selebar layar. */
export function QuickActionRow({ actions, onPress, style }: QuickActionRowProps) {
  return (
    <View style={[styles.row, style]}>
      {actions.map((a) => (
        <Tile key={a.label} icon={a.icon} label={a.label} color={a.color} size={60} onPress={() => onPress(a)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: SCREEN_PADDING + 4 },
});
