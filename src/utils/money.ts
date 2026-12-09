import Decimal from 'decimal.js';

export function formatIdr(amount: string | Decimal, showDecimals = false): string {
  const dec = amount instanceof Decimal ? amount : new Decimal(amount || '0');
  const num = dec.toNumber();
  try {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    }).format(num);
  } catch {
    const fixed = dec.toFixed(showDecimals ? 2 : 0);
    const [intPart, decPart] = fixed.split('.');
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return showDecimals && decPart ? `Rp ${grouped},${decPart}` : `Rp ${grouped}`;
  }
}

export function isBalanceSufficient(balance: string, requiredTotal: string): boolean {
  return new Decimal(balance || '0').gte(new Decimal(requiredTotal || '0'));
}

export function addMoney(a: string, b: string): string {
  return new Decimal(a || '0').plus(new Decimal(b || '0')).toFixed(2);
}

export function sumMoney(amounts: string[]): string {
  return amounts
    .reduce((acc, val) => acc.plus(new Decimal(val || '0')), new Decimal(0))
    .toFixed(2);
}

/**
 * Format rupiah sesuai Design System §2.3: `Rp` menempel, titik ribuan, tanpa desimal.
 * Contoh: "1623990.00" -> "Rp1.623.990". Tidak memakai Intl agar hasilnya sama di semua runtime.
 */
export function formatRp(amount: string | Decimal | number, opts?: { sign?: boolean }): string {
  const dec = amount instanceof Decimal ? amount : new Decimal(amount || 0);
  const rounded = dec.abs().toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0);
  const grouped = rounded.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = dec.isNegative() ? '-' : opts?.sign && dec.gt(0) ? '+' : '';
  return `${sign}Rp${grouped}`;
}

/** Persen dari BE (angka tanpa simbol, mis. "20.97") → "21,0%". 1 desimal, koma desimal Indonesia. */
export function formatPercent(value: string | number): string {
  const d = new Decimal(value || 0).toDecimalPlaces(1, Decimal.ROUND_HALF_UP);
  return `${d.toFixed(1).replace('.', ',')}%`;
}

/** Persen kenaikan sebagai angka 2 desimal (format kontrak BE-06), mis. "186000"->"225000" = "20.97". */
export function percentIncrease(from: string, to: string): string {
  const base = new Decimal(from || 0);
  if (base.lte(0)) return '0.00';
  return new Decimal(to || 0).minus(base).div(base).times(100).toFixed(2);
}

/** Persentase kenaikan dari `from` ke `to`, 1 desimal, koma desimal Indonesia. "59000.00"->"71000.00" = "20,3%". */
export function formatPercentChange(from: string, to: string): string {
  const base = new Decimal(from || 0);
  if (base.isZero()) return '0%';
  const pct = new Decimal(to || 0).minus(base).div(base).times(100).toDecimalPlaces(1);
  return `${pct.toFixed(1).replace('.', ',')}%`;
}
