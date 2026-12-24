# Franchise Manager

Owner app and staff app for the stores. Staff see only their own score, pay, letter and messages.

- `site/` is what goes online. Netlify publishes this folder on every push to `main`.
- `app/` is the app itself. `online/` holds the login screens, database rules and the joining service.
- `online/build.sh <project url> <publishable key>` rebuilds `online/dist`; copy it over `site/`.
- `online/db/schema.sql` is the database: tables and who may read what.
- `android/` is the two Android apps, Store Owner (opens `/owner`) and Store Staff (opens `/staff`). `android/build.sh` makes the APKs on any Ubuntu computer. They open the live site, so they need a new version only when the app shell itself changes.
- `test/` holds the checks. `attack.mjs` tries to break the privacy rules on a local copy.

No staff data, passwords or secret keys belong in this repository. The key in `site/config.js` is the public one.

## Staff logins

An owner adds a person, and the `join` service makes a Staff ID and a first password. The app shows them to the owner to copy and hand over. The person must choose their own password before anything opens, within 7 days. The first password is never saved. If someone forgets theirs, the owner taps New password.

- Database: `online/db/schema.sql`, then `002-staff-id.sql`, `003-copy-login.sql` and `004-manager-details-reports.sql`.
- Service: run `online/functions/join/make.sh`, then put `publish/index.ts` and `publish/core.js` into the `join` function in Supabase. Its log then shows a `core` fingerprint, which must be the one that `make.sh` printed.
- After changing `app/js/core.js` (scores, prizes, salary), publish the service again as well as the site.

## Who sees what

- Owners: everything. Store managers (Staff ID, on the owner page): their own store, without salary, costs or profit.
- PAN and bank details: the owners, that store's manager and the person. Aadhaar is kept as the last 4 digits only.
- Proof photos and files are in the private Supabase folder `proof`. Only the service opens it, with links that end after 15 minutes.
