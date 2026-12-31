import nodemailer from 'nodemailer';
import { getConfBoolean, getConfNumber, getConfString } from '../../config/getter.ts';

function createMailTransport() {
	const port = getConfNumber('SMTP_PORT');
	const useTls = getConfBoolean('SMTP_TLS');
	const username = getConfString('SMTP_USERNAME');
	return nodemailer.createTransport({
		host: getConfString('SMTP_HOST'),
		port,
		secure: useTls && port === 465,
		requireTLS: useTls && port !== 465,
		auth: username ? { user: username, pass: getConfString('SMTP_PASSWORD') } : undefined
	});
}

function getMailSender() {
	return {
		name: getConfString('EMAIL_FROM_NAME'),
		address: getConfString('EMAIL_FROM_EMAIL')
	};
}

export async function sendPasswordResetCodeEmail(to: string, code: string) {
	const appName = getConfString('APP_NAME') || 'Snowmelt';
	const transport = createMailTransport();

	await transport.sendMail({
		from: getMailSender(),
		to,
		subject: `${appName} 密码重置验证码`,
		text: `你好，\n\n你正在重置 ${appName} 账号密码，验证码是：${code}\n\n验证码 15 分钟内有效。如果这不是你本人的操作，请忽略这封邮件。\n`
	});
}

export async function sendEmailVerificationCodeEmail(to: string, code: string) {
	const appName = getConfString('APP_NAME') || 'Snowmelt';
	const transport = createMailTransport();

	await transport.sendMail({
		from: getMailSender(),
		to,
		subject: `${appName} 邮箱验证验证码`,
		text: `你好，\n\n你正在注册 ${appName} 账号，验证码是：${code}\n\n验证码 15 分钟内有效。如果这不是你本人的操作，请忽略这封邮件。\n`
	});
}
