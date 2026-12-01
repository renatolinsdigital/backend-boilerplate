import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

// OWASP minimum for Argon2id: 19 MiB of memory, 2 passes, 1 lane. Raise these over time:
// needsRehash() makes the next successful login upgrade older hashes.
const ARGON2 = { memory: 19_456, passes: 2, parallelism: 1, tagLength: 32 } as const;
const SALT_BYTES = 16;

// $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>   (PHC string format, unpadded base64)
const ARGON2_PHC =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;
const LEGACY_BCRYPT = /^\$2[aby]\$/;

const toPhcBase64 = (buffer: Buffer) => buffer.toString('base64').replace(/=+$/, '');

/**
 * Password hashing with Argon2id (Node's built-in implementation, no native package).
 * Hashes carry their own parameters, so they can be strengthened later. Hashes made by the
 * previous bcrypt implementation still verify and are reported by needsRehash().
 */
@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    const nonce = randomBytes(SALT_BYTES);
    const tag = await argon2Async('argon2id', { message: password, nonce, ...ARGON2 });
    const { memory, passes, parallelism } = ARGON2;

    return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${toPhcBase64(nonce)}$${toPhcBase64(tag)}`;
  }

  async verify(password: string, storedHash: string): Promise<boolean> {
    if (LEGACY_BCRYPT.test(storedHash)) {
      return bcrypt.compare(password, storedHash);
    }

    const match = ARGON2_PHC.exec(storedHash);
    if (!match) {
      return false;
    }

    const [, memory, passes, parallelism, nonceText, tagText] = match;
    const expected = Buffer.from(tagText, 'base64');
    const actual = await argon2Async('argon2id', {
      message: password,
      nonce: Buffer.from(nonceText, 'base64'),
      memory: Number(memory),
      passes: Number(passes),
      parallelism: Number(parallelism),
      tagLength: expected.length,
    });

    return timingSafeEqual(actual, expected);
  }

  /** True for bcrypt hashes and for Argon2id hashes with weaker parameters than today's. */
  needsRehash(storedHash: string): boolean {
    const match = ARGON2_PHC.exec(storedHash);
    if (!match) {
      return true;
    }

    const [, memory, passes, parallelism] = match;
    return (
      Number(memory) < ARGON2.memory ||
      Number(passes) < ARGON2.passes ||
      Number(parallelism) < ARGON2.parallelism
    );
  }
}
