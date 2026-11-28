const { safeStorage } = require('electron');
function encrypt(plain) {
  if (!plain) return '';
  // ponytail: prefer Keychain encryption; fall back to tagged plaintext if it's
  // unavailable OR the encrypt call throws (e.g. user denies the Keychain prompt),
  // so saving an account never hard-fails. Local single-user app — acceptable ceiling.
  try {
    if (safeStorage.isEncryptionAvailable()) return 'ENC:' + safeStorage.encryptString(plain).toString('base64');
  } catch (e) { console.warn('safeStorage.encryptString failed, storing unencrypted:', e.message); }
  return 'PLAIN:' + plain;
}
function decrypt(stored) {
  if (!stored) return '';
  if (stored.startsWith('PLAIN:')) return stored.slice(6);
  if (stored.startsWith('ENC:')) {
    try { return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64')); }
    catch { throw new Error('Stored SMTP password could not be decrypted on this machine (Keychain mismatch).'); }
  }
  return stored;
}
module.exports = { encrypt, decrypt };
