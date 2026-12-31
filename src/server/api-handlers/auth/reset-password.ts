import { resetPasswordBodySchema, type ResetPasswordBody } from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import { revokeAllTokenFrom } from '../../db/table/access-tokens.ts';
import { deleteEmailVerificationCode } from '../../db/table/email-verification-codes.ts';
import { deletePasswordResetCode, queryPasswordResetCodeForUpdate } from '../../db/table/password-reset-codes.ts';
import { queryUser, updateUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { illegalArgument } from '../../utils/errors/api-error.ts';
import { hashPassword } from '../../utils/auth/password.ts';
import { PASSWORD_RESET_MAX_ATTEMPTS, verifyPasswordResetCode } from '../../utils/auth/password-reset.ts';

const INVALID_CODE_MESSAGE = '验证码无效或已过期，请重新获取';
const TOO_MANY_ATTEMPTS_MESSAGE = '验证码错误次数过多，请重新获取';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: ResetPasswordBody }>(
			'/auth/reset-password',
			{
				schema: {
					body: resetPasswordBodySchema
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
					const record = await queryPasswordResetCodeForUpdate(trx, email);

					if (!user || !record) {
						return { ok: false as const, errorMessage: INVALID_CODE_MESSAGE };
					}

					if (record.expires_at.getTime() <= Date.now()) {
						await deletePasswordResetCode(trx, email);
						return { ok: false as const, errorMessage: INVALID_CODE_MESSAGE };
					}

					if (record.attempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
						await deletePasswordResetCode(trx, email);
						return { ok: false as const, errorMessage: TOO_MANY_ATTEMPTS_MESSAGE };
					}

					if (!verifyPasswordResetCode(email, code, record.code_hash)) {
						const attempts = record.attempts + 1;
						if (attempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
							await deletePasswordResetCode(trx, email);
							return { ok: false as const, errorMessage: TOO_MANY_ATTEMPTS_MESSAGE };
						}

						await trx
							.updateTable('password_reset_codes')
							.set({ attempts })
							.where('email', '=', email)
							.execute();
						return { ok: false as const, errorMessage: '验证码不正确，请重新输入' };
					}

					await updateUser(trx, email, {
						password: await hashPassword(req.body.newPassword),
						email_verified: true,
						session_version: user.session_version + 1,
						updated_at: new Date()
					});
					await revokeAllTokenFrom(trx, email);
					await deletePasswordResetCode(trx, email);
					await deleteEmailVerificationCode(trx, email);
					return { ok: true as const };
				});

				if (!result.ok) {
					return illegalArgument(result.errorMessage, res);
				}

				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
