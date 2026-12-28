import type fastify from 'fastify';

export interface ApiHandler {
	fastifyRegistrar: (app: fastify.FastifyInstance) => void;
	privillege?: 'admin' | 'user';
}

export interface GameProfile {
	id: string;
	name: string;
	properties: GameProfileProperty[];
}

export interface GameProfileProperty {
	name: string;
	value: string;
	signature?: string;
}

export interface ProfileDetail {
	name: string;
	id: string;
}
