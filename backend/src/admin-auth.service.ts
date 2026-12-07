import { BadRequestException, Injectable, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { join } from 'node:path';
import { DatabaseService } from './database.service.js';

export interface AuthorizedUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'author';
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface AdminSessionPrincipal {
  email: string;
  role: 'admin' | 'author';
  name: string;
}

interface StaffUserRow {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'author';
  password_salt: string;
  password_hash: string;
  created_at: Date | string;
}

@Injectable()
export class AdminAuthService implements OnModuleInit {
  private readonly sessions = new Map<string, { expiresAt: number; principal: AdminSessionPrincipal }>();
  private readonly sessionLifetimeMs = 8 * 60 * 60 * 1000;
  private readonly directory = process.env.DATA_DIR || join(process.cwd(), 'data');
  private readonly usersFile = join(this.directory, 'authorized-users.json');

  constructor(private readonly database: DatabaseService) {}

  async onModuleInit() {
    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const configuredPassword = process.env.ADMIN_PASSWORD;
    if (configuredEmail && configuredPassword) {
      await this.saveConfiguredAdmin(configuredEmail, configuredPassword);
    }

    try {
      const saved = JSON.parse(await readFile(this.usersFile, 'utf8')) as { users?: AuthorizedUser[] };
      for (const user of saved.users ?? []) {
        await this.database.query(
          `INSERT INTO staff_users (id, name, email, role, password_salt, password_hash, created_at)
           VALUES ($1, $2, $3, 'author', $4, $5, $6)
           ON CONFLICT (email) DO NOTHING`,
          [user.id, user.name, user.email.toLowerCase(), user.passwordSalt, user.passwordHash, user.createdAt],
        );
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  async verifyCredentials(email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const result = await this.database.query<StaffUserRow>(
      'SELECT id, name, email, role, password_salt, password_hash, created_at FROM staff_users WHERE email = $1',
      [normalizedEmail],
    );
    const user = result.rows[0];
    if (user && this.verifyPassword(password, user.password_salt, user.password_hash)) {
      return { email: normalizedEmail, role: user.role, name: user.name };
    }
    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
      throw new ServiceUnavailableException('Staff sign-in is not configured.');
    }
    return undefined;
  }

  createSession(principal: AdminSessionPrincipal) {
    const token = randomBytes(32).toString('base64url');
    this.sessions.set(token, { expiresAt: Date.now() + this.sessionLifetimeMs, principal });
    return token;
  }

  isSessionValid(token: string | undefined) {
    if (!token) return false;
    const session = this.sessions.get(token);
    if (!session) return false;
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(token);
      return false;
    }
    return true;
  }

  getSessionPrincipal(token: string | undefined) {
    return token ? this.sessions.get(token)?.principal : undefined;
  }

  revokeSession(token: string | undefined) {
    if (token) this.sessions.delete(token);
  }

  async listUsers() {
    const result = await this.database.query<StaffUserRow>(
      `SELECT id, name, email, role, password_salt, password_hash, created_at
       FROM staff_users WHERE role = 'author' ORDER BY created_at DESC`,
    );
    return result.rows.map((user) => this.publicUser(user));
  }

  async createUser(name: string, email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const salt = randomBytes(16).toString('hex');
    const passwordHash = scryptSync(password, salt, 64).toString('hex');
    const user = {
      id: randomUUID(),
      name,
      email: normalizedEmail,
      role: 'author' as const,
      createdAt: new Date().toISOString(),
    };
    try {
      await this.database.query(
        `INSERT INTO staff_users (id, name, email, role, password_salt, password_hash, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [user.id, user.name, user.email, user.role, salt, passwordHash, user.createdAt],
      );
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new BadRequestException('That email is already authorized.');
      }
      throw error;
    }
    return user;
  }

  async removeUser(id: string) {
    const result = await this.database.query(
      "DELETE FROM staff_users WHERE id = $1 AND role = 'author'",
      [id],
    );
    return result.rowCount !== 0;
  }

  private async saveConfiguredAdmin(email: string, password: string) {
    const salt = randomBytes(16).toString('hex');
    const passwordHash = scryptSync(password, salt, 64).toString('hex');
    await this.database.query(
      `INSERT INTO staff_users (id, name, email, role, password_salt, password_hash)
       VALUES ($1, 'Administrator', $2, 'admin', $3, $4)
       ON CONFLICT (email) DO UPDATE SET
         name = 'Administrator',
         role = 'admin',
         password_salt = EXCLUDED.password_salt,
         password_hash = EXCLUDED.password_hash`,
      [randomUUID(), email, salt, passwordHash],
    );
  }

  private publicUser(user: StaffUserRow) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: new Date(user.created_at).toISOString(),
    };
  }

  private verifyPassword(password: string, salt: string, configuredHash: string) {
    const candidate = scryptSync(password, salt, 64);
    const configured = Buffer.from(configuredHash, 'hex');
    return candidate.length === configured.length && timingSafeEqual(candidate, configured);
  }

}
