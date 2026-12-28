import { forgotPasswordBodySchema } from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import { upsertPasswordResetCode } from '../../db/table/password-reset-codes.ts';
import { queryUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import { sendPasswordResetCodeEmail } from '../../utils/mail.ts';
import {
	generatePasswordResetCode,
	hashPasswordResetCode,
	PASSWORD_RESET_CODE_TTL_MS
} from '../../utils/password-reset.ts';

interface ForgotPasswordBody {
	email: string;
}

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: ForgotPasswordBody }>(
			'/auth/forgot-password',
			{
				schema: {
					body: forgotPasswordBodySchema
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
			async req => {
				const email = req.body.email.trim().toLowerCase();
				const user = await queryUser(db, { email });
				if (user) {
					const code = generatePasswordResetCode();
					await upsertPasswordResetCode(
						db,
						email,
						hashPasswordResetCode(email, code),
						new Date(Date.now() + PASSWORD_RESET_CODE_TTL_MS)
					);

					void sendPasswordResetCodeEmail(email, code).catch(error => {
						console.error('Failed to send password reset code email', error);
					});
				}

				return { ok: true };
			}
		);
	}
} satisfies ApiHandler;
