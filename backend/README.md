# ReLoop API

This standalone Node.js service uses Express for HTTP and PostgreSQL for the recognition catalog. Uploaded photos are processed in memory. Catalog IDs match the IDs understood by the mobile scanner.

## Start the API

Use Node 22.13 or later. From this directory, run `npm ci`. Create a PostgreSQL database for ReLoop and give its owner permission to create tables. Copy `.env.example` to `.env` and set `DATABASE_URL` to that database's connection URI. This setting belongs in the backend environment only.

    npm run db:init
    npm start

Database initialization creates and seeds the catalog and can be rerun. The first API start downloads about 156 MB of vision model files into `.models/`. The server defaults to `127.0.0.1:8787`. Set `HOST` and `PORT` to change the listener.

The project-local PostgreSQL 18 cluster initialized on this Windows checkout lives in the ignored `.pgdata/` directory. If it is stopped, restart it from this directory before starting the API.

    pg_ctl -D .pgdata -l postgres.log -o "-h 127.0.0.1 -p 55432" -w start

## Endpoints

| Method | Path | Result |
| --- | --- | --- |
| GET | `/health` | Reports database readiness and catalog size. Returns 503 when the catalog is unavailable. |
| POST | `/identify` | Accepts a multipart upload in the `image` field, up to 12 MiB for the whole request. Returns ranked candidate IDs and a confidence score. |

To try recognition from this directory on Windows:

    curl.exe -F "image=@../reloop/assets/products/old-laptop.jpg" http://127.0.0.1:8787/identify
