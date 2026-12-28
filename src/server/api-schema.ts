import { S } from 'fluent-json-schema';

// yggdrasil/authserver
export const authenticateBodySchema = S.object()
	.prop('username', S.string().format('email').required())
	.prop('password', S.string().required())
	.prop('clientToken', S.string())
	.prop('requestUser', S.boolean())
	.prop('agent', S.object().prop('name', S.string()).prop('version', S.integer()));

export const refreshBodySchema = S.object()
	.prop('accessToken', S.string().required())
	.prop('clientToken', S.string())
	.prop('requestUser', S.boolean())
	.prop(
		'selectedProfile',
		S.object()
			.prop('id', S.string().required())
			.prop('name', S.string().required())
			.prop(
				'properties',
				S.array().items(
					S.object()
						.prop('name', S.string().required())
						.prop('value', S.string().required())
						.prop('signature', S.string())
				)
			)
	);

export const validateBodySchema = S.object().prop('accessToken', S.string().required()).prop('clientToken', S.string());

export const invalidateBodySchema = S.object()
	.prop('accessToken', S.string().required())
	.prop('clientToken', S.string()); // clientToken is completely useless, but is kept as referenced in doc

export const signoutBodySchema = S.object()
	.prop('username', S.string().format('email').required())
	.prop('password', S.string().required());

// yggdrasil/sessionserver
export const joinBodySchema = S.object()
	.prop('accessToken', S.string().required())
	.prop(
		'selectedProfile',
		S.string()
			.pattern(/^[0-9a-f]{32}$/g)
			.required()
	)
	.prop('serverId', S.string().required());

export const hasJoinedQuerySchema = S.object()
	.prop('username', S.string().required())
	.prop('serverId', S.string().required())
	.prop('ip', S.string()); // same

export const singleProfileParamsSchema = S.object().prop(
	'uuid',
	S.string()
		.pattern(/^[0-9a-f]{32}$/g)
		.required()
);

// yggdrasil/api
export const skinParamsSchema = S.object().prop(
	'sha',
	S.string()
		.pattern(/^[a-f0-9]{64}$/g)
		.required()
);

export const profilesBodySchema = S.array().items(S.string().minLength(1)).minItems(1).maxItems(10);

export const userProfileParamsSchema = S.object().prop(
	'uuid',
	S.string()
		.pattern(/^[0-9a-f]{32}$/g)
		.required()
);

// site account APIs
export const setupBodySchema = S.object()
	.prop('email', S.string().format('email').maxLength(255).required())
	.prop('password', S.string().minLength(1).required())
	.prop('appName', S.string().minLength(1).maxLength(100).required())
	.prop('appUrl', S.string().minLength(1).maxLength(500).required())
	.prop('faviconDataUrl', S.string().maxLength(2_000_000))
	.prop('removeFavicon', S.boolean())
	.prop('selfRegistrationAllowed', S.boolean().required())
	.prop('selfRegistrationEmailSuffixes', S.string().maxLength(1000).required())
	.prop('smtpHost', S.string().minLength(1).maxLength(255).required())
	.prop('smtpPort', S.string().pattern(/^\d{1,5}$/).required())
	.prop('smtpTls', S.boolean().required())
	.prop('smtpUsername', S.string().maxLength(500).required())
	.prop('smtpPassword', S.string().maxLength(500).required())
	.prop('emailFromName', S.string().minLength(1).maxLength(255).required())
	.prop('emailFromEmail', S.string().format('email').maxLength(255).required())
	.prop('mojangFallbackEnabled', S.boolean().required())
	.prop('mojangFallbackCopyUuid', S.boolean().required())
	.prop('mojangFallbackRememberUuid', S.boolean().required())
	.prop('mineskinApiKey', S.string().maxLength(500).required())
	.prop('pgHost', S.string().minLength(1).maxLength(255).required())
	.prop('pgPort', S.string().pattern(/^\d{1,5}$/).required())
	.prop('pgUsername', S.string().minLength(1).maxLength(255).required())
	.prop('pgPassword', S.string().maxLength(500).required())
	.prop('pgDatabase', S.string().minLength(1).maxLength(255).required());

export const loginBodySchema = S.object()
	.prop('email', S.string().format('email').maxLength(255).required())
	.prop('password', S.string().minLength(1).required());

export const forgotPasswordBodySchema = S.object().prop(
	'email',
	S.string().format('email').maxLength(255).required()
);

export const resetPasswordBodySchema = S.object()
	.prop('email', S.string().format('email').maxLength(255).required())
	.prop('code', S.string().minLength(1).maxLength(8).required())
	.prop('newPassword', S.string().minLength(1).required());

export const registerBodySchema = S.object()
	.prop('email', S.string().format('email').maxLength(255).required())
	.prop('password', S.string().minLength(1).required());

export const updateProfileNameBodySchema = S.object().prop(
	'name',
	S.string()
		.pattern(/^[A-Za-z0-9_]{3,16}$/)
		.required()
);

export const changePasswordBodySchema = S.object()
	.prop('currentPassword', S.string().required())
	.prop('newPassword', S.string().minLength(1).required());

export const forceChangePasswordBodySchema = S.object()
	.prop('newPassword', S.string().minLength(1).required());

export const deletionRequestBodySchema = S.object()
	.prop('password', S.string().minLength(1).required());

export const adminUsersQuerySchema = S.object()
	.prop('page', S.integer().minimum(1).default(1))
	.prop('pageSize', S.integer().minimum(1).maximum(100).default(20))
	.prop('sort', S.string().enum(['uid', 'player', 'uuid', 'status', 'created']).default('uid'))
	.prop('order', S.string().enum(['asc', 'desc']).default('desc'))
	.prop('query', S.string().maxLength(255))
	.prop('filter', S.string().enum(['all', 'deletion', 'admin', 'suspended', 'normal']).default('all'));

export const adminUserParamsSchema = S.object().prop('email', S.string().minLength(1).maxLength(255).required());

export const adminCreateUserBodySchema = S.object()
	.prop('email', S.string().format('email').maxLength(255).required())
	.prop('profileName', S.string().maxLength(16));

export const adminUpdateUserBodySchema = S.object()
	.prop('profileName', S.string().maxLength(16))
	.prop('password', S.string().minLength(1))
	.prop('isAdmin', S.boolean())
	.prop('suspended', S.boolean())
	.prop('dismissDeletionRequest', S.boolean());

export const adminSettingsBodySchema = S.object()
	.prop('appName', S.string().minLength(1).maxLength(100).required())
	.prop('appUrl', S.string().minLength(1).maxLength(500).required())
	.prop('faviconDataUrl', S.string().maxLength(2_000_000))
	.prop('removeFavicon', S.boolean())
	.prop('selfRegistrationAllowed', S.boolean().required())
	.prop('selfRegistrationEmailSuffixes', S.string().maxLength(1000).required())
	.prop('smtpHost', S.string().minLength(1).maxLength(255).required())
	.prop('smtpPort', S.string().pattern(/^\d{1,5}$/).required())
	.prop('smtpTls', S.boolean().required())
	.prop('smtpUsername', S.string().maxLength(500).required())
	.prop('smtpPassword', S.string().maxLength(500).required())
	.prop('emailFromName', S.string().minLength(1).maxLength(255).required())
	.prop('emailFromEmail', S.string().format('email').maxLength(255).required())
	.prop('mojangFallbackEnabled', S.boolean().required())
	.prop('mojangFallbackCopyUuid', S.boolean().required())
	.prop('mojangFallbackRememberUuid', S.boolean().required())
	.prop('mineskinApiKey', S.string().maxLength(500).required())
	.prop('trustProxy', S.boolean().required())
	.prop('selfSkinChangeAllowed', S.boolean().required())
	.prop('selfNameChangeAllowed', S.boolean().required())
	.prop('selfNameChangeInterval', S.string().minLength(1).maxLength(100).required())
	.prop('selfNameChangeAllowDuplicate', S.boolean().required())
	.prop('selfDataDeletionRequestAllowed', S.boolean().required());

export const accessStateBodySchema = S.object().prop('enabled', S.boolean().required());

export const accessEntryBodySchema = S.object()
	.prop('playerType', S.string().minLength(1).maxLength(16).required())
	.prop('identifier', S.string().minLength(1).maxLength(255).required());
