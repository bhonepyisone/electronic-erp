/**
 * Password validation utilities
 */

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSpecialChars: boolean;
  specialChars: string;
}

export interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
}

// Default password policy
export const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
  specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?'
};

/**
 * Validate a password against the given policy
 * @param password The password to validate
 * @param policy The password policy to validate against
 * @returns Validation result with isValid flag and error messages
 */
export const validatePassword = (
  password: string,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY
): PasswordValidationResult => {
  const errors: string[] = [];
  
  // Check minimum length
  if (password.length < policy.minLength) {
    errors.push(`Password must be at least ${policy.minLength} characters long`);
  }
  
  // Check for uppercase letters
  if (policy.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  // Check for lowercase letters
  if (policy.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  // Check for numbers
  if (policy.requireNumbers && !/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  // Check for special characters
  if (policy.requireSpecialChars && !new RegExp(`[${policy.specialChars.replace(/[.*+?^${}()|[\\\]\\]/g, '\\$&')}]`).test(password)) {
    errors.push(`Password must contain at least one special character (${policy.specialChars})`);
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Check if a password has been compromised (simplified implementation)
 * In a real application, this would check against a database of known compromised passwords
 * @param password The password to check
 * @returns True if password is considered compromised
 */
export const isPasswordCompromised = (password: string): boolean => {
  // Simplified implementation - in a real app, this would check against a database
  const commonPasswords = [
    'password', '123456', 'qwerty', 'admin', 'welcome',
    'password123', 'abc123', 'letmein', 'monkey', 'dragon'
  ];
  
  return commonPasswords.some(common => 
    password.toLowerCase().includes(common) || 
    common.includes(password.toLowerCase())
  );
};

/**
 * Generate a strong random password
 * @param length The length of the password to generate
 * @param policy The password policy to follow
 * @returns A randomly generated strong password
 */
export const generateStrongPassword = (
  length: number = 12,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY
): string => {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  
  let charset = '';
  let password = '';
  
  // Ensure at least one character from each required category
  if (policy.requireUppercase) {
    charset += uppercase;
    password += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
  }
  
  if (policy.requireLowercase) {
    charset += lowercase;
    password += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
  }
  
  if (policy.requireNumbers) {
    charset += numbers;
    password += numbers.charAt(Math.floor(Math.random() * numbers.length));
  }
  
  if (policy.requireSpecialChars) {
    charset += policy.specialChars;
    password += policy.specialChars.charAt(Math.floor(Math.random() * policy.specialChars.length));
  }
  
  // Fill the rest of the password
  for (let i = password.length; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  
  // Shuffle the password to avoid predictable patterns
  return password.split('').sort(() => Math.random() - 0.5).join('');
};

/**
 * Calculate password strength score (0-100)
 * @param password The password to evaluate
 * @param policy The password policy to evaluate against
 * @returns Strength score and descriptive level
 */
export const calculatePasswordStrength = (
  password: string,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY
): { score: number; level: 'weak' | 'fair' | 'good' | 'strong' } => {
  let score = 0;
  
  // Length contributes up to 30 points
  score += Math.min(30, (password.length / policy.minLength) * 30);
  
  // Character variety contributes up to 70 points
  if (/[A-Z]/.test(password)) score += 15;
  if (/[a-z]/.test(password)) score += 15;
  if (/\d/.test(password)) score += 15;
  if (new RegExp(`[${policy.specialChars.replace(/[.*+?^${}()|[\\\]\\]/g, '\\$&')}]`).test(password)) score += 25;
  
  // Bonus for extra length
  if (password.length > policy.minLength + 4) score += 10;
  
  // Cap at 100
  score = Math.min(100, Math.floor(score));
  
  let level: 'weak' | 'fair' | 'good' | 'strong' = 'weak';
  if (score >= 80) level = 'strong';
  else if (score >= 60) level = 'good';
  else if (score >= 40) level = 'fair';
  
  return { score, level };
};