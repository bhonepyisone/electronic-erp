import { BankStatementEntry, SaleTransaction, Expense } from '../types';

/**
 * Auto-match bank statement entries with system transactions
 * @param statementEntries Bank statement entries to match
 * @param sales System sales transactions
 * @param expenses System expense transactions
 * @returns Matched entries with confidence scores
 */
export const autoMatchBankEntries = (
  statementEntries: BankStatementEntry[],
  sales: SaleTransaction[],
  expenses: Expense[]
) => {
  // Get all system transactions
  const allTransactions = [
    ...sales.map(sale => ({
      id: sale.id,
      date: new Date(sale.date),
      amount: Math.abs(sale.totalAmount),
      description: `Sale ${sale.id}`,
      type: 'sale' as const,
      reference: sale.id
    })),
    ...expenses.map(expense => ({
      id: expense.id,
      date: new Date(expense.date),
      amount: Math.abs(expense.amount),
      description: expense.title,
      type: 'expense' as const,
      reference: expense.id
    }))
  ];

  // Match entries with transactions
  const matchedEntries = statementEntries.map(entry => {
    let bestMatch: { transaction: any; confidence: number } | null = null;
    
    // Find the best matching transaction
    for (const transaction of allTransactions) {
      // Calculate confidence score based on multiple factors
      let confidence = 0;
      
      // Amount matching (highest weight)
      const amountDifference = Math.abs(entry.amount - transaction.amount);
      const amountMatchScore = amountDifference <= 1.00 ? 40 : 
                              amountDifference <= 5.00 ? 20 : 
                              amountDifference <= 10.00 ? 10 : 0;
      confidence += amountMatchScore;
      
      // Date proximity (medium weight)
      const dateDifference = Math.abs(entry.date.getTime() - transaction.date.getTime());
      const dateMatchScore = dateDifference <= (1 * 24 * 60 * 60 * 1000) ? 30 : // Same day
                            dateDifference <= (3 * 24 * 60 * 60 * 1000) ? 20 : // Within 3 days
                            dateDifference <= (7 * 24 * 60 * 60 * 1000) ? 10 : 0; // Within a week
      confidence += dateMatchScore;
      
      // Description matching (lower weight)
      const descriptionMatch = entry.description.toLowerCase().includes(transaction.description.toLowerCase()) ||
                              transaction.description.toLowerCase().includes(entry.description.toLowerCase());
      const descriptionScore = descriptionMatch ? 10 : 0;
      confidence += descriptionScore;
      
      // Update best match if this is better
      if (!bestMatch || confidence > bestMatch.confidence) {
        bestMatch = { transaction, confidence };
      }
    }
    
    // Only auto-match if confidence is above threshold
    if (bestMatch && bestMatch.confidence >= 50) {
      return {
        ...entry,
        matchedTransactionId: bestMatch.transaction.id,
        isAutoMatched: true,
        matchConfidence: bestMatch.confidence
      };
    }
    
    return entry;
  });
  
  return matchedEntries;
};

/**
 * Calculate reconciliation statistics
 * @param statementEntries Bank statement entries
 * @returns Statistics about the reconciliation
 */
export const calculateReconciliationStats = (statementEntries: BankStatementEntry[]) => {
  const totalEntries = statementEntries.length;
  const autoMatchedEntries = statementEntries.filter(e => e.isAutoMatched).length;
  const manualEntries = totalEntries - autoMatchedEntries;
  
  const autoMatchRate = totalEntries > 0 ? (autoMatchedEntries / totalEntries) * 100 : 0;
  
  return {
    totalEntries,
    autoMatchedEntries,
    manualEntries,
    autoMatchRate: autoMatchRate.toFixed(1)
  };
};