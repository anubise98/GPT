# Store authentication on Cloudflare

The storefront remains public. `/admin` and `/manage` accept:

- The verified Google account in `GOOGLE_OWNER_EMAIL`, with owner rights.
- Local usernames/passwords created by an authenticated administrator in Users.

The deployed build no longer accepts ChatGPT identity headers. Old ChatGPT permissions are retained in historical data but cannot authorize access.

## Storage

`AUTH_DB` is Cloudflare D1. `migrations/0001_auth.sql` creates authentication storage. Local passwords are salted PBKDF2-SHA256 hashes (100,000 iterations for Workers Web Crypto compatibility), never plaintext. Password/role changes invalidate existing local sessions. Google sessions are checked against the configured owner on every authenticated request. Catalog, media, trash and audit records remain in the existing `BUCKET` R2 bucket.

Apply the database migration before deploying:

```sh
npx wrangler d1 migrations apply shirt-uniform-auth --remote
node build.mjs
node --test
```

If a destination already has R2 local accounts, migrate their complete hashed account records privately into D1 before switching. Do not import sessions or put records in Git. This installation checked the destination R2 `accounts/` prefix: no existing local accounts.

## Google configuration

Create a Google OAuth Web application in the owner's Google Cloud project. Use only `openid email` scopes. It does not access Gmail messages. For an external testing app, add the owner's address as a test user if required by Google.

Authorized redirect URI:

```text
https://shirt-uniform.iamreminder-bas.workers.dev/auth/google/callback
```

Set `AUTH_ORIGIN` to the exact HTTPS origin without a trailing slash, and `GOOGLE_OWNER_EMAIL` to the owner's email. Store the OAuth values with Cloudflare secrets (enter at the prompt, never as shell arguments):

```sh
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

Do not commit the downloaded OAuth JSON, secrets, D1 exports, passwords, or session cookies. No Google access/refresh tokens are stored. Google sign-in is disabled until all configuration is present. The server validates signatures, issuer, audience, expiry, verified email, nonce, browser-bound state, PKCE and callback origin. Only the configured owner can sign in with Google.

After sign-in, open Users to create local administrator accounts. Existing local account passwords can be changed by another administrator; a blank password keeps the existing password. A viewer has no admin access. A bootstrap admin using the existing `FORMWORK_ADMIN_PASSWORD` secret is supported for recovery; remove the secret after setup.

When changing domain, add the new exact callback URL to Google first, update `AUTH_ORIGIN`, and deploy. Users sign in again on the new domain. Test Google login, non-owner rejection, local login, account management and logout before retiring the old domain.

Reference: https://developers.google.com/identity/openid-connect/openid-connect
