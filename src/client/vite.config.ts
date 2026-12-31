import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const cleanPageRoutes: Record<string, string> = {
	'/login': '/pages/login.html',
	'/register': '/pages/login.html',
	'/verify-email': '/pages/verify-email.html',
	'/forgot-password': '/pages/forgot-password.html',
	'/setup': '/pages/setup.html',
	'/account': '/pages/account.html',
	'/admin': '/pages/admin.html'
};

function rewriteCleanPageRoute(req: IncomingMessage, _res: ServerResponse, next: () => void) {
	const url = req.url;
	if (!url) {
		next();
		return;
	}

	const queryIndex = url.indexOf('?');
	const pathname = queryIndex === -1 ? url : url.slice(0, queryIndex);
	const target = cleanPageRoutes[pathname];
	if (target) {
		req.url = queryIndex === -1 ? target : `${target}${url.slice(queryIndex)}`;
	}

	next();
}

function cleanPageRoutesPlugin(): Plugin {
	return {
		name: 'snowmelt-clean-page-routes',
		configureServer(server) {
			server.middlewares.use(rewriteCleanPageRoute);
		},
		configurePreviewServer(server) {
			server.middlewares.use(rewriteCleanPageRoute);
		}
	};
}

export default defineConfig({
	plugins: [cleanPageRoutesPlugin()],
	build: {
		outDir: resolve(import.meta.dirname, '../../public'),
		emptyOutDir: true,
		rollupOptions: {
			input: {
				main: resolve(import.meta.dirname, 'index.html'),
				login: resolve(import.meta.dirname, 'pages/login.html'),
				verifyEmail: resolve(import.meta.dirname, 'pages/verify-email.html'),
				forgotPassword: resolve(import.meta.dirname, 'pages/forgot-password.html'),
				setup: resolve(import.meta.dirname, 'pages/setup.html'),
				account: resolve(import.meta.dirname, 'pages/account.html'),
				admin: resolve(import.meta.dirname, 'pages/admin.html')
			}
		}
	},
	server: {
		proxy: {
			'/api': 'http://localhost:10888'
		}
	}
});
