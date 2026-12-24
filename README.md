# Franchise Manager

Owner app and staff app for the stores. Staff see only their own score, pay, letter and messages.

- `site/` is what goes online. Netlify publishes this folder on every push to `main`.
- `app/` is the app itself. `online/` holds the login screens, database rules and the joining service.
- `online/build.sh <project url> <publishable key>` rebuilds `online/dist`; copy it over `site/`.
- `online/db/schema.sql` is the database: tables and who may read what.
- `android/` is the two Android apps, Store Owner (opens `/owner`) and Store Staff (opens `/staff`). `android/build.sh` makes the APKs on any Ubuntu computer. They open the live site, so they need a new version only when the app shell itself changes.
- `test/` holds the checks. `attack.mjs` tries to break the privacy rules on a local copy.

No staff data, passwords or secret keys belong in this repository. The key in `site/config.js` is the public one.

## Staff logins by email

An owner adds a person with an email address. The `join` service makes a Staff ID and a first password and emails them through Resend. The person must choose their own password before anything opens.

- Database: `online/db/schema.sql`, then `online/db/002-staff-id.sql`.
- Service: paste `online/functions/join/one-file.ts` into the `join` function in Supabase.
- Secrets, kept only in Supabase under Edge Functions, Secrets: `RESEND_API_KEY` (sending access only) and `MAIL_FROM`, for example `Store Staff <staff@your-domain>`.

Never put either value in this repository.
