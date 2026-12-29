#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/8bee64af9c6f4afab67c2e388caade02700891c3ad8131e10a6f986e88d93f86/contract';
import endContract from '../../snapshots/8bee64af9c6f4afab67c2e388caade02700891c3ad8131e10a6f986e88d93f86/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ab545f2f3eae18eb87657646e5fa80eea0af5e7aa8a62ed2775ef56c36762f3c/contract';
import startContract from '../../snapshots/ab545f2f3eae18eb87657646e5fa80eea0af5e7aa8a62ed2775ef56c36762f3c/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'favorites',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('identifier', 'character varying', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1' },
          }),
          col('source', 'character varying', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1' },
          }),
          col('track', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('user_id', 'character varying', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1' },
          }),
        ],
        constraints: [primaryKey(['user_id', 'source', 'identifier'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
