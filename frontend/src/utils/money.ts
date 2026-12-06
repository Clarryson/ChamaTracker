/**
 * Formats a backend decimal string (e.g. "5000.00") into readable currency text
 * without floating-point arithmetic.
 */
export function formatMoney(
  amount: string | null | undefined,
  currency = 'KES',
): string {
  if (amount === null || amount === undefined || amount === '') {
    return `${currency} 0.00`;
  }

  const trimmed = String(amount).trim();
  const isNegative = trimmed.startsWith('-');
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;

  const [wholeRaw = '0', fracRaw = ''] = unsigned.split('.');
  const cleanWhole = wholeRaw.replace(/\D/g, '') || '0';
  const withCommas = cleanWhole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const cleanFrac = (fracRaw.replace(/\D/g, '') + '00').slice(0, 2);

  return `${isNegative ? '-' : ''}${currency} ${withCommas}.${cleanFrac}`;
}

/**
 * Normalizes a user-entered monetary string into a strict two-decimal string
 * for API submission (e.g. "2000" -> "2000.00").
 */
export function toDecimalString(input: string): string {
  const cleaned = input.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return cleaned;
  }
  const [whole, frac = ''] = cleaned.split('.');
  return `${BigInt(whole).toString()}.${(frac + '00').slice(0, 2)}`;
}

export function isValidPositiveMoney(input: string): boolean {
  const cleaned = input.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return false;
  }
  const [whole, frac = '00'] = cleaned.split('.');
  const cents = BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
  return cents > 0n;
}
