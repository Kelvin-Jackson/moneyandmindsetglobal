import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool, QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly pool = new Pool({
    host: process.env.PGHOST ?? 'localhost',
    port: Number(process.env.PGPORT ?? process.env.POSTGRES_PORT ?? 5432),
    database: process.env.PGDATABASE ?? process.env.POSTGRES_DB ?? 'moneyandmindset',
    user: process.env.PGUSER ?? process.env.POSTGRES_USER ?? 'moneyandmindset',
    password: process.env.PGPASSWORD ?? process.env.POSTGRES_PASSWORD,
    ssl: process.env.PGSSL === 'require' ? { rejectUnauthorized: false } : undefined,
    connectionTimeoutMillis: 10_000,
  });

  constructor() {
    this.pool.on('error', (error) => {
      console.error('Idle database client error:', error.message);
    });
  }

  async onModuleInit() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS staff_users (
        id UUID PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(254) NOT NULL UNIQUE,
        role VARCHAR(16) NOT NULL CHECK (role IN ('admin', 'author')),
        password_salt CHAR(32) NOT NULL,
        password_hash CHAR(128) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  query<Row extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]) {
    return this.pool.query<Row>(text, values);
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}