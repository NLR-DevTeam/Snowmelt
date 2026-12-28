import { signaturePubKeyStr } from '../../../data.ts';
import type { ApiHandler } from '../../../types.ts';

export default {
	fastifyRegistrar: app => {
		app.get('/yggdrasil/minecraftservices/publickeys', () => {
			return {
				profilePropertyKeys: [
					{
						publicKey: signaturePubKeyStr
					}
				],
				playerCertificateKeys: [
					{
						publicKey: signaturePubKeyStr
					}
				]
			};
		});
	}
} satisfies ApiHandler;
