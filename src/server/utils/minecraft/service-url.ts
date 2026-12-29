import { getConfString } from '../../config/getter.ts';

interface ServiceEndpoint {
	defaultUrl: string;
	overrideKey: string;
}

const SERVICES = {
	sessionserver: {
		defaultUrl: 'https://sessionserver.mojang.com',
		overrideKey: 'MOJANG_SESSIONSERVER_OVERRIDE'
	},
	minecraftServices: {
		defaultUrl: 'https://api.minecraftservices.com',
		overrideKey: 'MOJANG_MINECRAFTSERVICES_OVERRIDE'
	},
	api: {
		defaultUrl: 'https://api.mojang.com',
		overrideKey: 'MOJANG_API_OVERRIDE'
	},
	mineskin: {
		defaultUrl: 'https://api.mineskin.org',
		overrideKey: 'MINESKIN_API_OVERRIDE'
	}
} as const satisfies Record<string, ServiceEndpoint>;

export type MinecraftServiceName = keyof typeof SERVICES;

export function resolveMinecraftServiceUrl(service: MinecraftServiceName, path: string): string {
	const { defaultUrl, overrideKey } = SERVICES[service];
	const override = getConfString(overrideKey).trim();
	const baseUrl = (override || defaultUrl).replace(/\/+$/, '');

	return `${baseUrl}/${path.replace(/^\/+/, '')}`;
}
