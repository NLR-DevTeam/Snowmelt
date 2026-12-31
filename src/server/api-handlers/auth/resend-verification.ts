import { resendVerificationBodySchema, type ResendVerificationBody } from '../../api-schema.ts';
import { db } from '../../db/connection.ts';
import { upsertEmailVerificationCode } from '../../db/table/email-verification-codes.ts';
import { queryUser } from '../../db/table/users.ts';
import type { ApiHandler } from '../../types.ts';
import {
	EMAIL_VERIFICATION_CODE_TTL_MS,
	EMAIL_VERIFICATION_SENT_MESSAGE,
	generateEmailVerificationCode,
	hashEmailVerificationCode
} from '../../utils/auth/email-verification.ts';
import { sendEmailVerificationCodeEmail } from '../../utils/mail/mail.ts';

export default {
	fastifyRegistrar: app => {
		app.post<{ Body: ResendVerificationBody }>(
			'/auth/resend-verification',
			{
				schema: {
					body: resendVerificationBodySchema
				},
				config: {
					rateLimit: {
						max: 3,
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
				if (user && !user.email_verified) {
					const code = generateEmailVerificationCode();
					await upsertEmailVerificationCode(
						db,
						email,
						hashEmailVerificationCode(email, code),
						new Date(Date.now() + EMAIL_VERIFICATION_CODE_TTL_MS)
					);
					void sendEmailVerificationCodeEmail(email, code).catch(error => {
						console.error('Failed to send email verification code', error);
					});
				}

				return { message: EMAIL_VERIFICATION_SENT_MESSAGE };
			}
		);
	}
} satisfies ApiHandler;
