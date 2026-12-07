/**
 * AOEWS Crypto Utilities
 * SHA-256 + salt password hashing via Web Crypto API (SubtleCrypto)
 * No external dependencies, no circular imports
 */

/**
 * Generate cryptographically secure random salt
 * @returns {string} Base64 encoded salt (16 bytes)
 */
export function generateSalt() {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode(...array));
}

/**
 * Hash password with SHA-256 + salt using SubtleCrypto
 * @param {string} password - Plain text password
 * @param {string} salt - Base64 encoded salt
 * @returns {Promise<string>} Base64 encoded hash
 */
export async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const saltBytes = Uint8Array.from(atob(salt), c => c.charCodeAt(0));
  const passwordBytes = encoder.encode(password);
  const combined = new Uint8Array(saltBytes.length + passwordBytes.length);
  combined.set(saltBytes);
  combined.set(passwordBytes, saltBytes.length);

  const hashBuffer = await crypto.subtle.digest('SHA-256', combined);
  const hashArray = new Uint8Array(hashBuffer);
  return btoa(String.fromCharCode(...hashArray));
}

/**
 * Verify password against stored hash and salt
 * @param {string} password - Plain text password to verify
 * @param {string} hash - Stored base64 encoded hash
 * @param {string} salt - Stored base64 encoded salt
 * @returns {Promise<boolean>} True if password matches
 */
export async function verifyPassword(password, hash, salt) {
  const computedHash = await hashPassword(password, salt);
  return computedHash === hash;
}
