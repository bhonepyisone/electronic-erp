/**
 * Currency Formatter Utility
 * Centralized currency formatting with enhanced configuration support
 */

export interface CurrencyConfig {
  code: string;                   // "USD", "MMK", "THB", "EUR"
  symbol: string;                 // "$", "₭", "฿", "€"
  position: "prefix" | "suffix";  // Symbol placement
  decimalPlaces: number;          // 0, 2, 3, etc.
  thousandSeparator: string;      // ",", ".", " "
  decimalSeparator: string;       // ".", ","
}

const CURRENCY_DEFAULTS_BY_CODE: Record<string, Partial<CurrencyConfig>> = {
  USD: { symbol: '$', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  EUR: { symbol: '€', position: 'prefix', decimalPlaces: 2, thousandSeparator: '.', decimalSeparator: ',' },
  GBP: { symbol: '£', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  THB: { symbol: '฿', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  JPY: { symbol: '¥', position: 'prefix', decimalPlaces: 0, thousandSeparator: ',', decimalSeparator: '.' },
  MMK: { symbol: 'Ks', position: 'prefix', decimalPlaces: 0, thousandSeparator: ',', decimalSeparator: '.' },
  SGD: { symbol: 'S$', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  CAD: { symbol: 'CA$', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  AUD: { symbol: 'A$', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  CNY: { symbol: '¥', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  INR: { symbol: '₹', position: 'prefix', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
};

const FALLBACK_CURRENCY_CONFIG: CurrencyConfig = {
  code: 'USD',
  symbol: '$',
  position: 'prefix',
  decimalPlaces: 2,
  thousandSeparator: ',',
  decimalSeparator: '.',
};

/**
 * Format a currency amount based on the provided configuration
 * @param amount - The amount to format
 * @param config - Currency configuration
 * @returns Formatted currency string
 */
export const formatCurrency = (
  amount: number,
  config: CurrencyConfig
): string => {
  // Handle null/undefined/NaN
  if (amount == null || isNaN(amount)) {
    const zeroValue = `0${config.decimalSeparator}${'0'.repeat(config.decimalPlaces)}`;
    return config.position === 'prefix' 
      ? `${config.symbol}${zeroValue}`
      : `${zeroValue}${config.symbol}`;
  }

  // Format number with proper separators
  const absAmount = Math.abs(amount);
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: config.decimalPlaces,
    maximumFractionDigits: config.decimalPlaces,
    useGrouping: true
  }).format(absAmount);

  // Replace separators based on config
  let result = formattedNumber
    .replace(/,/g, config.thousandSeparator)
    .replace(/\./g, config.decimalSeparator);

  // Add symbol based on position
  if (config.position === 'prefix') {
    result = `${config.symbol}${result}`;
  } else {
    result = `${result}${config.symbol}`;
  }

  // Add negative sign if needed
  if (amount < 0) {
    result = `-${result}`;
  }

  return result;
};

/**
 * Get currency configuration from app settings
 * Uses new currency config if available, falls back to legacy settings
 * @param appSettings - Application settings object
 * @returns Currency configuration
 */
export const getCurrencyConfigFromSettings = (appSettings: any): CurrencyConfig => {
  // Use new currency config if available
  if (appSettings.financials?.currency) {
    return {
      ...appSettings.financials.currency,
      // Ensure defaults are provided
      code: appSettings.financials.currency.code || 'USD',
      symbol: appSettings.financials.currency.symbol || '$',
      position: appSettings.financials.currency.position || 'prefix',
      decimalPlaces: appSettings.financials.currency.decimalPlaces || 2,
      thousandSeparator: appSettings.financials.currency.thousandSeparator || ',',
      decimalSeparator: appSettings.financials.currency.decimalSeparator || '.'
    };
  }

  // Legacy fallback
  return {
    code: appSettings.financials.baseCurrency || 'USD',
    symbol: appSettings.financials.currencySymbol || '$',
    position: 'prefix',
    decimalPlaces: 2,
    thousandSeparator: ',',
    decimalSeparator: '.'
  };
};

export const getCurrencyConfigByCode = (
  currencyCode: string,
  overrides: Partial<CurrencyConfig> = {}
): CurrencyConfig => {
  const normalizedCode = currencyCode || FALLBACK_CURRENCY_CONFIG.code;
  const codeDefaults = CURRENCY_DEFAULTS_BY_CODE[normalizedCode] || {};

  return {
    ...FALLBACK_CURRENCY_CONFIG,
    ...codeDefaults,
    ...overrides,
    code: overrides.code || normalizedCode,
    symbol: overrides.symbol || codeDefaults.symbol || FALLBACK_CURRENCY_CONFIG.symbol,
    position: overrides.position || codeDefaults.position || FALLBACK_CURRENCY_CONFIG.position,
    decimalPlaces: overrides.decimalPlaces ?? codeDefaults.decimalPlaces ?? FALLBACK_CURRENCY_CONFIG.decimalPlaces,
    thousandSeparator: overrides.thousandSeparator || codeDefaults.thousandSeparator || FALLBACK_CURRENCY_CONFIG.thousandSeparator,
    decimalSeparator: overrides.decimalSeparator || codeDefaults.decimalSeparator || FALLBACK_CURRENCY_CONFIG.decimalSeparator,
  };
};

export const formatCurrencyFromSettings = (
  amount: number,
  appSettings: any
): string => formatCurrency(amount, getCurrencyConfigFromSettings(appSettings));

/**
 * Format currency with default settings (for backward compatibility)
 * @param amount - The amount to format
 * @param currencySymbol - The currency symbol to use
 * @param decimalPlaces - Number of decimal places (default: 2)
 * @returns Formatted currency string
 */
export const formatCurrencyLegacy = (
  amount: number,
  currencySymbol: string = '$',
  decimalPlaces: number = 2
): string => {
  return `${currencySymbol}${amount.toFixed(decimalPlaces)}`;
};
