import type { FromSchema, JSONSchema } from 'json-schema-to-ts';

// yggdrasil/authserver
export const authenticateBodySchema = {
	type: 'object',
	properties: {
		username: { type: 'string', format: 'email', maxLength: 255 },
		password: { type: 'string', maxLength: 256 },
		clientToken: { type: 'string', maxLength: 255 },
		requestUser: { type: 'boolean' },
		agent: {
			type: 'object',
			properties: {
				name: { type: 'string' },
				version: { type: 'integer' }
			}
		}
	},
	required: ['username', 'password']
} as const satisfies JSONSchema;

export type AuthenticateBody = FromSchema<typeof authenticateBodySchema>;

export const refreshBodySchema = {
	type: 'object',
	properties: {
		accessToken: { type: 'string', maxLength: 255 },
		clientToken: { type: 'string', maxLength: 255 },
		requestUser: { type: 'boolean' },
		selectedProfile: {
			type: 'object',
			properties: {
				id: { type: 'string' },
				name: { type: 'string' },
				properties: {
					type: 'array',
					items: {
						type: 'object',
						properties: {
							name: { type: 'string' },
							value: { type: 'string' },
							signature: { type: 'string' }
						},
						required: ['name', 'value']
					}
				}
			},
			required: ['id', 'name']
		}
	},
	required: ['accessToken']
} as const satisfies JSONSchema;

export type RefreshBody = FromSchema<typeof refreshBodySchema>;

export const validateBodySchema = {
	type: 'object',
	properties: {
		accessToken: { type: 'string', maxLength: 255 },
		clientToken: { type: 'string', maxLength: 255 }
	},
	required: ['accessToken']
} as const satisfies JSONSchema;

export type ValidateBody = FromSchema<typeof validateBodySchema>;

export const invalidateBodySchema = {
	type: 'object',
	properties: {
		accessToken: { type: 'string', maxLength: 255 },
		clientToken: { type: 'string', maxLength: 255 }
	},
	required: ['accessToken']
} as const satisfies JSONSchema;

export type InvalidateBody = FromSchema<typeof invalidateBodySchema>;

export const signoutBodySchema = {
	type: 'object',
	properties: {
		username: { type: 'string', format: 'email', maxLength: 255 },
		password: { type: 'string', maxLength: 256 }
	},
	required: ['username', 'password']
} as const satisfies JSONSchema;

export type SignoutBody = FromSchema<typeof signoutBodySchema>;

// yggdrasil/sessionserver
export const joinBodySchema = {
	type: 'object',
	properties: {
		accessToken: { type: 'string', maxLength: 255 },
		selectedProfile: { type: 'string', pattern: '^[0-9a-f]{32}$' },
		serverId: { type: 'string', maxLength: 255 }
	},
	required: ['accessToken', 'selectedProfile', 'serverId']
} as const satisfies JSONSchema;

export type JoinBody = FromSchema<typeof joinBodySchema>;

export const hasJoinedQuerySchema = {
	type: 'object',
	properties: {
		username: { type: 'string', maxLength: 255 },
		serverId: { type: 'string', maxLength: 255 },
		ip: { type: 'string', maxLength: 64 }
	},
	required: ['username', 'serverId']
} as const satisfies JSONSchema;

export type HasJoinedQuery = FromSchema<typeof hasJoinedQuerySchema>;

export const singleProfileParamsSchema = {
	type: 'object',
	properties: {
		uuid: { type: 'string', pattern: '^[0-9a-f]{32}$' }
	},
	required: ['uuid']
} as const satisfies JSONSchema;

export type SingleProfileParams = FromSchema<typeof singleProfileParamsSchema>;

// yggdrasil/api
export const skinParamsSchema = {
	type: 'object',
	properties: {
		sha: { type: 'string', pattern: '^[a-f0-9]{64}$' }
	},
	required: ['sha']
} as const satisfies JSONSchema;

export type SkinParams = FromSchema<typeof skinParamsSchema>;

export const profilesBodySchema = {
	type: 'array',
	items: { type: 'string', minLength: 1, maxLength: 16 },
	minItems: 1,
	maxItems: 10
} as const satisfies JSONSchema;

export type ProfilesBody = FromSchema<typeof profilesBodySchema>;

export const userProfileParamsSchema = {
	type: 'object',
	properties: {
		uuid: { type: 'string', pattern: '^[0-9a-f]{32}$' }
	},
	required: ['uuid']
} as const satisfies JSONSchema;

export type UserProfileParams = FromSchema<typeof userProfileParamsSchema>;

// site account APIs
const siteCoreProperties = {
	appName: { type: 'string', minLength: 1, maxLength: 100 },
	appUrl: { type: 'string', minLength: 1, maxLength: 500 },
	faviconDataUrl: { type: 'string', maxLength: 2_000_000 },
	removeFavicon: { type: 'boolean' },
	selfRegistrationAllowed: { type: 'boolean' },
	selfRegistrationEmailSuffixes: { type: 'string', maxLength: 1000 },
	smtpHost: { type: 'string', minLength: 1, maxLength: 255 },
	smtpPort: { type: 'string', pattern: '^\\d{1,5}$' },
	smtpTls: { type: 'boolean' },
	smtpUsername: { type: 'string', maxLength: 500 },
	smtpPassword: { type: 'string', maxLength: 500 },
	emailFromName: { type: 'string', minLength: 1, maxLength: 255 },
	emailFromEmail: { type: 'string', format: 'email', maxLength: 255 },
	mojangFallbackEnabled: { type: 'boolean' },
	mojangFallbackCopyUuid: { type: 'boolean' },
	mojangFallbackRememberUuid: { type: 'boolean' },
	mineskinApiKey: { type: 'string', maxLength: 500 },
	mojangSessionserverOverride: { type: 'string', maxLength: 500 },
	mojangMinecraftServicesOverride: { type: 'string', maxLength: 500 },
	mojangApiOverride: { type: 'string', maxLength: 500 },
	mineskinApiOverride: { type: 'string', maxLength: 500 }
} as const satisfies Record<string, JSONSchema>;

const siteCoreRequired = [
	'appName',
	'appUrl',
	'selfRegistrationAllowed',
	'selfRegistrationEmailSuffixes',
	'smtpHost',
	'smtpPort',
	'smtpTls',
	'smtpUsername',
	'smtpPassword',
	'emailFromName',
	'emailFromEmail',
	'mojangFallbackEnabled',
	'mojangFallbackCopyUuid',
	'mojangFallbackRememberUuid',
	'mineskinApiKey',
	'mojangSessionserverOverride',
	'mojangMinecraftServicesOverride',
	'mojangApiOverride',
	'mineskinApiOverride'
] as const;

export const setupBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 },
		password: { type: 'string', minLength: 8, maxLength: 256 },
		...siteCoreProperties,
		pgHost: { type: 'string', minLength: 1, maxLength: 255 },
		pgPort: { type: 'string', pattern: '^\\d{1,5}$' },
		pgUsername: { type: 'string', minLength: 1, maxLength: 255 },
		pgPassword: { type: 'string', maxLength: 500 },
		pgDatabase: { type: 'string', minLength: 1, maxLength: 255 }
	},
	required: [
		'email',
		'password',
		...siteCoreRequired,
		'pgHost',
		'pgPort',
		'pgUsername',
		'pgPassword',
		'pgDatabase'
	]
} as const satisfies JSONSchema;

export type SetupBody = FromSchema<typeof setupBodySchema>;

export const loginBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 },
		password: { type: 'string', minLength: 1, maxLength: 256 }
	},
	required: ['email', 'password']
} as const satisfies JSONSchema;

export type LoginBody = FromSchema<typeof loginBodySchema>;

export const forgotPasswordBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 }
	},
	required: ['email']
} as const satisfies JSONSchema;

export type ForgotPasswordBody = FromSchema<typeof forgotPasswordBodySchema>;

export const resetPasswordBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 },
		code: { type: 'string', minLength: 1, maxLength: 8 },
		newPassword: { type: 'string', minLength: 8, maxLength: 256 }
	},
	required: ['email', 'code', 'newPassword']
} as const satisfies JSONSchema;

export type ResetPasswordBody = FromSchema<typeof resetPasswordBodySchema>;

export const registerBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 },
		password: { type: 'string', minLength: 8, maxLength: 256 }
	},
	required: ['email', 'password']
} as const satisfies JSONSchema;

export type RegisterBody = FromSchema<typeof registerBodySchema>;

export const verifyEmailBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 },
		code: { type: 'string', minLength: 1, maxLength: 8 }
	},
	required: ['email', 'code']
} as const satisfies JSONSchema;

export type VerifyEmailBody = FromSchema<typeof verifyEmailBodySchema>;

export const resendVerificationBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 }
	},
	required: ['email']
} as const satisfies JSONSchema;

export type ResendVerificationBody = FromSchema<typeof resendVerificationBodySchema>;

export const updateProfileNameBodySchema = {
	type: 'object',
	properties: {
		name: { type: 'string', pattern: '^[A-Za-z0-9_]{3,16}$' }
	},
	required: ['name']
} as const satisfies JSONSchema;

export type ProfileNameBody = FromSchema<typeof updateProfileNameBodySchema>;

export const changePasswordBodySchema = {
	type: 'object',
	properties: {
		currentPassword: { type: 'string', minLength: 1, maxLength: 256 },
		newPassword: { type: 'string', minLength: 8, maxLength: 256 }
	},
	required: ['currentPassword', 'newPassword']
} as const satisfies JSONSchema;

export type ChangePasswordBody = FromSchema<typeof changePasswordBodySchema>;

export const forceChangePasswordBodySchema = {
	type: 'object',
	properties: {
		newPassword: { type: 'string', minLength: 8, maxLength: 256 }
	},
	required: ['newPassword']
} as const satisfies JSONSchema;

export type ForceChangePasswordBody = FromSchema<typeof forceChangePasswordBodySchema>;

export const deletionRequestBodySchema = {
	type: 'object',
	properties: {
		password: { type: 'string', minLength: 1, maxLength: 256 }
	},
	required: ['password']
} as const satisfies JSONSchema;

export type DeletionRequestBody = FromSchema<typeof deletionRequestBodySchema>;

export const adminUsersQuerySchema = {
	type: 'object',
	properties: {
		page: { type: 'integer', minimum: 1, default: 1 },
		pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
		sort: {
			type: 'string',
			enum: ['uid', 'player', 'uuid', 'status', 'created'],
			default: 'uid'
		},
		order: {
			type: 'string',
			enum: ['asc', 'desc'],
			default: 'desc'
		},
		query: { type: 'string', maxLength: 255 },
		filter: {
			type: 'string',
			enum: ['all', 'deletion', 'admin', 'suspended', 'normal'],
			default: 'all'
		}
	}
} as const satisfies JSONSchema;

export type AdminUsersQuery = FromSchema<typeof adminUsersQuerySchema>;

export const adminUserParamsSchema = {
	type: 'object',
	properties: {
		email: { type: 'string', minLength: 1, maxLength: 255 }
	},
	required: ['email']
} as const satisfies JSONSchema;

export type AdminUserParams = FromSchema<typeof adminUserParamsSchema>;

export const adminCreateUserBodySchema = {
	type: 'object',
	properties: {
		email: { type: 'string', format: 'email', maxLength: 255 },
		profileName: { type: 'string', maxLength: 16 }
	},
	required: ['email']
} as const satisfies JSONSchema;

export type AdminCreateUserBody = FromSchema<typeof adminCreateUserBodySchema>;

export const adminUpdateUserBodySchema = {
	type: 'object',
	properties: {
		profileName: { type: 'string', maxLength: 16 },
		password: { type: 'string', minLength: 8, maxLength: 256 },
		isAdmin: { type: 'boolean' },
		suspended: { type: 'boolean' },
		dismissDeletionRequest: { type: 'boolean' }
	}
} as const satisfies JSONSchema;

export type AdminUpdateUserBody = FromSchema<typeof adminUpdateUserBodySchema>;

export const adminSettingsBodySchema = {
	type: 'object',
	properties: {
		...siteCoreProperties,
		trustProxy: { type: 'boolean' },
		selfSkinChangeAllowed: { type: 'boolean' },
		selfNameChangeAllowed: { type: 'boolean' },
		selfNameChangeInterval: { type: 'string', minLength: 1, maxLength: 100 },
		selfNameChangeAllowDuplicate: { type: 'boolean' },
		selfDataDeletionRequestAllowed: { type: 'boolean' }
	},
	required: [
		...siteCoreRequired,
		'trustProxy',
		'selfSkinChangeAllowed',
		'selfNameChangeAllowed',
		'selfNameChangeInterval',
		'selfNameChangeAllowDuplicate',
		'selfDataDeletionRequestAllowed'
	]
} as const satisfies JSONSchema;

export type AdminSettingsBody = FromSchema<typeof adminSettingsBodySchema>;

export const accessListParamsSchema = {
	type: 'object',
	properties: {
		type: { type: 'string' }
	},
	required: ['type']
} as const satisfies JSONSchema;

export type AccessListParams = FromSchema<typeof accessListParamsSchema>;

export const accessEntryParamsSchema = {
	type: 'object',
	properties: {
		type: { type: 'string' },
		id: { type: 'string', minLength: 1 }
	},
	required: ['type', 'id']
} as const satisfies JSONSchema;

export type AccessEntryParams = FromSchema<typeof accessEntryParamsSchema>;

export const accessStateBodySchema = {
	type: 'object',
	properties: {
		enabled: { type: 'boolean' }
	},
	required: ['enabled']
} as const satisfies JSONSchema;

export type AccessStateBody = FromSchema<typeof accessStateBodySchema>;

export const accessEntryBodySchema = {
	type: 'object',
	properties: {
		playerType: { type: 'string', minLength: 1, maxLength: 16 },
		identifier: { type: 'string', minLength: 1, maxLength: 255 }
	},
	required: ['playerType', 'identifier']
} as const satisfies JSONSchema;

export type AccessEntryBody = FromSchema<typeof accessEntryBodySchema>;
