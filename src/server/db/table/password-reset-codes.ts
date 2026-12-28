import { sql, type Generated, type Kysely, type Selectable } from 'kysely';
import type { Database } from '../database.ts';

export interface PasswordResetCodesTable {
	email: string;
	code_hash: string;
	expires_at: Date;
	attempts: Generated<number>;
	created_at: Generated<Date>;
}

export type PasswordResetCode = Selectable<PasswordResetCodesTable>;

export async function upsertPasswordResetCode(
	db: Kysely<Database>,
	email: string,
	codeHash: string,
	expiresAt: Date
) {
	await db
		.insertInto('password_reset_codes')
		.values({
			email,
			code_hash: codeHash,
			expires_at: expiresAt
		})
		.onConflict(oc =>
			oc.column('email').doUpdateSet({
				code_hash: codeHash,
				expires_at: expiresAt,
				attempts: 0,
				created_at: sql`now()`
			})
		)
		.execute();
}

export async function queryPasswordResetCode(db: Kysely<Database>, email: string) {
	return await db.selectFrom('password_reset_codes').selectAll().where('email', '=', email).executeTakeFirst();
}

export async function incrementPasswordResetAttempts(db: Kysely<Database>, email: string) {
	await db
		.updateTable('password_reset_codes')
		.set({ attempts: sql<number>`attempts + 1` })
		.where('email', '=', email)
		.execute();
}

export async function deletePasswordResetCode(db: Kysely<Database>, email: string) {
	await db.deleteFrom('password_reset_codes').where('email', '=', email).execute();
}
