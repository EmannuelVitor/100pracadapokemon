// Função do Vercel: todas as rotas /api/* do jogo. Variáveis de ambiente necessárias:
//   FIREBASE_SERVICE_ACCOUNT  JSON da chave de serviço do Firebase (segredo).
//   FIREBASE_WEB_CONFIG       JSON da configuração web do Firebase (apiKey, authDomain, ...).
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { fail, json } from '../api.mjs';
import { createRouter } from '../lib/firestore-api.mjs';

let router;
function getRouter() {
  if (!router) {
    const app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
    router = createRouter({ db: getFirestore(app), auth: getAuth(app), Timestamp, FieldValue });
  }
  return router;
}

async function handle(request) {
  try {
    if (new URL(request.url).pathname === '/api/firebase-config') {
      return process.env.FIREBASE_WEB_CONFIG ? json(JSON.parse(process.env.FIREBASE_WEB_CONFIG)) : fail('Firebase não configurado.', 404);
    }
    return await getRouter()(request);
  } catch (error) {
    console.error('Auction API error', error.code ?? error.name, error.message);
    return fail('Serviço indisponível. Tente novamente.', 503);
  }
}

export const GET = handle;
export const POST = handle;
