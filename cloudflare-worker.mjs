import {googleAuth} from './google-auth.mjs';
import {authStorage} from './auth-storage.mjs';
import site from './dist/server/index.js';
import {writeAccount} from './accounts.mjs';

export default {
  async fetch(request, env) {
    env = {...env, BUCKET:authStorage(env.BUCKET,env.AUTH_DB)};
    // Public Workers requests do not carry trusted ChatGPT identity headers.
    const headers = new Headers(request.headers);
    headers.delete('oai-authenticated-user-id');
    headers.delete('oai-authenticated-user-email');
    const forwarded = new Request(request, {headers});

    // Initialize the first administrator once. Later account edits take precedence.
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/api/login' && env.FORMWORK_ADMIN_PASSWORD) {
      const username = 'admin';
      if (!await env.BUCKET.get('accounts/' + username)) {
        const error = await writeAccount(env.BUCKET, {
          username, password: env.FORMWORK_ADMIN_PASSWORD, role: 'admin', create: true,
        });
        if (error && !await env.BUCKET.get('accounts/' + username)) {
          return new Response('Administrator setup is incomplete', {status: 503});
        }
      }
    }
    const auth = await googleAuth(forwarded, env);
    if (auth) return auth;
    return site.fetch(forwarded, env);
  },
  scheduled(event, env, ctx) {
    return site.scheduled(event, env, ctx);
  },
};
