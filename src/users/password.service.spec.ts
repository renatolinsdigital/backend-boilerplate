import * as bcrypt from 'bcryptjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();
  const password = 'correct horse battery staple';
  let hash: string;

  beforeAll(async () => {
    hash = await service.hash(password);
  });

  it('produces an Argon2id PHC string that carries its own parameters', () => {
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]{43}$/);
  });

  it('salts every hash differently', async () => {
    expect(await service.hash(password)).not.toBe(hash);
  });

  it('verifies the right password and rejects a wrong one', async () => {
    expect(await service.verify(password, hash)).toBe(true);
    expect(await service.verify('wrong password entirely', hash)).toBe(false);
  });

  it('rejects a malformed or unknown hash instead of throwing', async () => {
    expect(await service.verify(password, 'not-a-hash')).toBe(false);
    expect(await service.verify(password, '')).toBe(false);
    expect(await service.verify(password, '$argon2i$v=19$m=1,t=1,p=1$AAAA$AAAA')).toBe(false);
  });

  it('hashes long and non-ASCII passwords without truncating them (bcrypt cut at 72 bytes)', async () => {
    const long = `${'x'.repeat(100)}A`;
    const longHash = await service.hash(long);

    expect(await service.verify(long, longHash)).toBe(true);
    expect(await service.verify(`${'x'.repeat(100)}B`, longHash)).toBe(false);
    expect(
      await service.verify('senha-secreta-ção-😀', await service.hash('senha-secreta-ção-😀')),
    ).toBe(true);
  });

  describe('legacy bcrypt hashes', () => {
    it('still verify, so existing users can log in', async () => {
      const legacy = await bcrypt.hash(password, 4);

      expect(await service.verify(password, legacy)).toBe(true);
      expect(await service.verify('nope', legacy)).toBe(false);
    });

    it('are reported as needing a rehash', async () => {
      expect(service.needsRehash(await bcrypt.hash(password, 4))).toBe(true);
    });
  });

  describe('needsRehash', () => {
    it('is false for a hash made with the current parameters', () => {
      expect(service.needsRehash(hash)).toBe(false);
    });

    it.each([
      ['less memory', '$argon2id$v=19$m=4096,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAA'],
      ['fewer passes', '$argon2id$v=19$m=19456,t=1,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAA'],
    ])('is true for a hash with %s', (_label, weaker) => {
      expect(service.needsRehash(weaker)).toBe(true);
    });

    it('is true for anything it does not recognize', () => {
      expect(service.needsRehash('garbage')).toBe(true);
    });
  });
});
