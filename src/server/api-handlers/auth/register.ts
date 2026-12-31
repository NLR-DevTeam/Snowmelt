import { registerBodySchema, type RegisterBody } from '../../api-schema.ts';
import { getConfBoolean } from '../../config/getter.ts';
import { db } from '../../db/connection.ts';
import { upsertEmailVerificationCode } from '../../db/table/email-verification-codes.ts';
import { insertUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { forbidden, illegalArgument } from '../../utils/errors/api-error.ts';
import { isUniqueViolation } from '../../utils/errors/db-error.ts';
import {
	EMAIL_VERIFICATION_CODE_TTL_MS,
	EMAIL_VERIFICATION_SENT_MESSAGE,
	generateEmailVerificationCode,
	hashEmailVerificationCode
} from '../../utils/auth/email-verification.ts';
import { hashPassword } from '../../utils/auth/password.ts';
import { sendEmailVerificationCodeEmail } from '../../utils/mail/mail.ts';
import { getRegistrationEmailSuffixes, isEmailAllowedByRegistrationSuffixes } from '../../utils/site/email-suffix.ts';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: RegisterBody }>(
			'/auth/register',
			{
				schema: {
					body: registerBodySchema
				},
				config: {
					rateLimit: {
						max: 5,
						timeWindow: '1m',
						errorResponseBuilder: () => ({
							error: 'TooManyRequests',
							errorMessage: '请求过于频繁，请稍后再试'
						})
					}
				}
			},
			async (req, res) => {
				if (!getConfBoolean('SELF_REGISTRATION_ALLOWED')) {
					return forbidden('站点当前未开放自助注册', res);
				}

				const body = req.body;
				const email = body.email.trim().toLowerCase();

				const suffixes = getRegistrationEmailSuffixes();
				if (!isEmailAllowedByRegistrationSuffixes(email, suffixes)) {
					return illegalArgument('该邮箱后缀不在站点允许的注册范围内', res);
				}

				const passwordHash = await hashPassword(body.password);
				const code = generateEmailVerificationCode();
				const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_CODE_TTL_MS);
				let created = false;

				try {
					await db.transaction().execute(async trx => {
						await insertUser(trx, {
							email,
							password: passwordHash,
							email_verified: false,
							profile_name: null,
							profile_uuid: null
						});
						await upsertEmailVerificationCode(
							trx,
							email,
							hashEmailVerificationCode(email, code),
							expiresAt
						);
						created = true;
					});
				} catch (error) {
					if (!isUniqueViolation(error)) {
						throw error;
					}
				}

				if (created) {
					void sendEmailVerificationCodeEmail(email, code).catch(error => {
						console.error('Failed to send email verification code', error);
					});
				}

				return { message: EMAIL_VERIFICATION_SENT_MESSAGE };
			}
		);
	}
} satisfies ApiHandler;
