import { resetPasswordBodySchema } from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import { revokeAllTokenFrom } from '../../db/table/access-tokens.ts';
import {
	deletePasswordResetCode,
	incrementPasswordResetAttempts,
	queryPasswordResetCode
} from '../../db/table/password-reset-codes.ts';
import { queryUser, updateUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { illegalArgument } from '../../utils/api-error.ts';
import { hashPassword } from '../../utils/password.ts';
import { PASSWORD_RESET_MAX_ATTEMPTS, verifyPasswordResetCode } from '../../utils/password-reset.ts';

interface ResetPasswordBody {
	email: string;
	code: string;
	newPassword: string;
}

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

				const user = await queryUser(db, { email });
				const record = await queryPasswordResetCode(db, email);
				if (!user || !record) {
					return illegalArgument('验证码无效或已过期，请重新获取', res);
				}

				if (record.expires_at.getTime() <= Date.now()) {
					await deletePasswordResetCode(db, email);
					return illegalArgument('验证码无效或已过期，请重新获取', res);
				}

				if (record.attempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
					await deletePasswordResetCode(db, email);
					return illegalArgument('验证码错误次数过多，请重新获取', res);
				}

				if (!verifyPasswordResetCode(email, code, record.code_hash)) {
					if (record.attempts + 1 >= PASSWORD_RESET_MAX_ATTEMPTS) {
						await deletePasswordResetCode(db, email);
						return illegalArgument('验证码错误次数过多，请重新获取', res);
					}

					await incrementPasswordResetAttempts(db, email);
					return illegalArgument('验证码不正确，请重新输入', res);
				}

				await updateUser(db, email, {
					password: await hashPassword(req.body.newPassword),
					session_version: user.session_version + 1,
					updated_at: new Date()
				});
				await revokeAllTokenFrom(db, email);
				await deletePasswordResetCode(db, email);

				res.code(204).send();
			}
		);
	}
} satisfies ApiHandler;
