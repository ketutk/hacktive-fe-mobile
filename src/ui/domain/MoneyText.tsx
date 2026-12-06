import { formatRp } from '../../utils/money';
import { Text, type TextProps } from '../Text';

/** Nominal rupiah bertabular: `Rp1.623.990`. Uang tetap string/Decimal, tidak pernah float (BR dari BE). */
export function MoneyText({ amount, sign, ...rest }: Omit<TextProps, 'children'> & { amount: string | number; sign?: boolean }) {
  return (
    <Text {...rest} style={[{ fontVariant: ['tabular-nums'] }, rest.style]}>
      {formatRp(amount, { sign })}
    </Text>
  );
}
