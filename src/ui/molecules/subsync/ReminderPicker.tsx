import { View } from 'react-native';
import { palette } from '../../../theme';
import { REMINDER_OPTIONS, reminderHelp, type ReminderChoice } from '../../../utils/reminder';
import { SegmentedTabs } from '../SegmentedTabs';
import { Text } from '../../atoms/Text';

/** Pemilih pengingat H-7…Nonaktif (segmented kecil 36px) + teks bantuan dinamis. */
export function ReminderPicker({ value, onChange, showHelp = true }: { value: ReminderChoice; onChange: (v: ReminderChoice) => void; showHelp?: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <SegmentedTabs size="sm" options={REMINDER_OPTIONS} value={value} onChange={onChange} />
      {showHelp ? (
        <Text variant="caption" color={palette.gray600}>
          {reminderHelp(value)}
        </Text>
      ) : null}
    </View>
  );
}
