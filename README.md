# AnonymousForum

An anonymous real-time forum web application with AI integration.

## Prerequisites

- Node.js 18+
- PostgreSQL 14+

## Setup

1. **Install dependencies**
   ```bash
   cd source
   npm install
   ```

2. **Create the database**
   ```bash
   psql -U postgres -c "CREATE DATABASE anonforum;"
   ```

3. **Configure environment**
   ```bash
   cp source/.env.example source/.env
   # Edit source/.env with your database credentials and API key
   cp source/.env source/server/.env
   ```

   > **Important:** `db:setup` runs Prisma from `source/server/`, so the `.env` file must be present in `source/server/` before you proceed. The `cp` command above handles this — re-run it any time you change `source/.env`.

4. **Set up the database**
   ```bash
   cd source
   npm run db:setup
   ```

4. **Run in development**
   ```bash
   cd source
   npm run dev
   ```

The client runs on http://localhost:5173 and the server on http://localhost:3001.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start client and server in parallel (development) |
| `npm run build` | Build the client for production |
| `npm run db:setup` | Run Prisma migrations and seed the database |

## Environment Variables

See `.env.example` for all available configuration options.
