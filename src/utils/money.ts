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
