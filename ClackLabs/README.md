# ClackLabs

ClackLabs is a React/Vite storefront with an Express API and MongoDB storage. Local development uses PHP for product and checkout amounts.

## Prerequisites

- Node.js 24 (or a recent Node.js release with `node --watch`)
- MongoDB Community Server running locally, or a MongoDB URI you can access
- npm

## Setup

1. In `server`, copy `.env.example` to `.env` and set `MONGODB_URI`, `MONGODB_DB`, and a private `JWT_SECRET` of at least 32 random bytes.
2. Install packages in each app folder:

   ```powershell
   npm --prefix server install
   npm --prefix client install
   ```

3. Start both apps from the project root with `npm run dev` (API on port 5000, Vite on port 5173).
4. Open `http://localhost:5173`.

Do not commit `.env` files or share a live JWT secret. Email verification in production requires SMTP settings; local verification is optional.

## Useful commands

```powershell
npm run lint
npm run build
npm test
npm --prefix client test
npm run catalog:verify-images
npm run perf:budget
npm --prefix server run seed
npm --prefix server run catalog:sync
npm --prefix server run admin:bootstrap
```

`seed` replaces the catalogue data; inspect the script before using it against a database with changes you want to keep. `catalog:sync` updates product/catalog records from the checked-in source data.

## Admin access

Create or reset an administrator through `npm --prefix server run admin:bootstrap` and follow its prompts. Keep the account credentials private. See [SECURITY_OPERATIONS.md](SECURITY_OPERATIONS.md) for production secret, recovery, and account procedures.

## Database backup and restore

Install MongoDB Database Tools, then run a gzip-compressed archive dump in PowerShell:

```powershell
$backup = Join-Path $env:USERPROFILE "Desktop\clacklabs-backup.archive.gz"
mongodump --uri="mongodb://localhost:27017" --db="clacklabs" --archive="$backup" --gzip
Get-Item $backup
```

For a local restore into a separate database, use a new target database name and preserve the archive:

```powershell
$restoreDb = "clacklabs_restore_check"
mongorestore --uri="mongodb://localhost:27017" --nsFrom="clacklabs.*" --nsTo="$restoreDb.*" --archive="$backup" --gzip
```

The `--drop` option deletes matching collections before restoring; only use it after confirming the URI and target database. Backups can contain names, emails, addresses, carts, and order history. Remove or anonymize personal records before sharing an archive, and transfer it using a private channel.

## Shipping / deployment

No hosting provider or public domain is configured yet. Before deployment, set a production MongoDB URI, a new strong JWT secret, HTTPS CORS origins, SMTP credentials if verification is enabled, and durable storage for uploaded images. Do not expose local development credentials or use a development database for public traffic.
