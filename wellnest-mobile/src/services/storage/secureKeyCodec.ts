/**
 * Encodes arbitrary logical keys (including colons) into SecureStore-safe
 * `[A-Za-z0-9._-]` identifiers for Android Keystore and iOS Keychain compatibility.
 */
export function encodeSecureStoreKey(logicalKey: string): string {
  const normalized = logicalKey.replace(/[^A-Za-z0-9._-]/g, '_');
  return `wn_${normalized}`;
}
