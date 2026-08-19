# Deploying DependencyZero on Railway

This repository is prepared to run **both the frontend and backend in one Railway service**. Railway runs `pnpm run build`, which builds the Vite client and bundles the Express/tRPC server. It then runs `pnpm start`; the production Express server serves the built client from `dist/public` and the API from `/api/trpc` on Railway’s injected `PORT`.

## What to push

Push the repository root exactly as packaged. Keep `railway.json`, `package.json`, `pnpm-lock.yaml`, `patches/`, `client/`, `server/`, `shared/`, `drizzle/`, and `scripts/`. Do not push `.env` files, `node_modules/`, build output, local screenshots, or video assets.

## Railway steps

1. Create a new Railway project and add a **MySQL** service. Copy its connection string into the web-service variable `DATABASE_URL`.
2. Create a service from the GitHub repository you pushed. Railway reads `railway.json` automatically.
3. In **Variables**, add `DATABASE_URL` and a newly generated `JWT_SECRET`. Use `.env.railway.example` as the variable checklist; never commit actual secret values.
4. Build the schema against the Railway MySQL database before using the application. Run the project migration workflow from a controlled environment that has the Railway `DATABASE_URL`, then verify tables are present. Do not run destructive SQL against an existing database.
5. Deploy. Railway will run the defined build command and start a single Node service that serves the UI and backend together.
6. Open the generated Railway domain and run the smoke flow: control center → findings → finding detail → audit verification. Upload the supported two-file fixture ZIP to validate ingestion.

## Runtime contract

| Concern | Railway-ready behavior |
| --- | --- |
| Frontend | Built by Vite during `pnpm run build`, then served by Express from `dist/public`. |
| Backend | Bundled as `dist/index.js` and started with `pnpm start`. |
| Port | Reads `process.env.PORT`; Railway supplies this automatically. |
| Database | Requires a reachable MySQL/TiDB-compatible `DATABASE_URL`; database data is not included in this ZIP. |
| Secrets | Supplied in Railway Variables; no production secret is hardcoded or packaged. |
| Health check | Railway requests `/` and restarts the service on a deployment failure. |
| AI advisor | The deterministic schema-bounded fallback remains available. Forge-backed AI requires separately supplied compatible credentials. |

## Important limitations

The working product demo remains truthful after migration: it parses supported npm manifests and lockfiles as data only, does not execute repository code, labels incomplete new-ingestion evidence as `UNKNOWN`, and represents pull-request delivery as simulated. The Manus-managed database and built-in Forge credentials do not move automatically to Railway; provision a separate MySQL database and set Railway variables before deploying.

## Expected Railway build and start commands

```text
Build: corepack enable && pnpm install --frozen-lockfile && pnpm run build
Start: pnpm start
```

If a build fails, inspect the Railway build log first. The likely causes are a missing `DATABASE_URL` during a database-dependent action, an absent `patches/` directory, a changed Node/pnpm version, or an unconfigured environment variable. The packaged project requires Node 22 and uses the pnpm version pinned in `package.json`.
