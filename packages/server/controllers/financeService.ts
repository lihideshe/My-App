const rates: Record<string, number> = {
  USD: 3.75,
  EUR: 4.05,
  GBP: 4.70,
};

const hebrewToCurrency: Record<string, string> = {
  דולר: 'USD',
  דולרים: 'USD',
  יורו: 'EUR',
  פאונד: 'GBP',
};

export function getExchangeRate(currency: string): string {
  const upper = currency.toUpperCase();
  const rate = rates[upper];

  if (!rate) {
    throw new Error('Currency not supported');
  }

  return `שער ${upper} הוא ${rate} ש״ח`;
}

export function convertCurrency(
  amount: number,
  currency: string
): string {
  const code = rates[currency]
    ? currency
    : hebrewToCurrency[currency];

  if (!code || !rates[code]) {
    throw new Error('Currency not supported');
  }

  const result = amount * rates[code];
  return `${amount} ${currency} הם ${result.toFixed(2)} ש״ח`;
}
