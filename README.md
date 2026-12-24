# Franchise Manager

Owner app and staff app for the stores. Staff see only their own score, pay, letter and messages.

- `site/` is what goes online. Cloudflare publishes this folder on every push to `main`.
- `app/` is the app itself. `online/` holds the login screens, database rules and the joining service.
- `online/build.sh <project url> <publishable key>` rebuilds `online/dist`; copy it over `site/`.
- `online/db/schema.sql` is the database: tables and who may read what.
- `test/` holds the checks. `attack.mjs` tries to break the privacy rules on a local copy.

No staff data, passwords or secret keys belong in this repository. The key in `site/config.js` is the public one.
