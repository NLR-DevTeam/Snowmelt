import { Kysely, PostgresDialect } from 'kysely';
import { Migrator } from 'kysely/migration';
import { Pool } from 'pg';
import { getConfNumber, getConfString } from '../config/getter.ts';
import type { Database } from './database.ts';
import { startTokenCleanup } from './table/access-tokens.ts';

// Database connection
const dialect = new PostgresDialect({
	pool: new Pool({
		host: getConfString('PG_HOST'),
		port: Number(getConfNumber('PG_PORT')),
		database: getConfString('PG_DATABASE'),
		user: getConfString('PG_USERNAME'),
		password: getConfString('PG_PASSWORD'),
		max: 8
	})
});

export const db = new Kysely<Database>({
	dialect
});

// Database migration
const migrator = new Migrator({
	db,
	provider: {
		async getMigrations() {
			return (await import('./migrations.ts')).default;
		}
	}
});

const migrationResult = await migrator.migrateToLatest();
if (migrationResult.error) {
	throw migrationResult.error;
} else if (migrationResult.results?.length) {
	console.log('Successfully migrated database to latest version.');
}

startTokenCleanup(db);
