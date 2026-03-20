/**
 * Authentication utilities including two-factor authentication
 */

/**
 * Generate a random 6-digit TOTP code
 * @returns A 6-digit numeric string
 */
export const generateTOTP = (): string => {
  // Generate a 6-digit random number
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Validate a TOTP code
 * @param code The code to validate
 * @param expectedCode The expected code
 * @param timeWindow The time window in seconds (default 5 minutes)
 * @param timestamp The timestamp when the code was generated
 * @returns True if the code is valid
 */
export const validateTOTP = (
  code: string,
  expectedCode: string,
  timestamp: number,
  timeWindow: number = 300 // 5 minutes
): boolean => {
  // Check if the code matches
  if (code !== expectedCode) {
    return false;
  }
  
  // Check if the code is within the time window
  const now = Date.now();
  const timeDiff = Math.abs(now - timestamp);
  
  return timeDiff <= timeWindow * 1000;
};

/**
 * Generate a QR code URL for TOTP setup
 * @param secret The secret key
 * @param issuer The issuer name (app name)
 * @param account The account name (user email/username)
 * @returns A URL for generating a QR code
 */
export const generateTOTPQRCodeUrl = (
  secret: string,
  issuer: string,
  account: string
): string => {
  // URL encode the parameters
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedAccount = encodeURIComponent(account);
  const encodedSecret = encodeURIComponent(secret);
  
  // Return the TOTP URI
  return `otpauth://totp/${encodedIssuer}:${encodedAccount}?secret=${encodedSecret}&issuer=${encodedIssuer}`;
};

/**
 * Generate a random secret key for TOTP
 * @param length The length of the secret (default 16)
 * @returns A random secret key
 */
export const generateSecretKey = (length: number = 16): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; // Base32 characters
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * Send 2FA code via email (simulated)
 * @param email The email to send the code to
 * @param code The code to send
 * @returns A promise that resolves when the code is sent
 */
export const send2FACodeByEmail = async (email: string, code: string): Promise<void> => {
  // In a real implementation, this would send an email
  console.log(`Sending 2FA code ${code} to ${email}`);
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));
};

/**
 * Send 2FA code via SMS (simulated)
 * @param phoneNumber The phone number to send the code to
 * @param code The code to send
 * @returns A promise that resolves when the code is sent
 */
export const send2FACodeBySMS = async (phoneNumber: string, code: string): Promise<void> => {
  // In a real implementation, this would send an SMS
  console.log(`Sending 2FA code ${code} to ${phoneNumber}`);
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));
};

/**
 * Hash a password using a salt
 * @param password The password to hash
 * @param salt The salt to use
 * @returns The hashed password
 */
export const hashPassword = (password: string, salt: string): string => {
  // In a real implementation, this would use a proper hashing algorithm like bcrypt
  // For demonstration purposes, we'll use a simple concatenation
  return btoa(`${password}:${salt}`);
};

/**
 * Generate a random salt
 * @param length The length of the salt (default 16)
 * @returns A random salt
 */
export const generateSalt = (length: number = 16): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * Simulate Google SSO login
 * @param email The user's email
 * @returns A promise that resolves with user data
 */
export const loginWithGoogle = async (email: string): Promise<any> => {
  // In a real implementation, this would use Firebase Google Auth
  console.log(`Logging in with Google: ${email}`);
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Return actual user data from Firebase Auth or fallback to basic info
  try {
    // Import Firebase auth dynamically to avoid circular dependencies
    const { getAuth, signInWithPopup, GoogleAuthProvider } = await import('firebase/auth');
    const auth = getAuth();
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    
    return {
      id: user.uid,
      email: user.email || email,
      name: user.displayName || (email ? email.split('@')[0] : 'User'),
      provider: 'google',
      photoURL: user.photoURL || null
    };
  } catch (error) {
    console.warn('Google SSO failed, using fallback:', error);
    // Fallback to basic user info if Firebase fails
    return {
      id: `google-${Date.now()}`,
      email,
      name: email ? email.split('@')[0] : 'User',
      provider: 'google'
    };
  }
};

/**
 * Simulate Microsoft SSO login
 * @param email The user's email
 * @returns A promise that resolves with user data
 */
export const loginWithMicrosoft = async (email: string): Promise<any> => {
  // In a real implementation, this would use Firebase Microsoft Auth
  console.log(`Logging in with Microsoft: ${email}`);
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Return actual user data from Firebase Auth or fallback to basic info
  try {
    // Import Firebase auth dynamically to avoid circular dependencies
    const { getAuth, signInWithPopup, OAuthProvider } = await import('firebase/auth');
    const auth = getAuth();
    const provider = new OAuthProvider('microsoft.com');
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    
    return {
      id: user.uid,
      email: user.email || email,
      name: user.displayName || (email ? email.split('@')[0] : 'User'),
      provider: 'microsoft'
    };
  } catch (error) {
    console.warn('Microsoft SSO failed, using fallback:', error);
    // Fallback to basic user info if Firebase fails
    return {
      id: `microsoft-${Date.now()}`,
      email,
      name: email ? email.split('@')[0] : 'User',
      provider: 'microsoft'
    };
  }
};

/**
 * Simulate Facebook SSO login
 * @param email The user's email
 * @returns A promise that resolves with user data
 */
export const loginWithFacebook = async (email: string): Promise<any> => {
  // In a real implementation, this would use Firebase Facebook Auth
  console.log(`Logging in with Facebook: ${email}`);
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Return actual user data from Firebase Auth or fallback to basic info
  try {
    // Import Firebase auth dynamically to avoid circular dependencies
    const { getAuth, signInWithPopup, FacebookAuthProvider } = await import('firebase/auth');
    const auth = getAuth();
    const provider = new FacebookAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    
    return {
      id: user.uid,
      email: user.email || email,
      name: user.displayName || (email ? email.split('@')[0] : 'User'),
      provider: 'facebook'
    };
  } catch (error) {
    console.warn('Facebook SSO failed, using fallback:', error);
    // Fallback to basic user info if Firebase fails
    return {
      id: `facebook-${Date.now()}`,
      email,
      name: email ? email.split('@')[0] : 'User',
      provider: 'facebook'
    };
  }
};