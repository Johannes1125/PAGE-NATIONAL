# PAGE National API

Copy [.env.example](.env.example) to `.env` and supply the development database URL. Run `npm ci` here to install dependencies and generate Prisma Client. Start the API with `npm run start:dev` or use the [root launcher](../README.md).

The default port is 8000 and all routes use the `/api` prefix. Set `FRONTEND_URL` to the website origin. For uploads, configure Supabase and Cloudinary using the server-only variables in the template.

## Database setup

[The Prisma schema](prisma/schema.prisma) defines the models and the [migration history](prisma/migrations/) initializes them. From `backend-nest`, set `DATABASE_URL` to the intended PostgreSQL database, then run `npx prisma migrate deploy`.

For an existing database, take a backup, check `npx prisma migrate status`, and test the deployment on a recent copy. The `20261220000000_reconcile_schema_drift` migration adds missing membership, notification, archive, officer, SEC, and BIR schema changes. It supports databases with tracked migrations where an earlier `db push` already applied some or all of those changes. Existing archive statuses are kept. Rows that receive a new status column start as `active`.

If an existing database was initialized only with `db push`, establish its [Prisma migration baseline](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining) before deploying. Compare the actual schema and migration history on a copy first and mark only migrations whose changes are present or superseded. Use `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` after deploying to check for differences Prisma can detect.

The second migration adds the library catalog and timestamp defaults. Unknown historical creation dates stay nullable. Regenerate the Prisma client with `npx prisma generate` when updating the application. Configure a private Supabase bucket named `library-documents` and server-side storage credentials. The service can create the bucket if authorized and refuses uploads to a public bucket. Existing browser-only sample metadata has no stored PDF to migrate. Upload original PDFs through the dashboard.

The third migration records cancelled library uploads by uploader and upload ID. This prevents late storage responses from re-creating removed drafts. The next cancellation prunes records older than a day. Check any upstream proxy's multipart size and timeout settings against the 50 MiB PDF limit and five-minute upload timeout.

Deploy `20261220030000_post_image_alt` before starting the updated API. It adds the nullable `posts.featured_image_alt` column. Without it, News, Approve posts and the Post directory all fail to load. After deployment, check `GET /api/public/posts` as a guest and `GET /api/posts?status=pending` and `GET /api/posts` as an admin.

Run `npx prisma db seed` only on a disposable database. The [seed script](prisma/seed.ts) deletes existing data, including library records. It does not delete remote storage objects.

## Integration tests

- `npm test` runs unit tests. `npm run test:smoke` checks the HTTP pipeline in memory. Neither requires a running database.
- Migrate a disposable PostgreSQL database using `DATABASE_URL`. Set `TEST_DATABASE_URL` to the same disposable database in the test process, then run `npm run test:e2e -- --runInBand`. The suite ignores the local environment file, creates test accounts and replaces storage providers. It writes and deletes records. No admin token or live storage credentials are needed.

For production builds run `npm run build` and launch with `npm run start:prod`. Supply deployment values through the host environment.
