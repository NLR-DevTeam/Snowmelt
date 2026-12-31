import { sql, type Generated, type Kysely, type Selectable } from 'kysely';
import type { Database } from '../database.ts';

export interface EmailVerificationCodesTable {
	email: string;
	code_hash: string;
	expires_at: Date;
	attempts: Generated<number>;
	created_at: Generated<Date>;
}

export type EmailVerificationCode = Selectable<EmailVerificationCodesTable>;

export async function upsertEmailVerificationCode(
	db: Kysely<Database>,
	email: string,
	codeHash: string,
	expiresAt: Date
) {
	await db
		.insertInto('email_verification_codes')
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

export async function queryEmailVerificationCodeForUpdate(db: Kysely<Database>, email: string) {
	return await db
		.selectFrom('email_verification_codes')
		.selectAll()
		.where('email', '=', email)
		.forUpdate()
		.executeTakeFirst();
}

export async function deleteEmailVerificationCode(db: Kysely<Database>, email: string) {
	await db.deleteFrom('email_verification_codes').where('email', '=', email).execute();
}
