# PAGE National frontend

Run `npm ci` and `npm run dev` here to start just the website on [localhost:3000](http://localhost:3000). For both servers, use the [root instructions](../README.md).

## API configuration

The shared [HTTP client](app/lib/api-client.ts) uses `/api` by default. [Next.js rewrites](next.config.ts) forward requests to `http://127.0.0.1:8000/api`. To use a different API, set `NEXT_PUBLIC_API_URL` in `.env.local` before starting or building. Include the `/api` suffix and omit the trailing slash. This value is public.

## Code map

- The [public layout](app/%28landing-page%29/layout.tsx) owns navigation, the main landmark and the footer. Public pages supply the content.
- The [national activity catalog](app/%28landing-page%29/activities/catalog.ts) provides local records for the homepage, directory, and detail pages.
- [Feature clients](app/lib/) contain chapter, convention, and membership requests. The HTTP client owns headers, serialization, and session handling.
- The [admin dashboard](app/admin-dashboard/) contains administrative workflows. Keep feature-specific controls with their routes.

Run `npm test` with Node.js 24. The tests use Node's built-in test runner and mocked HTTP responses. See the [check list](../README.md#checks) for type checking, linting, and builds.
