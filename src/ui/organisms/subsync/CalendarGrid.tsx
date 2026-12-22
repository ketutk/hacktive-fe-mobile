import { Pressable, StyleSheet, View } from 'react-native';
import { categoryColors, type CategoryKey, fontFamily, palette, radius, shadow } from '../../../theme';
import { DAYS_ID_SHORT } from '../../../utils/date';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

export interface CalendarDot {
  category: string;
  /** Lunas: dot berisi centang. */
  paid?: boolean;
  /** Dijeda: dot abu. */
  paused?: boolean;
}

const WEEKDAYS = [...DAYS_ID_SHORT.slice(1), DAYS_ID_SHORT[0]]; // Sen … Min
const MAX_DOTS = 3;

/** Grid kalender bulanan Senin–Minggu (Design System §4.11, M-04). `cells` dari `monthGrid()`. */
export function CalendarGrid({
  cells,
  year,
  month,
  today,
  selected,
  dotsByDay,
  onSelect,
}: {
  cells: Array<number | null>;
  year: number;
  month: number;
  /** `YYYY-MM-DD` hari ini. */
  today: string;
  /** Hari terpilih (1–31) pada bulan yang ditampilkan. */
  selected: number | null;
  dotsByDay: Record<number, CalendarDot[]>;
  onSelect: (day: number) => void;
}) {
  const rows: Array<Array<number | null>> = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const todayDay = today.startsWith(`${year}-${String(month).padStart(2, '0')}`) ? Number(today.slice(8, 10)) : null;

  return (
    <View style={styles.card} accessibilityRole="grid">
      <View style={styles.row}>
        {WEEKDAYS.map((d) => (
          <View key={d} style={styles.cell}>
            <Text variant="caption" color={palette.gray600}>
              {d}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((day, c) => {
            if (day === null) return <View key={c} style={styles.cell} />;
            const dots = dotsByDay[day] ?? [];
            const isToday = day === todayDay;
            const isSelected = day === selected;
            const shown = dots.slice(0, MAX_DOTS);
            return (
              <Pressable
                key={c}
                style={styles.cell}
                accessibilityRole="button"
                accessibilityLabel={`${day}${dots.length ? `, ${dots.length} tagihan` : ''}${isToday ? ', hari ini' : ''}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelect(day)}
              >
                <View style={[styles.day, isSelected && { backgroundColor: palette.lime200 }, isToday && { backgroundColor: palette.brandInk }]}>
                  <Text variant="body" color={isToday ? palette.white : palette.gray900} style={{ fontFamily: isToday || isSelected ? fontFamily.bold : fontFamily.medium }}>
                    {day}
                  </Text>
                </View>
                <View style={styles.dots}>
                  {shown.map((d, i) => (
                    <View key={i} style={[styles.dot, { backgroundColor: d.paused ? palette.gray300 : categoryColors[(d.category in categoryColors ? d.category : 'SAAS') as CategoryKey] }, d.paid && styles.dotPaid]}>
                      {d.paid ? <Icon name="check" size={7} color={palette.white} strokeWidth={4} /> : null}
                    </View>
                  ))}
                  {dots.length > MAX_DOTS ? (
                    <Text variant="caption" color={palette.gray600} style={{ fontSize: 9, lineHeight: 10 }}>
                      +{dots.length - MAX_DOTS}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: radius.card, paddingVertical: 12, paddingHorizontal: 8, ...shadow.card },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', minHeight: 52, paddingVertical: 2 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 10, marginTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  dotPaid: { width: 10, height: 10, borderRadius: 5, backgroundColor: palette.success },
});
