# Deployment

Build from apps/web with Node 24 using npm ci and npm run build. Use dist as the static output on a dedicated HTTPS origin. The application uses the root path. Serve hashed assets with immutable caching and revalidate index.html and sw.js. Enable Brotli or gzip. Test an offline reload after the worker has activated.

For online features set VITE_API_URL at build time to the HTTPS API base including /api/v1. It defaults to http://localhost:8000/api/v1. Keep credentials server-side. Configure exact ORIGINS and DATABASE_URL per [API.md](API.md). Run Alembic before serving, then check /api/v1/health. Back up the database before migrating. Docker Compose is provided for local service testing.

No hosting or infrastructure has been provisioned. Before public launch verify PostgreSQL, proxy rate limiting, session lifecycle, abuse controls and account data handling.
