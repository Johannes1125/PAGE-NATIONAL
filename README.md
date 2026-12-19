# PAGE National

The Philippine Association for Graduate Education website includes a public directory, membership applications, and portals for members, organizations, and administrators.

- [Frontend](frontend/README.md) uses Next.js and React.
- [Backend](backend-nest/README.md) uses NestJS, Prisma, and PostgreSQL.
- [Architecture](context.md), [domain glossary](GLOSSARY.md), [design rules](DESIGN.md), and [decision records](docs/adr/) describe the project. Historical UI notes live in [docs/archive](docs/archive/).

## Run locally

Use Node.js 24 and npm. Each application has its own lockfile. Run these commands from the repository root.

1. Copy [backend-nest/.env.example](backend-nest/.env.example) to `backend-nest/.env` and set `DATABASE_URL` to a development PostgreSQL database. See the [database setup notes](backend-nest/README.md#database-setup) before initializing a new database.
2. Run `node run.js`. The launcher installs missing dependencies with `npm ci`, then starts both development servers. If the configuration is missing, it creates the template and stops for you to fill it in.
3. Open [the website](http://localhost:3000). Requests to `/api` go to the [local API](http://127.0.0.1:8000/api). Press Ctrl+C to stop both servers.

## Checks

Run commands in the indicated directory. After pulling dependency changes, run `npm ci` again in the affected directory.

| Command | frontend | backend-nest |
| --- | --- | --- |
| `npm run typecheck` | App and route types | Source and test types |
| `npm test` | Activity catalog and HTTP client | Jest unit tests |
| `npm run test:smoke` | — | HTTP validation, authentication, and chapter visibility with external services replaced |
| `npm run build` | Next.js production build | NestJS compilation |
| `npm run lint` | ESLint report | ESLint report |

Both projects have existing lint findings. Use `npm run lint:fix` only when you intend to edit files. Review the resulting diff.

The [CI workflow](.github/workflows/checks.yml) runs type checks, tests, and builds without database or storage credentials. The [full backend integration suite](backend-nest/README.md#integration-tests) writes test data and needs separate configuration.
