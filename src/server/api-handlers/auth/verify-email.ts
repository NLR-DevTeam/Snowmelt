import { verifyEmailBodySchema, type VerifyEmailBody } from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import {
	deleteEmailVerificationCode,
	queryEmailVerificationCodeForUpdate
} from '../../db/table/email-verification-codes.ts';
import { queryUser, updateUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { illegalArgument } from '../../utils/errors/api-error.ts';
import {
	EMAIL_VERIFICATION_MAX_ATTEMPTS,
	verifyEmailVerificationCode
} from '../../utils/auth/email-verification.ts';

const INVALID_CODE_MESSAGE = '验证码无效或已过期，请重新获取';
const TOO_MANY_ATTEMPTS_MESSAGE = '验证码错误次数过多，请重新获取';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: VerifyEmailBody }>(
			'/auth/verify-email',
			{
				schema: {
					body: verifyEmailBodySchema
				},
				config: {
					rateLimit: {
						max: 10,
						timeWindow: '1m',
						errorResponseBuilder: () => ({
							error: 'TooManyRequests',
							errorMessage: '请求过于频繁，请稍后再试'
						})
					}
				}
			},
			async (req, res) => {
				const email = req.body.email.trim().toLowerCase();
				const code = req.body.code.trim();
				if (!/^\d{8}$/.test(code)) {
					return illegalArgument('请输入 8 位数字验证码', res);
				}

				const result = await db.transaction().execute(async trx => {
					const user = await queryUser(trx, { email });
					if (!user) {
						return { ok: false as const, errorMessage: INVALID_CODE_MESSAGE };
					}

					if (user.email_verified) {
						await deleteEmailVerificationCode(trx, email);
						return { ok: true as const };
					}

					const record = await queryEmailVerificationCodeForUpdate(trx, email);
					if (!record) {
						return { ok: false as const, errorMessage: INVALID_CODE_MESSAGE };
					}

					if (record.expires_at.getTime() <= Date.now()) {
						await deleteEmailVerificationCode(trx, email);
						return { ok: false as const, errorMessage: INVALID_CODE_MESSAGE };
					}

					if (record.attempts >= EMAIL_VERIFICATION_MAX_ATTEMPTS) {
						await deleteEmailVerificationCode(trx, email);
						return { ok: false as const, errorMessage: TOO_MANY_ATTEMPTS_MESSAGE };
					}

					if (!verifyEmailVerificationCode(email, code, record.code_hash)) {
						const attempts = record.attempts + 1;
						if (attempts >= EMAIL_VERIFICATION_MAX_ATTEMPTS) {
							await deleteEmailVerificationCode(trx, email);
							return { ok: false as const, errorMessage: TOO_MANY_ATTEMPTS_MESSAGE };
						}

						await trx
							.updateTable('email_verification_codes')
							.set({ attempts })
							.where('email', '=', email)
							.execute();
						return { ok: false as const, errorMessage: '验证码不正确，请重新输入' };
					}

					await updateUser(trx, email, {
						email_verified: true,
						updated_at: new Date()
					});
					await deleteEmailVerificationCode(trx, email);
					return { ok: true as const };
				});

				if (!result.ok) {
					return illegalArgument(result.errorMessage, res);
				}

				return { ok: true, message: '邮箱验证成功，请登录' };
			}
		);
	}
} satisfies ApiHandler;
