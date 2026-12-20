# ReLoop API

This standalone Node.js service uses Express for HTTP and PostgreSQL for the recognition catalog. Uploaded photos are processed in memory. Catalog IDs match the IDs understood by the mobile scanner.

## Supabase setup

1. Create a dedicated Supabase project. Under Connect, copy the PostgreSQL **Session pooler** URI on port 5432. URL-encode the password and add `?sslmode=verify-full` to the URI. See [connection options](https://supabase.com/docs/guides/database/connecting-to-postgres).
2. In GitHub under Settings → Secrets and variables → Actions, create the repository secret `SUPABASE_DB_URL` with that URI. Use a role that can create schemas and owns the catalog. Keep credentials out of Expo and Git.
3. Once the workflow is on main, run **Actions → Sync Supabase → Run workflow** on main. Every push to main also syncs the latest main. Check the Actions log for migration and product counts. Fix failures and rerun the workflow.
4. For local API access copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` to the same database. For runtime use a separate role with SELECT access and an appropriate RLS policy if available.

## Database changes

Edit `backend/prisma/schema.prisma` and run `npx prisma migrate dev --name describe_change` from backend against a disposable local database. Review and commit the generated SQL under `prisma/migrations`. Keep the partial index on active names and RLS. Never run migrate dev against Supabase.

`npm run db:init` generates Prisma Client, deploys pending migrations with Prisma Migrate, then syncs the catalog in a separate transaction. If catalog sync fails, deployed migrations remain in place. Fix the catalog and rerun.

For an existing pre-Prisma database with the original ReLoop catalog, back it up and inspect its schema first. If it has only the old recognition_products table, apply `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/migrations/001_catalog/migration.sql` to upgrade it. Once the schema matches 001_catalog, run `npx prisma migrate resolve --applied 001_catalog` once before the first deploy. Skip these steps on an empty project.

Edit products in the mobile catalog. Each sync mirrors IDs and names from `reloop/src/data/products.ts`, including its imported catalog. Missing IDs become inactive, including any manually added rows. Keep IDs stable for older clients. User data and local recycling rules are outside this sync.

## Start the API

Use Node 22.13+ on the Node 22 line. Run `npm ci` in backend. Start with `npm start` after the first successful sync. For manual migrations only, also run `npm ci` in reloop and use `npm run db:init` from backend with migration credentials. This writes to the configured database, so use a separate test database for branch work.

The first API start downloads about 156 MB of vision model files into `.models/`. The server defaults to `127.0.0.1:8787`. Set `HOST` and `PORT` to change the listener.

## Endpoints

| Method | Path | Result |
| --- | --- | --- |
| GET | `/health` | Reports database readiness and catalog size. Returns 503 when the catalog is unavailable. |
| POST | `/identify` | Accepts a multipart upload in the `image` field, up to 12 MiB for the whole request. Returns ranked candidate IDs and a confidence score. |

To try recognition from this directory on Windows:

    curl.exe -F "image=@../reloop/assets/products/old-laptop.jpg" http://127.0.0.1:8787/identify

## AWS Lambda

Run `AWS_PROFILE=reloop bash backend/deploy.sh` from the repo root with Docker Desktop running, the AWS CLI signed in, backend dependencies installed and the Supabase catalog initialized. It defaults to us-east-2. First deployment needs the Supabase session pooler administrator URI in backend/.env and creates a dedicated reader role, a Secrets Manager secret, an ECR repository and the reloop-api CloudFormation stack. The stack exposes a public HTTPS Lambda URL. Lambda, ECR, logs, data transfer and Secrets Manager may incur charges.

The deploy script checks /health. Test a photo with `curl -f -F image=@reloop/assets/products/old-laptop.jpg "$URL/identify"` where URL is the printed base URL without the trailing slash. Set EXPO_PUBLIC_API_BASE_URL in reloop/.env to that base URL and restart Expo. Keep multipart uploads below 4 MiB to allow for Lambda event encoding. Large gallery photos may need resizing.

Deploy backend changes by rerunning the script. Keep schema migrations separate. To take the endpoint offline delete the reloop-api CloudFormation stack. The ECR repository, secret and Supabase reader are managed separately and persist after stack removal.
