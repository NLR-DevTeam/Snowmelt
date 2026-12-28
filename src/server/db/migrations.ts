import { sql, type Kysely } from 'kysely';

export default {
	'0001-init-users': {
		async up(db: Kysely<any>) {
			await db.schema
				.createTable('users')
				.addColumn('email', 'varchar(255)', col => col.primaryKey())
				.addColumn('password', 'varchar(255)')
				.addColumn('is_admin', 'boolean', col => col.notNull().defaultTo(false))
				.addColumn('suspended', 'boolean', col => col.notNull().defaultTo(false))
				.addColumn('profile_uuid', 'uuid')
				.addColumn('profile_name', 'varchar(16)')
				.addColumn('skin_hash', 'varchar(64)')
				.addColumn('skin_slim', 'boolean', col => col.notNull().defaultTo(false))
				.addColumn('created_at', 'timestamptz', col => col.notNull().defaultTo(sql`now()`))
				.addColumn('updated_at', 'timestamptz', col => col.notNull().defaultTo(sql`now()`))
				.execute();
		},

		async down(db: Kysely<any>) {
			await db.schema.dropTable('users').execute();
		}
	},

	'0002-init-access-tokens': {
		async up(db: Kysely<any>) {
			await db.schema
				.createTable('access_tokens')
				.addColumn('token', 'varchar(255)', col => col.primaryKey())
				.addColumn('clientToken', 'varchar(255)', col => col.notNull().unique())
				.addColumn('user', 'varchar(255)', col => col.notNull().references('users.email').onDelete('cascade'))
				.addColumn('created_at', 'timestamptz', col => col.notNull().defaultTo(sql`now()`))
				.execute();
		},

		async down(db: Kysely<any>) {
			await db.schema.dropTable('access_tokens').execute();
		}
	},

	'0003-init-mojang-uuid-map': {
		async up(db: Kysely<any>) {
			await db.schema
				.createTable('mojang_uuid_map')
				.addColumn('original', 'uuid', col => col.primaryKey())
				.addColumn('mapped', 'uuid', col => col.notNull().unique())
				.addColumn('history', sql`varchar(16)[]`, col => col.notNull().defaultTo(sql`'{}'`))
				.addColumn('created_at', 'timestamptz', col => col.notNull().defaultTo(sql`now()`))
				.addColumn('updated_at', 'timestamptz', col => col.notNull().defaultTo(sql`now()`))
				.execute();
		},

		async down(db: Kysely<any>) {
			await db.schema.dropTable('mojang_uuid_map').execute();
		}
	},

	'0004-user-profile-management': {
		async up(db: Kysely<any>) {
			await db.schema
				.alterTable('users')
				.addColumn('name_changed_at', 'timestamptz')
				.addColumn('deletion_requested_at', 'timestamptz')
				.execute();

			await sql`ALTER TABLE users ADD CONSTRAINT users_profile_name_unique UNIQUE (profile_name)`.execute(db);
			await sql`ALTER TABLE users ADD CONSTRAINT users_profile_uuid_unique UNIQUE (profile_uuid)`.execute(db);
		},

		async down(db: Kysely<any>) {
			await sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_profile_uuid_unique`.execute(db);
			await sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_profile_name_unique`.execute(db);
			await db.schema
				.alterTable('users')
				.dropColumn('deletion_requested_at')
				.dropColumn('name_changed_at')
				.execute();
		}
	},

	'0006-player-access-list': {
		async up(db: Kysely<any>) {
			await sql`
				CREATE TABLE player_access_settings (
					list_type varchar(16) PRIMARY KEY CHECK (list_type IN ('whitelist', 'blacklist')),
					enabled boolean NOT NULL DEFAULT false
				)
			`.execute(db);
			await sql`
				INSERT INTO player_access_settings (list_type, enabled)
				VALUES ('whitelist', false), ('blacklist', false)
			`.execute(db);
			await db.schema
				.createTable('player_access_entries')
				.addColumn('id', 'varchar(36)', col => col.primaryKey())
				.addColumn('list_type', 'varchar(16)', col => col.notNull())
				.addColumn('player_type', 'varchar(16)', col => col.notNull())
				.addColumn('identifier', 'varchar(255)', col => col.notNull())
				.addColumn('created_at', 'timestamptz', col => col.notNull().defaultTo(sql`now()`))
				.execute();
			await sql`ALTER TABLE player_access_entries ADD CONSTRAINT player_access_entries_list_type_check CHECK (list_type IN ('whitelist', 'blacklist'))`.execute(db);
			await sql`ALTER TABLE player_access_entries ADD CONSTRAINT player_access_entries_player_type_check CHECK (player_type IN ('mojang', 'snowmelt'))`.execute(db);
			await sql`ALTER TABLE player_access_entries ADD CONSTRAINT player_access_entries_unique UNIQUE (list_type, player_type, identifier)`.execute(db);
		},

		async down(db: Kysely<any>) {
			await db.schema.dropTable('player_access_entries').execute();
			await db.schema.dropTable('player_access_settings').execute();
		}
	},

	'0007-player-access-display-names': {
		async up(db: Kysely<any>) {
			await db.schema
				.alterTable('player_access_entries')
				.addColumn('player_name', 'varchar(255)')
				.execute();
		},

		async down(db: Kysely<any>) {
			await db.schema
				.alterTable('player_access_entries')
				.dropColumn('player_name')
				.execute();
		}
	},

	'0008-must-change-password': {
		async up(db: Kysely<any>) {
			await db.schema
				.alterTable('users')
				.addColumn('must_change_password', 'boolean', col => col.notNull().defaultTo(false))
				.execute();
		},

		async down(db: Kysely<any>) {
			await db.schema
				.alterTable('users')
				.dropColumn('must_change_password')
				.execute();
		}
	},

	'0005-password-reset-codes': {
		async up(db: Kysely<any>) {
			await db.schema
				.alterTable('users')
				.addColumn('session_version', 'integer', col => col.notNull().defaultTo(0))
				.execute();

			await db.schema
				.createTable('password_reset_codes')
				.addColumn('email', 'varchar(255)', col =>
					col.primaryKey().references('users.email').onDelete('cascade')
				)
				.addColumn('code_hash', 'varchar(64)', col => col.notNull())
				.addColumn('expires_at', 'timestamptz', col => col.notNull())
				.addColumn('attempts', 'integer', col => col.notNull().defaultTo(0))
				.addColumn('created_at', 'timestamptz', col => col.notNull().defaultTo(sql`now()`))
				.execute();
		},

		async down(db: Kysely<any>) {
			await db.schema.dropTable('password_reset_codes').execute();
			await db.schema.alterTable('users').dropColumn('session_version').execute();
		}
	},

	'0009-user-uid': {
		async up(db: Kysely<any>) {
			await db.schema
				.alterTable('users')
				.addColumn('uid', 'serial', col => col.notNull().unique())
				.execute();
		},

		async down(db: Kysely<any>) {
			await db.schema.alterTable('users').dropColumn('uid').execute();
		}
	}
} as const;
