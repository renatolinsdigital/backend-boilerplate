import * as bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ApiException, UserNotFoundException } from '../common';
import { Role } from '../prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { createTestPrisma, describeWithDatabase, resetDatabase } from '../test/database';
import { PasswordService } from './password.service';
import { UsersService } from './users.service';

const PASSWORD = 'a long and unusual passphrase';

// Real queries against PostgreSQL: unique constraints, error mapping, `omit`, ordering.
describeWithDatabase('UsersService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: UsersService;
  const passwords = new PasswordService();

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    service = new UsersService(prisma, passwords);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  const storedPassword = async (email: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { email }, omit: { password: false } })).password;

  it('stores an Argon2id hash, never the password, and defaults the role to GUEST', async () => {
    const user = await service.create({ email: 'ana@example.com', password: PASSWORD });

    expect(user.role).toBe(Role.GUEST);
    expect(await storedPassword('ana@example.com')).toMatch(/^\$argon2id\$/);
  });

  it('never returns the password hash unless a query asks for it', async () => {
    const created = await service.create({ email: 'ana@example.com', password: PASSWORD });

    expect(created).not.toHaveProperty('password');
    expect(await service.findOneById(created.id)).not.toHaveProperty('password');
    expect(await service.findOneByEmail('ana@example.com')).not.toHaveProperty('password');
    expect(await prisma.user.findMany()).not.toContainEqual(
      expect.objectContaining({ password: expect.anything() }),
    );
  });

  it('rejects a duplicate email with the generic REGISTRATION_FAILED (Prisma P2002)', async () => {
    await service.create({ email: 'ana@example.com', password: PASSWORD });

    const duplicate = service.create({ email: 'ana@example.com', password: PASSWORD });

    await expect(duplicate).rejects.toBeInstanceOf(ApiException);
    await expect(duplicate).rejects.toMatchObject({ code: 'REGISTRATION_FAILED' });
  });

  it('logs in with the right password only', async () => {
    await service.create({ email: 'ana@example.com', password: PASSWORD });

    expect(await service.validateUser('ana@example.com', PASSWORD)).toMatchObject({
      email: 'ana@example.com',
    });
    expect(await service.validateUser('ana@example.com', 'the wrong passphrase!')).toBeNull();
    expect(await service.validateUser('nobody@example.com', PASSWORD)).toBeNull();
  });

  it('upgrades a legacy bcrypt hash to Argon2id on the first successful login', async () => {
    await prisma.user.create({
      data: { email: 'old@example.com', password: await bcrypt.hash(PASSWORD, 4) },
    });
    expect(await storedPassword('old@example.com')).toMatch(/^\$2[aby]\$/);

    expect(await service.validateUser('old@example.com', PASSWORD)).not.toBeNull();

    expect(await storedPassword('old@example.com')).toMatch(/^\$argon2id\$/);
    expect(await service.validateUser('old@example.com', PASSWORD)).not.toBeNull();
  });

  it('keeps a legacy hash when the password is wrong', async () => {
    await prisma.user.create({
      data: { email: 'old@example.com', password: await bcrypt.hash(PASSWORD, 4) },
    });

    expect(await service.validateUser('old@example.com', 'the wrong passphrase!')).toBeNull();
    expect(await storedPassword('old@example.com')).toMatch(/^\$2[aby]\$/);
  });

  it('pages users in a stable id order', async () => {
    for (const name of ['a', 'b', 'c', 'd', 'e']) {
      await service.create({ email: `${name}@example.com`, password: PASSWORD });
    }

    const first = await service.findByPage(1, 2);
    const second = await service.findByPage(2, 2);
    const third = await service.findByPage(3, 2);

    expect(first.pagination).toEqual({ page: 1, limit: 2, total: 5, pages: 3 });
    expect([...first.data, ...second.data, ...third.data].map((u) => u.email)).toEqual([
      'a@example.com',
      'b@example.com',
      'c@example.com',
      'd@example.com',
      'e@example.com',
    ]);
  });

  it('deletes a user, and reports a missing one as UserNotFoundException (Prisma P2025)', async () => {
    const user = await service.create({ email: 'ana@example.com', password: PASSWORD });

    await service.delete(user.id);

    expect(await service.findOneById(user.id)).toBeNull();
    await expect(service.delete(user.id)).rejects.toBeInstanceOf(UserNotFoundException);
  });
});
