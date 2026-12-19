# PAGE National API

Copy [.env.example](.env.example) to `.env` and supply the development database URL. Run `npm ci` here to install dependencies and generate Prisma Client. Start the API with `npm run start:dev` or use the [root launcher](../README.md).

The default port is 8000 and all routes use the `/api` prefix. Set `FRONTEND_URL` to the website origin. For uploads, configure Supabase and Cloudinary using the server-only variables in the template.

## Database setup

[The Prisma schema](prisma/schema.prisma) defines the current models. The [migration history](prisma/migrations/) does not yet create `membership_applications`, `membership_application_documents`, or `notifications`.

For an **empty, disposable local database** only, verify the target in `DATABASE_URL`, then run `npx prisma db push` to initialize it from the schema. This does not create a migration history. For existing databases, compare the deployed schema and migration history before preparing a migration.

The [seed script](prisma/seed.ts) deletes existing data. Run it only against a disposable database.

## Integration tests

- `npm test` runs unit tests. `npm run test:smoke` checks the HTTP pipeline in memory. Neither requires a running database.
- `npm run test:e2e` creates and deletes records. Use an isolated test database and test storage settings. Set `TEST_ADMIN_TOKEN` for the admin-only chapter cases. Those cases are skipped when the token is absent.

For production builds run `npm run build` and launch with `npm run start:prod`. Supply deployment values through the host environment.
