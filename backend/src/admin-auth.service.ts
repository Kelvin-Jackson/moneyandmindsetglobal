import { BadRequestException, Injectable, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { join } from 'node:path';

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

@Injectable()
export class AdminAuthService implements OnModuleInit {
  private readonly sessions = new Map<string, { expiresAt: number; principal: AdminSessionPrincipal }>();
  private readonly users = new Map<string, AuthorizedUser>();
  private readonly sessionLifetimeMs = 8 * 60 * 60 * 1000;
  private readonly directory = process.env.DATA_DIR || join(process.cwd(), 'data');
  private readonly usersFile = join(this.directory, 'authorized-users.json');

  async onModuleInit() {
    await mkdir(this.directory, { recursive: true });
    try {
      const saved = JSON.parse(await readFile(this.usersFile, 'utf8')) as { users?: AuthorizedUser[] };
      for (const user of saved.users ?? []) this.users.set(user.email.toLowerCase(), user);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  verifyCredentials(email: string, password: string) {
    const configuredEmail = process.env.ADMIN_EMAIL;
    const configuredPassword = process.env.ADMIN_PASSWORD;
    const normalizedEmail = email.trim().toLowerCase();
    if (configuredEmail && configuredPassword &&
      this.safeEqual(normalizedEmail, configuredEmail.toLowerCase()) &&
      this.safeEqual(password, configuredPassword)) {
      return { email: normalizedEmail, role: 'admin' as const, name: 'Administrator' };
    }
    const user = this.users.get(normalizedEmail);
    if (user && this.verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      return { email: normalizedEmail, role: 'author' as const, name: user.name };
    }
    if (!configuredEmail || !configuredPassword) {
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

  listUsers() {
    return [...this.users.values()].map(({ passwordSalt, passwordHash, ...user }) => user);
  }

  async createUser(name: string, email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.users.has(normalizedEmail)) throw new BadRequestException('That email is already authorized.');
    const salt = randomBytes(16).toString('hex');
    const user: AuthorizedUser = {
      id: randomUUID(),
      name,
      email: normalizedEmail,
      role: 'author',
      passwordSalt: salt,
      passwordHash: scryptSync(password, salt, 64).toString('hex'),
      createdAt: new Date().toISOString(),
    };
    this.users.set(normalizedEmail, user);
    await this.saveUsers();
    const { passwordSalt, passwordHash, ...publicUser } = user;
    return publicUser;
  }

  async removeUser(id: string) {
    const entry = [...this.users.entries()].find(([, user]) => user.id === id);
    if (!entry) return false;
    this.users.delete(entry[0]);
    await this.saveUsers();
    return true;
  }

  private verifyPassword(password: string, salt: string, configuredHash: string) {
    const candidate = scryptSync(password, salt, 64);
    const configured = Buffer.from(configuredHash, 'hex');
    return candidate.length === configured.length && timingSafeEqual(candidate, configured);
  }

  private async saveUsers() {
    const snapshot = JSON.stringify({ users: [...this.users.values()] }, null, 2);
    await mkdir(this.directory, { recursive: true });
    const tempPath = `${this.usersFile}.${Date.now()}.tmp`;
    await writeFile(tempPath, snapshot, { encoding: 'utf8', mode: 0o600 });
    await rename(tempPath, this.usersFile);
  }

  private safeEqual(candidate: string, configured: string) {
    const candidateBuffer = Buffer.from(candidate);
    const configuredBuffer = Buffer.from(configured);
    return candidateBuffer.length === configuredBuffer.length && timingSafeEqual(candidateBuffer, configuredBuffer);
  }
}
