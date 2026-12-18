import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { createRouter } from './shared/lib/firestore-api.mjs';

initializeApp();
const router = createRouter({ db: getFirestore(), auth: getAuth(), Timestamp, FieldValue });

export const auctionApi = onRequest({
  region: 'us-central1', maxInstances: 6, memory: '256MiB',
}, async (incoming, outgoing) => {
  try {
    const body = ['GET', 'HEAD'].includes(incoming.method) ? undefined : incoming.rawBody;
    const request = new Request(`https://firebase.internal${incoming.originalUrl}`, {
      method: incoming.method, headers: incoming.headers, body,
    });
    const response = await router(request);
    outgoing.status(response.status);
    response.headers.forEach((value, key) => outgoing.set(key, value));
    outgoing.send(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('Auction API error', error.code ?? error.name, error.message);
    outgoing.set('Cache-Control', 'no-store').status(503).json({ error: 'Serviço indisponível. Tente novamente.' });
  }
});
