# Publicar no Vercel (com Firebase no plano Spark)

O site (`public/`) e a API (`api/[...path].mjs`) ficam no Vercel. O Firebase continua só para
login Google (Authentication) e salas/perfis (Firestore), ambos disponíveis no plano Spark.

## 1. Firebase (console)
1. **Firestore:** crie o banco (modo produção). As regras de `firestore.rules` já bloqueiam o acesso direto do navegador.
2. **Authentication → Método de login:** ative o Google.
3. **Authentication → Configurações → Domínios autorizados:** adicione o domínio do Vercel (`seu-projeto.vercel.app`).
4. **Configurações do projeto → Contas de serviço → Gerar nova chave privada:** baixa um JSON. É um segredo: não commite.
5. **Configurações do projeto → Seus apps → app Web:** copie o objeto `firebaseConfig` (apiKey, authDomain, projectId, appId...).

## 2. Vercel (Environment Variables do projeto)
| Nome | Valor |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | conteúdo inteiro do JSON da chave de serviço |
| `FIREBASE_WEB_CONFIG` | `firebaseConfig` como JSON, ex.: `{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}` |

Preset **Other**; o `vercel.json` já define a pasta `public` e desliga o build.

## 3. Como funciona
- `/api/rooms`, `/api/ranking`, `/api/profile`: `lib/firestore-api.mjs` (mesma lógica da Cloud Function).
- `/api/firebase-config`: entrega `FIREBASE_WEB_CONFIG` ao navegador (no Firebase Hosting isso vem de `/__/firebase/init.json`).
- Sem as variáveis, o site funciona só no modo contra bots.
