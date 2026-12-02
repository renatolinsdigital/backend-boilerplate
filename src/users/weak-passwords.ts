/**
 * A deliberately small blocklist for passwords that pass the length rule but are still
 * trivial. NIST SP 800-63B-4 asks for a list of known-bad passwords; a full breached-password
 * check (for example the Have I Been Pwned range API) is an outside call and is not wired in
 * (see docs/decisions/0006).
 */
const KNOWN_WEAK = new Set([
  'passwordpassword',
  'password1234567',
  'password12345678',
  'passwordpassword1',
  '123456789012345',
  '1234567890123456',
  '12345678901234567890',
  'qwertyuiopasdfgh',
  'qwertyuiop123456',
  'qwertyuiopasdfghjkl',
  'abcdefghijklmnop',
  'iloveyouiloveyou',
  'letmeinletmein123',
  'administratoradmin',
  'welcome123456789',
  'changemechangeme',
  'correcthorsebatterystaple',
]);

/** True for a password that is on the list, one repeated character, or a short block repeated. */
export function isWeakPassword(password: string): boolean {
  const normalized = password.toLowerCase();

  return KNOWN_WEAK.has(normalized) || /^(.{1,6}?)\1+$/su.test(normalized);
}
