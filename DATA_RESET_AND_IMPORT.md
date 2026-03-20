# Firestore Cleanup and Real Data Import

This project currently points at the live Firebase project from `.env`, so cleanup work needs guardrails.

The new script at `scripts/manage-firestore-data.mjs` is designed to clean business data without touching:

- Firebase Auth users
- `settings`
- `users`
- `marketplaces`
- other protected collections unless you explicitly override that protection

## What it can safely manage

By default, the script works with these collections:

- `branches`
- `products`
- `publicProducts`
- `customers`
- `sales`
- `inventoryLogs`

`inventoryLogs` and `publicProducts` are included on purpose so your ERP does not keep old stock history or stale public listings after you replace products and sales.

## Prerequisites

1. Put your Firebase Admin key at `serviceAccountKey.json` in the project root.
2. Confirm `.env` points to the Firebase project you want to clean.
3. Run every destructive action with `--dry-run` first.

## Commands

Create a backup only:

```bash
node scripts/manage-firestore-data.mjs backup
```

Preview a cleanup without deleting anything:

```bash
node scripts/manage-firestore-data.mjs reset --dry-run
```

Actually back up and clear the default business-data collections:

```bash
node scripts/manage-firestore-data.mjs reset --confirm YES
```

Preview an import from your real data file:

```bash
node scripts/manage-firestore-data.mjs import --file data/real-data-template.json --wipe-first --dry-run
```

Actually back up, wipe, and import:

```bash
node scripts/manage-firestore-data.mjs import --file data/real-data.json --wipe-first --confirm YES
```

Target only specific collections:

```bash
node scripts/manage-firestore-data.mjs import --file data/real-data.json --collections branches,products,customers,sales --wipe-first --confirm YES
```

## Real data file

Use `data/real-data-template.json` as the starting point for your import file.

Rules:

- Each document must include an `id`
- Branch IDs referenced by products, customers, sales, and inventory logs must exist in `branches`
- Timestamps can be written as `{ "__timestamp": "2026-03-20T00:00:00.000Z" }`
- `publicProducts` should usually mirror the subset of `products` that are live

## Recommended sequence

1. Fill a new file such as `data/real-data.json`
2. Run the import with `--dry-run`
3. Review the backup folder created under `backups/`
4. Run the real import with `--confirm YES`
5. Open the ERP and verify branches, stock, customers, and sales totals

## Important note about branches

The app always expects a `MAIN` branch to exist. If your real business uses a different branch layout, either keep `MAIN` or make sure your imported branches and branch references are consistent before the wipe/import step.
