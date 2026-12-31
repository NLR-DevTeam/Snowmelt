import { Kysely, PostgresDialect } from 'kysely';
import { Migrator } from 'kysely/migration';
import { Pool } from 'pg';
import { getConfNumber, getConfString } from '../config/getter.ts';
import type { Database } from './database.ts';
import { startTokenCleanup } from './table/access-tokens.ts';

const pool = new Pool({
	host: getConfString('PG_HOST'),
	port: Number(getConfNumber('PG_PORT')),
	database: getConfString('PG_DATABASE'),
	user: getConfString('PG_USERNAME'),
	password: getConfString('PG_PASSWORD'),
	max: 8,
	keepAlive: true
});

pool.on('error', error => {
	console.error('PostgreSQL pool error:', error.message);
});

const dialect = new PostgresDialect({ pool });

export const db = new Kysely<Database>({
	dialect
});

const migrator = new Migrator({
	db,
	provider: {
		async getMigrations() {
			return (await import('./migrations.ts')).default;
		}
	}
});

function isRetryableConnectionError(error: unknown): boolean {
	const code =
		error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : undefined;
	return (
		code === 'ECONNREFUSED' ||
		code === 'ECONNRESET' ||
		code === 'ENOTFOUND' ||
		code === 'EHOSTUNREACH' ||
		code === 'ETIMEDOUT' ||
		code === '57P01' ||
		code === '57P03' ||
		code === '08001' ||
		code === '08006'
	);
}

async function migrateWithRetry() {
	const maxAttempts = 5;
	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			const migrationResult = await migrator.migrateToLatest();
			if (migrationResult.error) {
				throw migrationResult.error;
			}

			if (migrationResult.results?.length) {
				console.log('Successfully migrated database to latest version.');
			}

			return;
		} catch (error) {
			if (attempt >= maxAttempts || !isRetryableConnectionError(error)) {
				throw error;
			}

			const delay = Math.min(1000 * 2 ** (attempt - 1), 8000);
			console.error(
				`Database connection failed (attempt ${attempt}/${maxAttempts}), retrying in ${delay}ms:`,
				error instanceof Error ? error.message : error
			);
			await new Promise(resolve => setTimeout(resolve, delay));
		}
	}
}

await migrateWithRetry();
startTokenCleanup(db);
