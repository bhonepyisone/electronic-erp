/**
 * Utility functions for currency conversion and formatting
 */

import { formatCurrency as formatCurrencyWithConfig, getCurrencyConfigByCode } from './currencyFormatter';

/**
 * Convert an amount from one currency to another using exchange rates
 * @param amount - The amount to convert
 * @param fromCurrency - The currency code to convert from (e.g., 'USD')
 * @param toCurrency - The currency code to convert to (e.g., 'EUR')
 * @param rates - Object containing exchange rates relative to a base currency
 * @returns The converted amount
 */
export const convertCurrency = (
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): number => {
  // If converting to the same currency, return the original amount
  if (fromCurrency === toCurrency) {
    return amount;
  }

  // Get the rate for the from currency (relative to base currency)
  const fromRate = rates[fromCurrency] || 1;
  
  // Get the rate for the to currency (relative to base currency)
  const toRate = rates[toCurrency] || 1;

  // Convert amount: first to base currency, then to target currency
  // Formula: amount * (toRate / fromRate)
  return amount * (toRate / fromRate);
};

/**
 * Format a currency amount with appropriate symbol and decimal places
 * @param amount - The amount to format
 * @param currencySymbol - The currency symbol to use (e.g., '$', '€', '฿')
 * @param decimalPlaces - Number of decimal places to show (default: 2)
 * @returns Formatted currency string
 */
export const formatCurrency = (
  amount: number,
  currencySymbol: string,
  decimalPlaces: number = 2
): string => {
  return formatCurrencyWithConfig(amount, {
    code: 'CUSTOM',
    symbol: currencySymbol,
    position: 'prefix',
    decimalPlaces,
    thousandSeparator: ',',
    decimalSeparator: '.',
  });
};

/**
 * Get currency symbol by currency code
 * @param currencyCode - The currency code (e.g., 'USD', 'EUR', 'THB')
 * @returns The currency symbol
 */
export const getCurrencySymbol = (currencyCode: string): string => {
  const symbols: Record<string, string> = {
    'USD': '$',
    'EUR': '€',
    'GBP': '£',
    'THB': '฿',
    'JPY': '¥',
    'CAD': 'CA$',
    'AUD': 'AU$',
    'CHF': 'CHF',
    'CNY': '¥',
    'SEK': 'kr',
    'NZD': 'NZ$',
    'MXN': 'MX$',
    'SGD': 'S$',
    'HKD': 'HK$',
    'NOK': 'kr',
    'KRW': '₩',
    'TRY': '₺',
    'RUB': '₽',
    'INR': '₹',
    'BRL': 'R$',
    'ZAR': 'R'
  };

  return symbols[currencyCode] || currencyCode;
};

/**
 * Format a currency amount with appropriate symbol based on currency code
 * @param amount - The amount to format
 * @param currencyCode - The currency code (e.g., 'USD', 'EUR', 'THB')
 * @param decimalPlaces - Number of decimal places to show (default: 2)
 * @returns Formatted currency string
 */
export const formatCurrencyByCode = (
  amount: number,
  currencyCode: string,
  decimalPlaces: number = 2
): string => {
  return formatCurrencyWithConfig(
    amount,
    getCurrencyConfigByCode(currencyCode, { decimalPlaces })
  );
};
