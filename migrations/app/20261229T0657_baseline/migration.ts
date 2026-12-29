#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/ab545f2f3eae18eb87657646e5fa80eea0af5e7aa8a62ed2775ef56c36762f3c/contract';
import endContract from '../../snapshots/ab545f2f3eae18eb87657646e5fa80eea0af5e7aa8a62ed2775ef56c36762f3c/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'guilds',
        columns: [
          col('allow_duplicate', 'bool', {
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('default_volume', 'int4', { default: lit(100), codecRef: { codecId: 'pg/int4@1' } }),
          col('dj_roles', 'character varying[]', {
            codecRef: { codecId: 'sql/varchar@1', many: true },
          }),
          col('dj_state', 'bool', { default: lit(false), codecRef: { codecId: 'pg/bool@1' } }),
          col('id', 'character varying', { notNull: true, codecRef: { codecId: 'sql/varchar@1' } }),
          col('max_queue', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('prefix', 'character varying', { codecRef: { codecId: 'sql/varchar@1' } }),
          col('requester_channel', 'character varying', { codecRef: { codecId: 'sql/varchar@1' } }),
          col('requester_message', 'character varying', { codecRef: { codecId: 'sql/varchar@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
