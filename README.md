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

- Database: `online/db/schema.sql`, then `002-staff-id.sql`, `003-copy-login.sql`, `004-manager-details-reports.sql` and `005-activity-log.sql`.
- Service: run `online/functions/join/make.sh`, then put `publish/index.ts` and `publish/core.js` into the `join` function in Supabase. Its log then shows a `core` fingerprint, which must be the one that `make.sh` printed.
- After changing `app/js/core.js` (scores, prizes, salary), publish the service again as well as the site.

## Who sees what

- Owners: everything. Store managers (Staff ID, on the owner page): their own store, without salary, costs or profit.
- PAN and bank details: the owners, that store's manager and the person. Aadhaar is kept as the last 4 digits only.
- Proof photos and files are in the private Supabase folder `proof`. Only the service opens it, with links that end after 15 minutes.

## Activity log

- The database writes a line by itself whenever a record changes: who, what, when, store and status. The apps also say when someone logs in, opens the app or logs out.
- Only the owners can read it. Nobody can add, change or delete a line from an app. PAN and account numbers are never in it, only that they were changed.
- `test/attack3.mjs` tries to break this.

## Prizes and minimum targets

- Weekly, Monday to Sunday. Night shift: 2 packers and 2 putaway people win. Other shifts: 3 and 3, or 5 when the shift has only packers. Best shift incharge of all shifts wins one prize.
- A minimum target can be set for each team, and for one shift of one store. Below it there is no prize. A change starts on a Monday, so a finished week never changes.

## Shared touch parts

`app/js/kit.js` and `app/css/kit.css` hold the date, time and list pickers, hints, flip cards, swipe cards, tabs and pages of 25 for both apps.
