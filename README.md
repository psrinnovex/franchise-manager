# Franchise Manager

Owner app and staff app for the stores. Staff see only their own score, pay, letter and messages.

- `site/` is what goes online, on two websites, from `main`.
- `site/` also goes online on Cloudflare, on every push to `main`. The phones take new versions from there. Netlify leaves out what it does not need, because each publish uses up free credits. See [Free limits](#free-limits).
- `app/` is the app itself. `online/` holds the login screens, database rules and the joining service.
- `online/build.sh <project url> <publishable key>` rebuilds `online/dist`; copy it over `site/`.
- `online/files.py <folder>` writes `files.json`, the list of the app's files, and the version in `sw.js`. `build.sh` runs it. After a change in `site/` by hand, or after a merge that touched `site/`, run `python3 online/files.py site`, or phones may keep the version they have.
- `online/db/schema.sql` is the database: tables and who may read what.
- `android/` is the two Android apps, Store Owner (opens `/owner`) and Store Staff (opens `/staff`). `android/build.sh` makes the APKs on any Ubuntu computer. They open the live site, so they need a new version only when the app shell itself changes. From version 3.0 they can show alerts.
- **Version 3.1 of both Android apps** adds the microphone (`RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS` in `AndroidManifest.xml`; `Main.java` asks the phone for it when the app opens) — without it Chrome may not let the page use the microphone inside the app. The old signing key is not available any more, so 3.1 is signed with a new key and has **new package names**: `com.pshrinnovex.franchisestaff2` and `com.pshrinnovex.franchisemanager2`. Android does not install an app signed with another key over the old one, so 3.1 goes in **beside** 3.0 as a new app; the new fingerprint is in `.well-known/assetlinks.json` and both packages are in `related_applications`. The update message tells the person to remove the old app after installing the new one (the login stays, it is Chrome's). Build:

      cd android
      ./build.sh staff <key .p12> <password file> 31 3.1
      ./build.sh owner <key .p12> <password file> 31 3.1
      cp store-staff.apk store-owner.apk ../online/web/
      cd ../online && ./build.sh <project url> <publishable key> && cp -r dist/. ../site/

  `online/build.sh` reads the version from the APK itself, so every phone still on 3.0 is told "Update your app" as soon as the site is published, downloads `/store-staff.apk` (or `/store-owner.apk`) and installs it. The 3.1 key is `franchise-signing.p12` (alias `franchise`), kept outside this repository — never commit it.
- **Version 3.4** (same key, same packages): the question about removing what it replaces (Chrome's WebAPK and the old 3.0 app) now comes back once a day while any of them is still on the phone — 3.2 had marked it asked for good, so 3.3 never asked about the old app.
- **Version 3.3** (same key, same packages) asks once, the first time the app opens, to remove both what it replaces: Chrome's own "Install app" copy of the site (a WebAPK, package `org.chromium.webapk.…`, which can never use the microphone) and the old app 3.0 (`com.pshrinnovex.franchisestaff` / `…manager`). The phone shows its own question for each — an app cannot remove another app by itself — and the app opens right after the answers.
- `test/` holds the checks. `attack.mjs` tries to break the privacy rules on a local copy. `base.mjs` fills that copy with the examples and logins that `attack3.mjs` to `attack9.mjs` and most tests in Python start from (`fresh.sh`, `mkcopy.mjs`, `base.mjs`, then the test). `new.py` and `new2.py` did this before; they still walk through the report for each shift, which the app does not have any more.
- A search box is made with `search` in `ui.js`. Its action only keeps the words; `ui.js` draws the list. The box that is typed in is never replaced, or the cursor would go before the first letter. `node test/search.mjs` checks every search box.

No staff data, passwords or secret keys belong in this repository. The key in `site/config.js` is the public one.

## The cloud coding environment

`.devcontainer/` is the machine this repository is worked on in: a GitHub Codespace (the repository's Code button, Codespaces, Create codespace on main), or VS Code with "Reopen in Container". It is built from `.devcontainer/Dockerfile`, and `.devcontainer/setup.sh` runs once when the machine is made.

It has Node 22 (the `@supabase/supabase-js` of the checks needs its own WebSocket), Python 3.12 with the packages of `test/requirements.txt`, PostgreSQL 16, PostgREST at `online/postgrest`, Google Chrome at `/usr/bin/google-chrome`, Playwright's chromium in `/opt/pw-browsers`, `pdftotext`, the fonts the paper checks draw with, and the Android packages `android/build.sh` needs.

It runs as root, because `online/db/up.sh` starts the database with `su postgres`. `/home/claude` is a link to the checkout: the checks name that path.

A check, from the top of the checkout:

    bash test/fresh.sh            # empty database, and the local service on 8790
    node test/mkcopy.mjs          # the app's own examples
    node test/base.mjs            # the logins and the days the other checks start from
    SI=incharge-pass-1 M=manager-pass-1 node test/attack3.mjs

`bash test/again.sh` puts a change of `app/` into the copy the local service serves (`online/dist`).

## Free limits

Nothing here costs money, and no service can send a bill while no card and no paid plan is added. When a limit is reached the service stops instead. The figures are of December 2026.

| Service | Free each month | When it is used up |
| --- | --- | --- |
| Netlify (the website) | 300 credits: 15 for each publish, 20 for each GB, 2 for each 10,000 requests | The website is paused until the next month |
| Cloudflare (the second website) | Files without a limit, 3,000 minutes of publishing (a publish takes about one) | No new versions until the next month; what is there stays |
| Supabase (logins and data) | 5 GB sent out, 500 MB of database, 1 GB of files | An email first and some days to act, then the app cannot load data until the next month |

- **The phone opens from its own copy.** `sw.js` keeps the whole app on the phone. At each opening it asks for `files.json` only, and fetches just the files that changed. So a paused website does not stop anyone who has opened the app before; their data comes from Supabase as always. A new phone, or a link opened for the first time, does need the website. `node test/copy.browser.mjs <dist folder>` checks all of it.
- **Two websites.** The app's address stays `pshr-franchise-manager.netlify.app`. The same files are on `franchise-manager.psrinnovex.workers.dev` (Cloudflare, `wrangler.jsonc`, account of psrinnovex). `SPARE` in `online/web/sw.js` names it. Phones ask both which app is the newest and take the files from Cloudflare first. If one does not answer, the other is enough. Staff never open the Cloudflare address: logins and alerts belong to the Netlify address.
- **Netlify publishes only when needed.** 300 credits are at most 20 publishes a month. `online/publish.py` decides (`ignore` in `netlify.toml`): when the pages, `sw.js`, an Android app, an icon or a rule changed, when what it has is older than 3 days, or when the last commit has `[netlify]` in its text. Every other change reaches the phones through Cloudflare the next time the app is opened. `node test/publish.test.mjs` checks it.
- **Is a change live?** Compare `v` in `site/files.json` with `https://franchise-manager.psrinnovex.workers.dev/files.json`. Netlify may show an older one, and that is right.
- **Photos** are fetched once while the app is open (`pic` in `app/js/proof.js`) and are never kept on the phone.

## Staff logins

An owner or the store's manager adds a person (Staff, People, Add one or Add many), and the `join` service makes a Staff ID and a first password. The app shows them to whoever added the person, to copy and hand over. A manager can add people only to their own store, and never a salary. The person must choose their own password before anything opens, within 7 days. The first password is never kept online: only the phone that made it keeps it, until the person logs in, its 7 days end, a newer one is made or that phone logs out. If someone forgets theirs, the owner taps New password.

- Database: `online/db/schema.sql`, then `002-staff-id.sql`, `003-copy-login.sql`, `004-manager-details-reports.sql`, `005-activity-log.sql`, `006-support-leaving-help.sql`, `007-roster-view-owner.sql`, `008-bills-pay-owners.sql`, `009-attendance-log.sql`, `010-roster-marks.sql`, `011-delete-invoices.sql`, `012-alerts.sql`, `013-own-screenshots.sql`, `014-own-details.sql`, `015-zepto-payroll-manager-desk.sql`, `016-zepto-payroll-alerts.sql`, `017-delete-person.sql` and `018-one-login-many-stores.sql`, `019-new-year.sql`.
- Service: run `online/functions/join/make.sh`, then put `publish/index.ts` and `publish/core.js` whole into the `join` function in Supabase and deploy it. Supabase does not take code from our own site. Empty the editor first, and check the length of the one line in `core.js` with Ctrl+G. Afterwards the service address answers `{"error":"method"}`, and its log shows `core` and `parts`, which must be the ones that `make.sh` printed. If `app/js/core.js` changed, publish the service before the site.
- After changing `app/js/core.js` (scores, prizes, salary), publish the service again as well as the site.
- In Supabase’s code editor, new text can land after the old text, so empty the file first. After **Deploy updates**, open the service address once: `{"error":"method"}` means that it runs, and its log shows the fingerprints of make.sh.
- Salary: everyone gets the whole amount that was typed for them. The salary for the working days is the paid days × the pay of a day. Each of the first 2 days absent in a salary month takes ₹500 off the attendance bonus, and each one after them a day of salary. A shift incharge, housekeeping and security have a rule of their own (see The pay of a day and the attendance bonus). A half day is paid for half a day and is no absence. A day that nobody reported is not paid and not cut (see below). PF, ESI, professional tax, monthly cuts and one-time cuts are not taken unless an owner turns on **Take off anything else** in Scoring and pay rules (`cfg.cuts`). An advance is taken back, because it is money already given. Months that were closed before keep their numbers.

Each person's page has the mobile number, copy buttons for the Staff ID and the first password, and a WhatsApp button. It opens the owner's own WhatsApp on that person's chat with the message written; the owner taps send. WhatsApp links cannot carry a file, so the message has the link to `/store-staff.apk`. Put the signed Staff app in `online/web/store-staff.apk`; `online/build.sh` copies it to the site. Without that file the message has the web link only.

### What a person adds about themself

At the first login the staff app of a packer, a putaway person or a shift incharge opens **My details** with only the boxes that nobody filled in yet: mobile, gender, birth date, parent or husband, address, PAN, the last 4 digits of Aadhaar, and the bank account. UAN, ESI, UPI and education are there too, and are not asked for. **Later** closes it. What is missing stays as a line under For you to do, and in More.

- `SELF`, `selfBlank`, `selfNeed` and `cleanSelf` in `core.js` say what can be added and check it, in the app and again in the service. The staff app learns from `blank` in its feed what is empty.
- `details-save` in the service calls `public.details_save`, which only the service may run. It fills a box only when it is still empty at that moment. What is there can be changed only by the store or an owner: the person uses Something wrong, tell the store.
- A bank account that a person adds waits for an owner, like one from a manager (`checked: false`), and the owners get an alert. The log names the boxes, never what is in them.
- Housekeeping and security have no login, so the manager adds theirs.

### On whose payroll

A shift incharge or a store manager can be on Zepto's payroll. Zepto then pays the salary. The franchise pays an incharge only the weekly incentives, and a manager nothing; both can get a bonus that the owner adds. `staff.roll` is `'zepto'`, and `staff.rollFrom` is the day of the last switch; on the days before it the other one held. An empty `roll` means our payroll.

- If `roll` is not there at all, nobody said it yet, as for everyone who was added before. The salary then counts as ours, so nobody loses pay by a guess. The owner is asked on Today, in Salaries and on the person's page, and can answer for all of them on one screen.
- `canRoll` in `core.js` says who can be on Zepto's payroll, `isManager` who is a manager, `rollOpen` who still has to be asked, `nothingDue` who gets no money from us. Someone who is neither an incharge nor a manager any more is on our payroll again, and the app asks.

- The owner sets it on the person's page ("Who pays the salary") or in Add a person. A manager can say it once, for an incharge they add. After that `keep_roll` in the database keeps what the owner set.
- `ourDays` in `core.js` gives the days on which the salary is ours, and `payrollRow` pays only those. `row.zepto` is 1 when none are, 2 when some are.
- Someone on Zepto's payroll has no salary, overtime, PF, ESI or professional tax here, no offer letter or probation, and is not in Forms I, IV and IX. The payslip of an incharge is an incentive slip, and the bank list has their incentive. A manager whom Zepto pays is not asked for PAN and bank, and the Staff app shows no amount and no salary advance. `016-zepto-payroll-alerts.sql` keeps the salary alerts from them too.
- Zepto's attendance report leaves out Zepto's own people (`DH_`, `FLEX`), but not an incharge who is in the app as paid by Zepto.
- Tests: `test/roll.test.mjs`, `test/attack12.mjs` and `test/manager.browser.mjs`.

### Return associates

`ret` is a kind of work of its own, next to packer, putaway and shift incharge: **Return associate** in the app, `FR_Return Associate` in Zepto's lists.

- The staff form, Add many, Zepto's attendance report and the rosters know it (`workType` in `readpeople.js`). `FR_Associate_R` is still a packer.
- They have attendance, a salary with the attendance bonus, leave, an offer letter (Return Associate) and the Staff app. They have no weekly list, prize or target of their own (`RANKED`).
- They do whatever is needed: putaway, packing, returns, CC. As the owner asked on 29 December 2026, what they pack counts in the packers' list and what they put away in the putaway list, with the same targets and prizes (`SCORED`). So their app has the Score page, and what they win goes with the salary. It counts from the week of 21 December 2026 (`RET_FROM`).
  - Both lists are those of their own shift. A day with only other work is in neither of Zepto's lists: no points, and the average stays as it is. A day with only a little putaway or packing does count, as for everyone in that list.
  - Someone who wins in both lists gets the bigger prize. Someone who did both in one shift has the better one as the score of that day.
  - At night, a return associate who also packed is asked for putaway only for the hours after the store closes, like a night packer (`helps`). One who only put away has the target of the whole shift.
  - The incharge of the shift loses nothing by them: their packing is not in the averages of the packers, and what they put away is added to the putaway of the shift.
  - A shift without putaway people has no putaway prize until the owner sets amounts for it in Prizes (`hasPut`). A return associate alone does not change that.
  - `buildFeeds` gives them `targets` and `rules.jobs`, for both lists, in place of `target` and `rules.prizes`.
- Someone who is moved to another team loses the standard title of the old one, such as Picker-Packer (`oldTitle` in `letter.js`). A letter that was made before keeps its words.
- The `join` service refuses a kind of work that it does not know, so it is published before the site.
- Tests: `test/returns.test.mjs`, `test/retscore.test.mjs` for the points, and `node test/retscore.browser.mjs` for the screens. None needs a database.

### Added twice or by mistake

- When someone is added, or a name, mobile number or Zepto ID is changed, `askTwice` in `twice.js` looks for the same person: the same mobile number, Zepto ID, PAN, bank account, or name in the same store (`sameAs` in `core.js`). Spaces, dots and capital letters do not matter. Nothing is refused: the app names the person, and a second tap adds anyway. People who left are looked at too.
- Two who look the same get a note on their page, and the owner a line on Today (`twices`, rule **Someone may be in the app twice**).
- An owner with full access can delete a person, at the end of the person's page. With nothing recorded it is one question. With attendance, advances or warnings, the owner chooses: move them to the right person, or delete them too. Where both have something on the same day, what the right person has stays.
- Someone with a closed salary, a noted salary payment, a paid prize, or a paid final pay after days of work cannot be deleted, because the money must stay in the books. The app opens Leaving instead (`keepWhy`).
- `public.staff_drop` in `017-delete-person.sql` does it in one step, all or nothing, and checks everything again. It also ends the login. The log keeps one line: who was deleted, by whom, and to whom the records went. What the person answered in the app is locked in the database and stays there; no screen shows it.
- Run `017-delete-person.sql` on the database before the site is published, or Delete answers with an error.
- Tests: `test/twice.test.mjs`, `test/attack13.mjs` and `test/twice.browser.mjs`.

### Store managers

- More, Store managers (`V.bosses` in `team.js`): who manages each store, add a new one, or choose from the staff. The record is `managers/<staff id>`, which only owners can write.
- A manager has one app, the Staff app, with two sides: the store (the owner's screens with `box.admin` false) and their own salary, letter and details. The store opens first. The first login starts on their own side, for the missing details. `online.js` keeps the side in `fm-side` for that tab. The Owner app is for owners only and sends a manager to the Staff app.
- Today starts with "Your work today" (`duties` in `today.js`): store report and metrics of yesterday, Zepto's attendance, roster, checklist, missing PAN and bank, logins to make, and the help desk. Each line opens its screen.
- Their alerts about the store keep their own list, but ring in the Staff app (`private.phone_app`). `m: 1` in what a tap opens means the store's side.
- Tests: `test/manager.browser.mjs` and `test/attack12.mjs`.
- `test/details.test.mjs` checks the rules, `test/attack11.mjs` tries to break the service, `test/details.browser.mjs` goes through the first login in all four languages.

## Who sees what

- Owners with full control: everything. Owners set to view only have an app of their own, with Home, Store, Staff, Attendance and Money: the numbers of the store, everyone who works there, who came, salary and profit. They can send messages and download files, but cannot add, change or delete. See “The app of the other owners”. Only the main account (the first owner) adds, changes or removes owners, in Data or on the Stores page. An owner can be tied to some stores: then the database gives them only those (see Several stores).
- Store managers (Staff ID, in the Staff app): their own store, without costs or profit. They see salary only for housekeeping and security.
- What Zepto pays for each person, and what is left of it: only the owners. No staff, shift incharge or store manager ever gets it (see Saving on salaries).
- PAN and bank details: the owners, that store's manager and the person. Aadhaar is kept as the last 4 digits only.
- A person's own Zepto screenshot: that person, the shift incharges and the manager of that store, and the owners.
- Proof photos and files are in the private Supabase folder `proof`. Only the service opens it, with links that end after 15 minutes.

## Several stores

- `storebar.js` draws one switch at the top of every screen (`#stbar`), in the main app and in the app of the other owners: All stores, or one of them. `ui.store` is the choice (`'all'` or an id), `scope()` the stores to show, `oneStore()` the one for a screen that needs a single store. Do not add a box for the store to a screen.
- The choice stays on the phone for that login (`fm-store-<user>`), and only for stores that the login may see. The red number beside a store is how many urgent things it has (`urgentIn` in `today.js`), so nothing in another store is missed.
- A screen about one store shows all of them side by side first (`allStores()` and `each`): Attendance, Salary, Zepto bill, Roster, Daily checklist, Housekeeping, Salary paid. A tap opens the store, Back shows all again. What is typed, uploaded or compared belongs to one store, so those screens have no All stores (`SINGLE`).
- A screen that keeps a store of its own, such as a half-typed report, says it with `STORE.at` and changes it with `STORE.set`. A report with numbers that are not saved never moves to another store without a question.
- One owner has one login for all of their stores (`members.stores`). The main account gives and takes them: Stores and targets, **Choose owners** on a store, or Data, tap the owner, tick the stores. After a new store the app asks who else has it. The last store of an owner cannot be taken away: remove the owner instead.
- A joining link that an owner opens adds its stores to the login they have: one tap when they are logged in, or the same email and password. `link_more` in `018-one-login-many-stores.sql` only ever adds. After five wrong passwords the link stops (`link_miss`). A staff login never becomes an owner's.
- Only an owner who looks can be tied to some stores. Full control is always for every store.
- An owner of some stores who writes to **All my stores** sends one message to each, because the database keeps a message to all stores for owners of all of them.
- Run `018-one-login-many-stores.sql` on the database first, then publish the `join` service, then the site.
- Tests: `test/stores.browser.mjs` and `test/attack14.mjs`.

## Activity log

- The database writes a line by itself whenever a record changes: who, what, when, store and status. The apps also say when someone logs in, opens the app or logs out.
- Only the owners can read it. Nobody can add, change or delete a line from an app. PAN and account numbers are never in it, only that they were changed.
- `test/attack3.mjs` tries to break this.

## Zepto's bill, the invoice and the bank

- `table.js` reads the coloured bill in a screenshot cell by cell. `bill.js` finds each line by its name and checks two sums, so a wrong reading is noticed. `billing.js` is the screen.
- When the bill does not add up yet, the picture is drawn straight and read once more (`joinRows`). Where the readings of a number differ, the two sums say which one is right (`settleBill`): up to two numbers, only when a single way fits, and they stay marked to be looked at. A total that could not be read is asked, since without it nothing checks the rest.
- `test/readbill.py` reads made-up bills as clear, small, blurred, shaken, dark and tilted pictures and as photos of a screen. A wrong number while the bill "adds up" must be 0.
- The profit of a month is, as the owner asked on 28 and 29 December 2026: **the final net payout on the bill − the salaries paid for that month − the costs that were added**. The salaries are the whole salary list (21st to 20th), the same amount as on the Salary page, with the bill and before it. What was given before (advances, incentives in cash) is not in the amount to pay any more but is a cost, so the line says how much that is. The Profit page (`profit.js`) shows it as one sum of these three, and each line opens. The page of the bill has the result with a tap to that sum (`resultRows` in `billing.js`). Month by month, Excel, the PDF and the app of the other owners have the same number. GST is added on top and shown apart, because it goes to the government.
- **Stock loss and penalties are never in Other costs.** Zepto takes them off before it pays, so its bill has them off already. Other costs are only the monthly costs and the ones that were added with a date in that month.
- **Before the bill no first screen has an amount for the money of the month**, as the owner asked on 29 December 2026, because it is not the final value: not what was spent so far, and no estimate. Home of the other owners says “Waiting for Zepto’s bill”. After a bill, Home and Today show the final profit of the newest month with a bill, with its month, and which bill is waited for (`finalOf` and `finalLine` in `profit.js`). An estimate stands only on the Profit page, in its month list and in Next dates, and says that it is one.
- With the bill every cost of the month comes off whole: each monthly cost, and each cost with a date in that month. That is so also when the store was added to the app during the month, or when the last store report is not in yet. Without the bill, monthly costs are shared out by day.
- Without the bill and without an older one, what Zepto pays is counted from the day the reports of the store start (Stores and targets), or from its first store report when that is earlier (`startsOn` in `core.js`). The salaries are the list in every case, and every cost of the month counts.
- **Add a cost** opens with a day in the month on the screen, so a cost of November that is written in December comes off November.
- A bill can be there for a month whose salaries are not in the app. No screen then says profit: `profitOf` in `ui.js` marks it (`noSal`), and the owner types what was paid in total. The month lists offer every month that has a bill.
- `invoice-file.js` draws the tax invoice as a PDF in the owner's own layout. Numbers run on inside a financial year. A sent invoice cannot be changed in the database, only cancelled or deleted.
- Delete, on the invoice and in Business details, takes the invoice alone or with Zepto's bill and everything written on that bill: the money received, the GST and the salary total typed by hand. Both go in one step, or nothing does (`removeAll` in `data.js`). Delete the bill takes its invoice along. Salaries, payments to staff and costs stay, and the activity log keeps the number, month and amount.
- For a sent or cancelled invoice the app first asks if Zepto has it. If so, its number is never given again (`closeNo` in `bill.js`). The database lets a sent one go only when the deletion names its number (`011-delete-invoices.sql`). Until that file is run once, sent invoices stay and the app says why.
- The business name, GSTIN, addresses and the signature are never in this code. The owner adds them in the app, from an old invoice PDF. The signature is printed only after the owner switches it on.
- `test/core4.test.mjs`, `test/new6.py` and `test/attack6.mjs` check all of this with made-up data.

## The salary month
- For everyone except housekeeping and security, a salary month runs from the 21st to the 20th and has the name of the month it ends in: 21 October to 20 November is November, paid on 6 December. `payEnd` (20) and `payDay` (6) are in More, Rules, Salary. 0 is the calendar month.
- One day of salary is the base ÷ the real days from the 21st to the 20th: 30, 31, 28 or 29 (`divisor: 'month'`, set in the live rules and confirmed by the owner). `payDays` in `ui.js` gives the number to the screens.
- A store's salary counts from `store.payFrom` (Stores and targets, "Salary counts from"). Nothing before that day is paid, listed or asked for. BLR-DNKN counts from 21 November 2026.
- 21 to 30 November 2026 were filled from the roster of 21 December, at the owner's request, because Zepto's report started on 1 December. These marks are in `rosters`, so the report replaces them as soon as it is uploaded.
- 21 November to 20 December is the December salary, paid on 6 January. `test/core7.test.mjs` checks the days, the pay day, the reminder and the Staff app.
- An advance comes off the next salary that is paid (`nextPay`): one approved on 25 December comes off the salary of 6 January. A new salary in an offer letter starts on the 21st, not on the 1st.

### Housekeeping and security: the month of the calendar
- Since 28 December 2026, as the owner asked, housekeeping and security guards (`house` and `guard`, "FR_Loss Prevention Associate" in Zepto's files) are paid from the 1st to the last day of the month: 1 to 30 November, 1 to 31 December. The pay day is the same, the 6th of the next month. Everyone else stays on 21st to 20th.
- `cfgOf` in `core.js` gives these two teams `payEnd: 0`, and every calculation asks it for the person. One day is the base ÷ the days of that month: 31, 30, 28 or 29. Only the days they came in that month are paid (see The pay of a day and the attendance bonus). A raise, an advance, joining, leaving and the final pay go by their own month too.
- When a store's salaries count from the first day of a salary month, theirs count from the 1st of that month (`payFromOf`): 21 November for the others is 1 November for them. Any other day is the same for all.
- The December list has everyone's 21 November to 20 December and their 1 to 31 December. The list can be closed from 21 December. Their month still runs then, so they are left out of it (`closeList`, `open: 1`). They stand in the list with the salary up to today, which cannot be paid yet. After the 31st **Close housekeeping and security too** adds them (`closeRest`), and a reminder asks for it (`salary-sup-…`). If the list is closed after the 31st, everyone is closed at once.
- A month that was closed before this rule keeps its numbers.
- A screen or file with both groups names both spans (`salName`, `listSpan`), and attendance and Form IX have a sheet of their own for these two teams. In `ui.js`, `spanOf(m, p)` gives the days of a month for one person, and `payMonthOn(d, p)` the month of a day.
- `test/calmonth.test.mjs` checks this, and `node test/calmonth.browser.mjs` the screens. It needs no database.

### The day a salary starts
- `pay.from` is the first day of the newest salary, and `pay.hist` has the ones before it. Each day is paid at the salary of that day (`rateOn`), so any day works: in the past, in the middle of a month, or later.
- **Starts from** opens with the day that is saved. Until 28 December 2026 it always opened with the 21st, and a day that was changed without the amount was not saved. Now `newPay` moves the start, earlier or later. A date that is cleared means from the beginning.
- When the amount is changed, the date goes to the start of this salary month, unless a day was picked. So the days before are never changed by accident. The line under the date says what it means for this person, also when they joined later, when the store's salaries count from a later day (`payFrom`), or when a month is closed and keeps its numbers (`payStart`).
- Everyone's salary changes the salary of today. A raise that is planned for later stays (`payNow`).
- A field of `form` in `ui.js` can have `auto`, a value that follows the other boxes until the person sets it, and `say`, a line under it.
- The date of Zepto's amounts (`newRates`) and of a minimum target that has not started yet (`newGoal`) move in the same way.
- `node test/startday.test.mjs` checks every start day over five months against a sum made day by day. `node test/startday.browser.mjs` uses the form itself and needs no database.

## Saving on salaries
- The owner writes for each store what Zepto pays for one person a month: an amount and an attendance bonus for each kind of work (Money, Saving, or Money, Costs, What Zepto pays for staff). One tick gives the same to all stores that have no other amounts. A store with amounts of its own is named on a tick of its own, and keeps them unless that is switched on. The app puts it next to what each person costs and shows what is left: each person, by the work they do, each store and all stores. There is an Excel file and a PDF.
- `zpay.js` works it out and `saving.js` is the screen, the same one in both owner apps. Only an owner with full control can change the amounts.
- **By attendance** is a salary month, 21st to 20th (housekeeping and security: the month of the calendar). One day is the monthly amount ÷ the days of that month. Worked days and weekly offs are paid, a half day is half. An absence or a paid leave is not, and it takes Zepto's attendance bonus of that person. A day that nobody reported counts on neither side. If Zepto pays for leave, the owner switches that on in the form. The cost of a person is `cost` of the salary sheet, to the rupee, with prizes, overtime and the PF and ESI share.
- **A full month** is everyone of today at work every day, without prizes and overtime. It shows if the salaries themselves fit the amounts.
- Someone on Zepto's payroll brings nothing and costs only their prizes. Someone without a salary in the app is left out on both sides, and the screen says so.
- An advance that was given before is part of what the staff costs, but it is not paid again. The opened line says so, because the Salary page has that much less to pay.
- New amounts start on a day, and the days before keep the old ones (`hist`). With no day they are corrected from the beginning.
- These amounts never change the profit. The profit comes from Zepto's bill, or from the payment terms before there is a bill. The Profit and the Salary page have one line with the saving of the salary list of that month, the same number as under Saving (`savedRow`). With a bill, a line on its page says how much of it is for the staff and how far that is from these amounts (`staffOnBill`).
- The amounts are in `money/<store>.man`, which the database gives only to owners. The files of the app are public, so no real amount is in the code, not even as a first value of the form.
- `test/zpay.test.mjs` checks the sums, and `test/attack15.mjs` that nobody but an owner can read or change the amounts. The second needs only the database (`online/db/up.sh`).

## The base salary, the days present, and days that nobody reported
- The first line of a payslip is always the base salary that was fixed for the person, for a full month (`fixOf`). It is there to know and is never added. Under it stands the number of paid days with what they are, which is no amount and is never added either: `17 days: 14 present + 1 absent + 2 weekly offs` (`paidDays`, `paidText`). As the owner asked on 28 December 2026, these are the days present, absent, off and on paid leave, with a half day as 0.5, and never the days not reported. A shift incharge has no absent days in them, and housekeeping and security only the days they came (`paysOf`, and `pays` in the row). Then come the salary for the working days, which is all paid days × the pay of a day (`paidSum`), the absent days and the attendance bonus. The amounts add up to what is paid (`slipAll`).
- The owner's example: base 20,500 in a month of 30 days, 683.33 a day, joined on 4 December, 14 days present, 2 weekly offs, 1 absent. Paid days 17, salary for the working days 17 × 683.33 = ₹11,617, absent ₹0, attendance bonus ₹1,000 and −₹500, to pay ₹12,117. With 2 absent it is ₹11,617, with 3 ₹10,933 and with 4 ₹10,250. The first 2 absent days of the month stand there with ₹0, and from the 3rd on the line is a deduction (`absCut`). The Excel, the PDF list, the total of the list and the Staff app do the same.
- Half a day of work is half a paid day, in the same line as the others: 13 present and 1 half day are 13.5 days. The other half is no absence and no deduction. So 1 absent and 1 half day are 1 day absent, not 1.5, in the slip, the lists and the Staff app.
- A weekly off is paid like a day at work, also when only the roster knows it. When a day has no report, the plan of the roster decides, and for someone without a weekly off in the roster of that week the usual weekly off of the person (`offsPlanned` in `core.js`). A mark always comes first: who worked on the day has a day at work, and absent in Zepto's report stays absent. It counts once a week, only from joining to the last day, not for a day that is still to come, and only when the person came at least once in that salary month. Before 28 December 2026 such a weekly off was ‘not reported’ and paid ₹0. Pay by the day has no paid weekly off, and neither have housekeeping and security.
- Only the person's own days are on the slip: from joining, up to today or the last day. There is no line for days before joining, after the last day, on Zepto's payroll or still to come, since 28 December 2026, as the owner asked. When they are not a whole month, a small note says which days and how many (`ours`). The Staff app also starts the dates and the calendar of the month on the day of joining (`mine` in the feed).
- A day that is not in the sheet, and is no weekly off, is not reported: ₹0 is paid for it and ₹0 is cut, as the owner decided on 28 December 2026. It is no absence and no day of work, so it takes nothing from the attendance bonus, and earns no share of a fixed extra (`un`). Someone with no day of work yet has no bonus yet (`unAtt`). Attendance shows it as NR, a page of its own names everyone who has such days, and the day is paid as soon as it is reported. A report comes from Zepto's file, the uploaded roster, or a day set by hand. Pending in Zepto's file is no report. For some hours on 28 December 2026 such a day was paid in full. A month that was closed then keeps its numbers (`openPaid`).
- This holds for every salary month that is not closed, because the app works a salary out each time it is opened. A closed month and a final pay that was already paid keep their numbers, and are shown with the same lines.
- So someone who worked on a day that is not in the sheet has to be marked, or the day is not paid. A small button on the Salary page says how many people have such days and how much waits for a report (`blanks` in `ui.js`, `noMarks` in `core.js`), and Close the month says it again.
- `payrollRow` in `core.js`: `fix` and `fixAtt` are the base and the bonus for the person's own days, before absences. `fix = base + cut + un` and `fixAtt = att + attLost + unAtt`, to the rupee. Rows that were saved in an older way are shown without their old lines (`outV`, `laterV`) and still add up, because the lines come from what is paid. A row without `pays` was saved before 29 December 2026: an absent day was not in its salary, and its weekly offs and paid leave (`leaveV`) have lines of their own (`cameOf`, `workDays`, `workText`). It keeps those lines and its amount.
- `slipAll` makes the lines once: `slipLines` for adding up, `slipCols` for the two columns on paper, `slipView` for a screen, with short words and a small note.
- `test/weekoff.test.mjs` checks the weekly offs, the paid days and the absent days, also with 1,200 made-up months. `test/nomark.test.mjs` checks the rest. In the other checks `test/present.mjs` marks the days that a check is not about.

## The salary list: who is in it, and what stands in the Excel and PDF
- As the owner asked on 29 December 2026, the salary list of a month has everyone who gets a salary from that store, of every team: packers, putaway, shift incharges, return associates, other work, housekeeping and guards.
- Two kinds of people get ₹0 and are not in it (`outOf` in `files.js`). Who left, or stopped coming, without serving the notice, also when their final pay was saved with ₹0. And whose salary Zepto pays, when the store has nothing to give them in that month.
- Someone who got a part of the salary before stays in the list, with that part. So does someone without a salary amount yet: the list says "Not set" and names them, so nobody is forgotten.
- `payList` gives the people in the list and the others. The Excel, the PDF, All payslips, the salary table of Housekeeping and security, the Salary page and the app of the other owners all use it, so they always show the same people. Under the list stands how many are left out and why, without names. On the screen the others are in a closed box, **Not in the salary list**. The sums do not change, because the others have ₹0.
- The registers by law keep everyone, because the law asks for it. The bank list has its own page with the reason for each person who is not in it.
- The Excel starts with name, Job Role (the designation on the payslip), PAN, the last 4 digits of Aadhaar, account number, IFSC, bank, name on the account and mobile. UPI ID, UAN, ESI number and **Still needed** come only when somebody has something there. Then the days and the amounts, as before.
- The PDF has the same in two tables for each store: the pay, and on a page of its own the PAN and bank details with the amount to pay.
- What nobody typed stays empty and is named under Still needed. Bank details that the person changed and nobody checked are named there too.
- The file is private now, so the app asks before it makes it, as for the bank list. Managers cannot get it.
- `node test/salarylist.browser.mjs` makes these files with one person of every kind and reads them again. It needs no database, only `pdftotext`.

## The Salary page: two small buttons, and the sum that opens
- Since 29 December 2026, as the owner asked, the long notes about days not reported and about salary that is kept back are no longer on the Salary page. Two small buttons stand there instead, each with the number of people and the amount, and each opens a page of its own (`paygaps.js`). A button shows only when there is somebody.
- **Days not reported** (`noreport`) has the whole amount and everyone with such days, the most days first. A person opens to the calendar of their salary month, for housekeeping and security the 1st to the last day. A tap on a day marked NR says what it was, in the same form as Attendance. A closed month has no such button, because its list is fixed. Only while housekeeping and security are still open in it, it stands there for them.
- **Notice not served** (`nonotice`) has everyone whose salary is kept back: how they left, how much of the notice they served, every line of the salary, and if it is settled. From there it is settled, or paid after all (`leave`).
- With All stores chosen, both pages have a line for each store. Only an owner with full control sees them. The other owners land on their own salary page.
- The sum (`sumCard`) is closed at first and shows the base salaries, what is paid, and a bar with what was taken off. A tap opens every line, first earned, then taken off. Each bar goes on where the one before stopped. It stays open when new numbers draw the page again, and the lines run in only after a tap. A phone that is set to less motion shows them at once.
- `node test/paygaps.browser.mjs` checks the buttons, the sum and both pages, and needs no database.

## The pay of a day and the attendance bonus
- The amount typed for a person has the attendance bonus inside it: 22,000 is 21,000 base and 1,000 bonus. One day is the base ÷ the days of the salary month, 21st to 20th: 21,000 ÷ 30 = 700, and 21,000 ÷ 31 = 677.42 (`cfg.divisor` is `'month'`). The screens show the paise and how the day is worked out (`dayRs`, `div` in the row).
- Since 29 December 2026, as the owner asked, the salary for the working days is the paid days × the pay of a day. A half day is 0.5. Which days are paid depends on the work (`paysOf` in `core.js`):

| Who | Paid days | An absent day |
| --- | --- | --- |
| Packers, putaway, return associates and others | present, absent, weekly off, paid leave | the 1st and the 2nd take ₹500 each from the bonus, and from the 3rd on each takes one day of salary |
| Shift incharge | present, weekly off, paid leave | is not paid, and nothing more is cut |
| Housekeeping and security | present | is not paid, and nothing more is cut. Weekly offs and leave are not paid either |

- The absent days are inside the paid days, so the days that are cut are taken once: with 11 absent days, 9 days are cut (`absCut` for `absN` days in a row of the list). On 28 December 2026 the salary left out all 11 and the 9 were cut on top. `ABSENT_CUT` (500) and `ABSENT_FEW` (2) in `core.js` are the rule. The count starts again on the 21st, and the costs of a part of a month count the absent days before it too (`overDays`).
- A salary of 22,000 in a month of 30 days: 1 absent 21,500, 2 absent 21,000, 3 absent 20,300, 4 absent 19,600.
- Who did not come on a single day of a salary month gets nothing for it, neither for the absent days nor for the weekly offs. Without this, someone who never came would be paid for days absent.
- What is left of the bonus is added to the salary: ₹1,000 with nobody absent, ₹500 for 1 day, nothing for 2 or more. Someone who joined during the month has the whole bonus too, not a part of it by the days (`bonusShare`), as the owner decided the same day. Never more than the bonus is taken from it, and a bonus larger than ₹1,000 keeps the rest.
- It is the same in every month, before and after, as the owner asked: also a month that is running shows ₹1,000 and −₹500 from its first days on, and days not reported change nothing. Only for someone who leaves in the month the bonus and the ₹500 both go by their days.
- For the salary of some days of a month (the comparison with Zepto's amounts in `zpay.js`, and the alert of a loss) the bonus is counted by the days, so that the first day of a month does not carry the bonuses of the whole of it (`byDay` in `payrollRow`, used by `earned` in `books.js`). At the end of the month both are the same.
- `offN` in a salary row is how many days took ₹500. A row without it was saved under the rule before (half of the bonus for 1 or 2 days, none for more), and its slip keeps those words and numbers.
- Leave that is not paid (`U`) is an absence. Half a day of work is not: it costs half a day and leaves the bonus. Someone who was absent or off on every day of the month gets no bonus.
- A shift incharge has no attendance bonus. The whole salary is base pay, also when a bonus was typed for the person before (`noBonus`, `cfgOf`). Housekeeping and security have none either. The day of pay that is cut from the 3rd absent day on is not for them, not for pay by the day, and not for who is on Zepto's payroll. PF, ESI and professional tax, where an owner turns them on, are for the salary after this cut.
- Who left, or moved to or from Zepto's payroll, has the part of the bonus for their days, and the same rule for it. A month that was closed before keeps its numbers.
- A new offer letter says this rule (`attname` in `letter.js`). A letter that was made before keeps its words, so whoever has an older one should get the new rule in writing.
- What Zepto gives the franchise (`zpay.js`) has Zepto's own rule and did not change: one absence loses all of Zepto's bonus, and who joined during the month brings only a part of it.
- `test/workdays.test.mjs` checks who is paid for which days, also with 1,600 made-up months of four teams, and `test/attbonus.test.mjs` the bonus. `node test/absent.browser.mjs` checks the screens of the owner and the staff app. It needs no database.

## Paid leave
- Everyone has `leaveMonth` (1) paid leave in each salary month, from the month the store's salary counts from. Someone new gets the first one after a month of work, as the owner asked on 28 December 2026: joined on 4 December, the first one is there from 4 January (`leaveStart`). One that is not used is kept for the months after, without an end, so after two months without a leave three are paid in the third. More, Rules, Salary has the number.
- A day of leave (`L` in Zepto's report or in the roster) is paid while one is left, the earliest day first. After that, and before the first one has come, it is `U`, and for salary it counts like an absent day: for the attendance bonus and the cut from the 3rd day on, and for a shift incharge it is not paid. Housekeeping and security have no paid leave. `leaveIn` in `core.js` works it out. Nothing is stored, so it is right again after every upload.
- Absent is never turned into leave. An owner can: choose Paid leave on the day, or approve a leave request. An approval has three choices: only the paid leaves they have (`paid: 'rule'`), pay every day (`true`), do not pay (`false`).
- A month that is closed counts the leave that was paid in it. The days of older months that are not closed are loaded too (`leaveFrom`, `leaveDays` in `data.js`, `load` in the service), because the leave left depends on them.
- The store report has no attendance of its own. Attendance comes from Zepto's report, the roster and marks set by hand.
- `paySpan`, `payMonth` and `payDate` in `core.js` are the only places that know the dates, with `cfgOf(D, person)` for housekeeping and security. Salary, payslips, registers, weekly incentives (by their Sunday), final pay, housekeeping and the staff app all use them. Every day is in one salary month only.
- Zepto's bill, GST, the profit and the monthly store report stay on the calendar month. The two calendars meet in `app/js/books.js`, and `profit.js` and `bank.js` show it in both apps:
  - **Final profit of November** = the final net payout for 1 to 30 November, less the whole salary list of November (21 October to 20 November, paid on 6 December), less the costs of November. The days after the 20th are in the next list and come off the next bill, so each list comes off one bill only. If the salaries were not in the app, the total that was typed by hand is taken.
  - The whole list counts from the start, also while a part of it is not paid yet. The opened line says how much is paid, if the list is not closed yet, and if someone in it has no salary.
  - A store that opened after the 20th has no list with the name of its first month (`early`). Those days are in the next list.
  - **Before the bill** the same rule, only what Zepto pays is an estimate: as much as on the last bill, or by the payment terms. While the salary list still runs, what Zepto pays and the monthly costs are counted for the same part of the month as the list has (16 of its 30 days, `share`), or the first days of a month would show a loss that is none. Once the list is over, on the 20th, the whole month is counted. Without a bill, an older bill or terms, or without salaries, no profit is claimed.
  - **Payment dates**, a closed box: Zepto's money by the 5th (`zeptoDay` in the salary rules), the salaries by the 6th, GST, other costs, and what is yours. After the bill is in, what is yours is the final profit, less income tax cut by Zepto.
  - **Month by month** and **Next dates** use the same numbers. Use `profitOf(store, month)` on a screen, never `C.profit`: that one does not know a month whose salaries are missing, and before the bill it counts the salary by days, not by the list.
  - The alert about a month heading for a loss still uses its own estimate, so it can differ a little from the Profit page.

## Zepto's attendance report
- Staff, Attendance, Upload Zepto's report (`attup.js`, read by `readatt.js`): one row for each person and day, headings in any order. Owners with full control and store managers can upload. The same days can be uploaded again.
- The column `muster_payable` decides, for everyone (`dayMark`): 1 is a full day, 0.5 half a day. At 0 the status says why: WO is a weekly off and is paid, L is a leave (see Paid leave), anything else is an absent day. That is also so for F, when someone punched in and the punch-out was missed (Zepto writes 15 hours between the punches): the owner chose on 28 December 2026 that such a day counts as absent, however many hours were worked (`noOut` only picks the words). Pending with 0 stays open. A weekly off with 1 is a worked day. The hours are only shown.
- A day between two of someone's own days that has no line in the report (`z` is `-`) has no payable, so it is not reported: nothing is paid for it and nothing is cut. The uploaded roster, an approved leave or a mark by hand still decides it, and a planned weekly off is paid. It stands among the days to look at until then. Before, it was an absence, and days saved then have `a: 'A'`, which is not read any more.
- When Zepto says absent or F and the roster has a weekly off, the day is not paid by itself. It is named among the days to look at, and an owner can choose Weekly off.
- `test/muster.test.mjs` checks each kind of day, from the file to the salary.
- Days without the payable (saved before the app kept it, or a file without that column) follow the status. `noPayable` finds them, and Attendance, Salary and Close the month ask to upload the report again.
- Marks are kept in the record of the day: `att[person] = {a, p, h, w, z, fix, note}`: `p` is the payable, `z` the status. `fix` is a mark set by hand and always wins. Zepto's report wins over the roster and over marks in old shift reports. Overtime of a day is typed in the same place (`ot`, in hours). An approved paid leave stays paid.
- `DH_` people (Zepto's own roll) and `FLEX` people are left out, and also the days someone worked on Zepto's roll before coming over.
- Joining dates and Zepto IDs are filled only when empty. A joining date later than a day the person already worked is put right.

## Salary paid, payslips and registers

- Payments are in `wages/<store>_<month>`: amount, date, way and reference for each person. A month can be paid in parts. The person sees each payment in the Staff app.
- The payslip follows Form V, and the Excel registers follow Forms I, IV and IX, of the Code on Wages (Central) Rules, 2026. Karnataka's own rules were still a draft in December 2026: check them again when they are final.

## How the Excel files look

- `sheet.js` writes every Excel file, and `fit.js` measures the words first, in the letters of Excel: a column is as wide as what is in it, and long text goes on in a second line. The width in `T(name, width, kind)` is only a wish, kept by columns that are empty.
- The files are mostly opened on a phone. At 100% it shows only about 29 units of width, and about 60 at half the size (measured on an owner's phone, 29 December 2026). So at most 22 stand still at the left: with more, nothing else can be seen beside them. The names there go on in a second line when they are long, and when that is not enough one column less stands still.
- The heading and the notes are one box across the sheet, as wide as a screen at half the size, never squeezed over the first column. Everything above row 5 stands still, so each line saved there is a line more of the list. Row 4 always has the names of the columns.
- Put first what a person needs first. Bank transfers starts with name, account number, IFSC and amount.
- `test/fit.test.mjs` checks this.

## Adding people

- `people.js` reads a list from Excel, CSV, PDF, a photo or pasted text. What is missing stays blank, what is not clear is said, and nothing is guessed. `addmany.js` is the screen.
- `qr.js` opens the square code on an Aadhaar card on the phone: name, parent, birth date and address. Only the last 4 digits of the number ever leave it.
- The address of a store is set once, only in Add store or Edit store, and must be filled there. `place.js` checks it and takes the city and PIN code off the end of a pasted address. It is used on every person's page, in the person form, in the Staff app, and in every letter, payslip, register and invoice. A person who moves to another store gets that store's address.
- When an address changes, the owner is asked whether offer letters that are not accepted yet go out again. An accepted letter never changes.

## Papers read from photos

- `readid.js` finds the numbers on a PAN card, Aadhaar, passbook, cheque, UAN or ESI paper. `papers.js` fills the boxes. The reading happens on the phone.
- `readphoto.js` looks closely: `level.js` turns the paper upright and level, `bankread.js` finds account number, IFSC and name by their labels, and each number is read again enlarged, in eight ways. A number is only shown as sure when most looks agree. Otherwise its box says to check it. A debit card gives no number. Old IFSC codes of merged banks are explained.
- The address on an Aadhaar back comes from its square code (`qr.js`). `codebox.js` finds where the code is. `qrhard.js` opens worn or squeezed codes, also with a camera flash on them, and only gives text when the code's own spare data and check sum prove it right. If the code cannot be opened, `home.js` reads the printed lines under "Address:" and nothing beside them.
- Who the card names comes from `relation` in `home.js`, for the square code, the printed words, a PDF and the front of an old card alike: S/O, D/O, W/O, C/O and H/O, the ways a camera misreads them (`$/O`, `SIO`, `VV/O`), and words such as Father, Mother, Husband and Care of. New cards often say only C/O, also for a father. Then the father on the PAN card counts, or it stays Care of. Where a card says Father or Mother, the gender makes it son or daughter.
- The name ends at the comma. Without one it ends at the house number or at a word such as House or Near (`nameIn`), so no part of the address is lost. A small l at the beginning of a name, before a consonant, is a big I: Iyer, Irfan.
- `tellHome` also reads the letter that names every part (VTC, PO, District, State, PIN Code), knows old names of states, and holds the PIN code against the state. What does not fit together gets `ask`, and the box says to check it.
- A name is held to more than an address: when nearly all looks do not read it the same way, its box is marked too. Clear words that stood under Address on the whole card must be in the result (`gone` in `readphoto.js`), so a lost line is noticed.
- An Aadhaar card is never a debit card. Its virtual ID has 16 digits, and specks of the square code can look like the word Visa (`isCard` in `bankread.js`).
- `test/home.test.mjs` checks these rules. `test/mkhome.py` draws cards with two columns, C/O cards, the e-Aadhaar letter, old fronts and names without a comma, and `test/readmore.py` reads them. `SEED=5 python3 mkhome.py /tmp/ah5`, then `CARDS=/tmp/ah5 python3 readmore.py`, does it with random people, places and prints. After a change here, use a number that nobody has used before.
- `test/mkbank.py` and `test/mkback.py` draw such papers with made-up people, photographed in ten ways. `test/readbank.py all`, `test/readhome.py`, `test/readbank.test.mjs` and `test/paperforms.py` check them.
- Each number is read twice in different sizes. If the two differ, a third reading decides and the box is marked.
- `reader.js` is the one reader of words for every screen that takes a photo. Its files are big (4.4 MB). They come once, in pieces that the phone keeps, also when the internet breaks off or the app is updated (`sw.js` leaves the place `reader-…` alone). They are fetched ahead when the Papers of a person are open. While a photo waits for them, the screen says how much has come.
- On a phone with 6 cores or more, two looks are read at the same time (`together`). The search for a worn square code runs beside them (`qrwork.js`) and is not waited for when the printed words were surely enough. Stop ends everything at once, and a reader that falls silent for 50 seconds is started again.
- A file in `vendor/ocr` that changes needs a new name and the next number in `KEEP`, because phones keep these files for a year. `test/reader.test.mjs` checks the sizes, `test/reader.browser.mjs` weak and broken internet, Stop and an app update.
- An Aadhaar photo is only read, never sent or kept. Copies of other papers are in the private folder `proof/papers`.

## Points and prizes from the store report

There is no report for each shift any more. Once a day the packers' list and the putaway list of the whole store are uploaded (see The two lists of the whole store), and everything comes from them. Shift reports that were saved before stay readable on the page of their day, and their numbers still count for their week.

- `readzepto.js` reads the lists. `grid.js` finds the boxes, every number is read at least three times, and the putaway numbers must add up to the Grand Total. What is not clear is marked, never used silently. Names that are cut off by their box are matched by their beginning. A name that is not in the staff list is asked once and remembered on that phone.
- `scoreDays` puts each person's numbers in the shift that the roster gives them that day. The end of a night shift, in the next day's list, goes to that night. The incharge of that shift gets the points of its people.
- Points, from the week of 21 December 2026 (`POINTS_FROM`): a packer gets 60 for reaching the IPP target in a shift and 40 for the orders target (`PT`), all or nothing. Half a day in Attendance is half the orders target. The week is the average of the shifts, and `minScore` (70) can win. The same points: whoever is further above the IPP and orders targets (`over`, weighted 60 and 40) comes first, then more shifts. So there is always a 1st to 5th place.
- Putaway has only a quantity: the whole target in a shift is 100 points (`PUT_PT`), half of it 50. The week is the average of the shifts, and `minScore` (70) can win, as for packers. So with a target of 1,500, an average of 1,050 a shift is enough. Until 29 December 2026 the whole target was needed; the owner changed that for every week from 21 December that was not confirmed yet. `test/putwin.browser.mjs` checks the screens.
- Return associates are in the list of the work they did, see Return associates.
- A False scan or Safety warning means no prize in that week.
- Earlier weeks, and packers without any target, count the IPP and orders against the best in the shift.
- **Shift % and the Defect % of a person are not used anywhere** since the end of December 2026: not read from a photo into the app, not saved, not shown, no points, no target, no alert. Numbers saved before stay in the record and are ignored. The store's own lines Total Defects, DH Defects and CAT Defects stay in Store metrics. To bring one of them back, start at `PT`, `packNums`, `GOALS` and `ASK` in `core.js` and `LISTS` in `daybox.js`; `readzepto.js` still recognises the columns.
- `test/mkzepto.py` draws such lists with made-up people. `test/zepto.test.mjs`, `test/points.test.mjs` and `test/readzepto.py` check all of this.

## Adding many people

- `readpeople.js` finds out what each column of a list is, by its headings, in any order: name, work type, pay, mobile, and the other details such as address, PAN and bank. A heading can also be the work type itself, such as Packers and Putaway with names below. `people.js` then checks each detail. Zepto's own roles are known too: FR_Associate and FR_Packer are packers, FR_IB Associate is putaway.
- A photo of a staff list is read by `readlist.js`, box by box, with or without lines, also from a slant. A number counts only when at least four readings are the same, in a very small picture only when all are. A mobile number must start with 6 to 9, the fifth place of an IFSC is 0, an Aadhaar number checks itself, and a ₹ that was taken for a 2 or 3 is noticed. What is not certain stays blank, and the person's line says what was seen. A passbook, a cheque or a filled form is about one person: `isPeople` turns it away, so nobody is made out of its lines. `test/readlist.py` draws such lists and reads them, `test/readlist.test.mjs` checks the rules.
- Someone who is in the app already (same mobile, Zepto ID or name) is not added twice: only empty details are filled. The same name with another number is switched off until someone switches it on.
- No shift is asked for. A new person has none until the roster gives it: `shiftOn` for one day, and `rosterMoves` when one shift fills the week. Nobody is marked present by themselves.

## Rosters

- Staff, Upload roster: one photo or file for each shift (a Zepto screenshot, a photo, Excel, CSV or PDF), or all of them at once. Every name in it gets that shift for the week. An owner with full control, the store's manager and a shift incharge can do it. It can also be tapped in by hand.
- The same sheet is uploaded again each day. Its days say Present, Absent, Leave, Half Day or Week Off, by word and by colour. `grid.js` finds the table in the photo by its lines, also when it is tilted, dark, shaken or a little blurred: it measures the blur on the lines and undoes it. `readgrid.js` reads every box and checks each answer in two ways: name with Zepto ID, word with colour, date with the dates beside it. What does not agree is shown with that piece of the photo and asked.
- Sheets that a store makes itself in Excel are read too, as a photo, a screenshot or the file. `readsheet.js` holds the rules: what a heading means, dates in any form, and what a box says. The shift can be a letter (M, E, N), a word, the hours (`6AM - 3PM`, `14:00-23:00`), a column of its own, or a title above the people. The hours are matched to the shift of the store that covers most of them. The weekly off can be in the days, or in a column as a day or a date. Someone without one has none, and that is said, not asked.
- Names below the name of their shift are read as well, side by side (Morning, Evening, Night) or one shift after the other (`underTitles` in `readshift.js`). In a photo a title counts only when two readings say it. Below a title that is not clear, people are asked for their shift instead of getting the one above.
- Each day has its own shift, so a week can hold Morning and Night. In a sheet of a month the week on the screen is shown, and the other weeks from today on are saved with it.
- `alike.js` puts boxes that look the same in groups, reads a few of each and lets them vote, so one box that was read wrong does no harm. Dates and hours are read one by one. `rosterfile.js` tries the ways in turn: boxes, columns of words, lines of words.
- Letters that nobody knows, such as `G1`, are asked once and kept on that phone.
- Weekly offs go on the date in the sheet. When a date is missing in between (26, then 28), the app asks once which day it is. A day of the next week is saved in the next week.
- Attendance is kept in `m` of the roster (`010-roster-marks.sql`). `attendance` in `core.js` uses it for salary, for days that are not in Zepto's own attendance report: that one comes first. Leave in the roster follows the paid leaves of the month, like leave in Zepto's report. Present and absent cannot be set for a day that has not come.
- Once Zepto's report has a day, the roster shows present, absent, half day, leave and weekly off from it, in both apps and in the Excel and PDF files. `zeptoMarks` reads them when the roster is shown, so there is no second copy: a new upload or a change by hand is there at once. The planned shifts stay, and such a day can only be changed in Attendance.
- A Zepto ID that was read clearly fills the empty place of that person, never one that is taken.
- `test/mksheet.py` draws such sheets with made-up people and damages them. `test/rosterdays.py`, `test/readphotos.py` and `test/attack8.mjs` check all of this. `test/mkweek.py` draws the sheets that stores make themselves, `test/readweek.py all` reads them, clear and damaged, and `test/rosterweek.py` uploads pictures and Excel files on the real screen. In all of them something read wrong and not asked must be 0.
- `readshift.js` reads one shift by its words, when there is no such table: names, employee codes, roles, and the weekly offs when the days are there. `readroster.js` reads a whole week in one file. `roster.js` is the screen in both apps, and the service saves it (`roster-save`).
- A name counts only when it fits one person and nobody else is close. Anything else is asked, and the answer is kept on that phone. One person in two shifts must be settled before saving. A day that is over and already in the roster is not changed.
- The photos are kept in the private folder `proof/roster/store/week`. The file name says the shift, the time and who added it, so there is no list in the database. `test/attack7.mjs` tries to break who may see them.
- Each person whose days changed gets a message in the Staff app. Attendance starts with the roster.

## Housekeeping and security

- They have no login and are not in scores, prizes or reports. The manager marks their days, and the owners set their salary. Only the days they came are paid: present and half days × the pay of a day.
- Their salary is for the month of the calendar, the 1st to the last day (see The salary month).

## Leaving and final pay

- Notice days are counted from attendance. Absent days do not count.
- Since 28 December 2026, as the owner asked: who serves the whole notice gets the salary for the days they worked. Who leaves before it is over, or just stops coming, gets no salary. `noticeMissed` in `core.js` is the rule, and `cfg.noNotice` the setting (More, Rules, Salary): `'none'` is this rule, `'days'` the one from before, a day of pay for each day not served and at most half of the month.
- "No salary" is everything that is not paid yet: the month with the last day and the month before it, with their incentives. What was paid stays paid, and a part that was paid stays too. Nothing is ever asked back except an advance that is larger than the salary.
- Someone who resigned and is still coming is paid like everyone, because they may serve it all. The salary list and Pay everyone left name them. Someone who stopped coming is kept back at once, also before they are marked as left.
- Not touched: a notice of 0 days, a job that the store ended (the days worked and the notice are paid), and people on Zepto's payroll, who get only incentives from here.
- Every list reads it from one place. `keepBack` puts `held` and `notice` in a salary row, so the list, the bank file, payslips, registers, profit, books, savings and the person's own app have the same number. A closed month is read with `shutList`, never from `D.closed`: someone in it who left later, before they were paid, is not paid from it by mistake.
- The final pay page shows what is kept back and is saved once. For one person the owner can choose otherwise there: cut by the law, cut another amount, cut nothing, or pay the month before. What is saved there (`D.final`) counts, whatever the setting says later. Someone who comes back and leaves again needs a new one (`finalOf`).
- A day that nobody reported is not paid and not cut, also in the notice. Someone whose salary is kept back gets nothing for a report that comes later, so `noMarks` and the final pay page do not ask about their days.
- **The law.** The Code on Wages asks for days that were worked to be paid, within 2 working days of the last day, and lets all cuts together be at most half. Letters that were accepted before say "notice or salary in lieu". So this rule can be challenged. The app says so on the final pay page and in the setting. Ask a CA or a lawyer.
- Staff are told: in the message when the notice starts, on the notice card and in the form to leave (all four languages), in the store rule, and in one more line of clause 12 in new offer letters (`nonotice` in `letter.js`). A letter that was made before has no `nonotice` and keeps its words.
- `test/notice.test.mjs` checks this. `test/core3.test.mjs` checks the rule from before, as a setting.

## Help desk

- Table `help`. Staff ask in their app; the store manager and owners answer. "Only the owners can see this" hides it from the manager. `test/attack4.mjs` and `test/attack5.mjs` try to break these rules.
- In a conversation only the messages scroll, in the Staff app, for a store manager and for the owner. The bar with the name, the box to write in and the menu stand still. `body.talk` in `kit.css` makes the page as high as the screen, and `#chx` between the bars scrolls by itself. `talk` in `chat.js` puts the messages in: it opens at the last one, a new one comes into sight by itself, and whoever reads older ones is left there. What is on the screen already stays, so photos do not load again.
- The keyboard covers a page without making it shorter. While someone writes, `room` in `kit.js` gives the page the height that is left. The menu, the buttons of the bar and the ready answers make room until the keyboard is gone.
- `node test/talk.browser.mjs` checks all of this on three sizes of screen for all three. It needs no database.

## The offer letter
- The words are in `letter-text.js` and nowhere else. `letterHTML` shows them on screen, with the look in `kit.css` under "the offer letter". The Word file is made from the same words with `node online/letter-make.mjs`, which writes `online/letter-template.docx` and `app/js/letter-file.js`. Run it after any change of the words.
- Above the letter is the offer in short (`letterShort`): job, salary, joining date, shift and weekly off, in the language of the Staff app. It says only what is in the letter.
- A letter that was sent or accepted before has the new look too, but its own words and numbers.
- `node test/letter.test.mjs` holds every word on screen and in the Word file against `letter-text.js`, for new, older and accepted letters.

## The store report, once a day

- Zepto gives orders (OPD), items in one order (U2O), RTO returns, losses, late orders, the lines of its Outbound screen and the Dashboard numbers for the whole store after the day ends, never for one shift. They have a screen of their own, **Store metrics**, in both apps. Any shift incharge, the store manager or an owner adds them. Every number is optional (`DAYNUMS` in `core.js`), and an owner can add boxes of his own (`cfg.dayMore`).
- **Items sold** is always OPD × U2O (`soldOf`). It is a locked box, it is worked out when it is read and it is never saved. Without an OPD typed, the orders of the packers' list are used. Without a U2O there is no number. Read it with `dayOf` or `withSold`.
- **Sales** is asked only where it is needed: in a store that is paid a share of its sales (`wantSales`). Every other store sees RTO in its place.
- **From Zepto's Outbound screen** (group `out`) has the lines of Metrics, Outbound, in Zepto's order and with Zepto's names. Photos of 19 to 25 December 2026 gave two sums that are true on every day, and `dayOdd` asks to look again when they are not: Total Defects = DH Defects + CAT Defects, and Complete Manual FCC = Auto FCC + Manual FCC. The other lines do not add up in Zepto either, so they are not checked.
- `core.js` is also inside the `join` service, which drops numbers it does not know. After a new box in `DAYNUMS`, or a new rule for one, publish the service first and the site after it.
- It is kept as `shifts['*']` of the day, so sending, checking, proof, the log and the lock work like for a shift. `eachShift` never gives it. Read the numbers of a day only with `dayOf` or `storeDays`: the store report comes first, then what a shift report from before has.
- Profit, payouts, the bill, alerts, the daily message, Today, the store page and the monthly files use `storeDays`. A day can have a report once it is over, or from 8 in the evening (`dayReady`).
- A shift incharge has no report from Zepto. The 100 points come from the people of their own shift, by the roster (`SIP` in `core.js`): IPP of the packers 42, their orders 28, quantity of each putaway person 30, each against its minimum target. A part without numbers is left out. Weeks before 21 December 2026 keep the earlier parts (`SI`), with 20 for the store report.
- Nobody wins a putaway prize without a minimum quantity, from the week of 21 December 2026 (`noMin`). Owners set it in Minimum targets. "No minimum" for one shift is still possible.
- `test/storeday.test.mjs` and `test/storeday.py` check all of this.

### Whole store, Store metrics

The store report has two parts in both apps. Tap one of them at the top, or swipe left and right. Store metrics also has its own button on the first screen, on the store page and on the page of a day.

- **Whole store** has the two lists (packers and putaway), **Store metrics** the numbers of the day and the Outbound photos. Both are the same record, `shifts['*']`: `people` and `rest` are the lists, `n` the numbers. There is one check for both.
- What is typed on one screen stays while the other is open, and one Save or Send takes both along. In the owner's app `ui.rep` keeps `dayDirty` for the numbers and `listDirty` for the lists; `met` says which screen is open. In the staff app it is `S.whole` and `S.met`, and `SD.hand` is set when something is typed that the photos do not keep.
- An incharge always sends the whole record, so `freshen` in `me.js` first fetches the day again and puts in only what was changed here. Two people can each send one half of a day without losing the other's.
- Numbers that an owner adds to an incharge's lists are no check of those lists: the report stays the incharge's and still waits. Remove takes away only the part that is on the screen.
- Once the owner or the manager has saved a day, or it is checked, an incharge can no longer send anything for it (`locked` in `daySheet`, and `report_save` in the database). So the lists of the day come first, or the owner adds them too.
- `sideways` in `kit.js` does the swiping. It leaves alone whatever slides by itself, the edges of the screen (the phone's own back gesture) and a box that is being typed in. The row of days (`dayStrip`) can be pulled only in the way that is left, because a browser goes back a page when a row is pulled past its first item.
- `test/parts.py` checks all of this with two people and with a finger.

### Photos of Zepto's Outbound screen

One photo of Metrics, Outbound (Last 7 Days) has the numbers of 7 days. **Outbound photos** in Store metrics reads the dates and puts every number into its own day, in the owner's, the manager's and the incharge's screen. Up to 10 photos can be picked together, also straight photos of a laptop and screenshots, and together with the two lists: each goes to its own screen, whichever button was used.

- `readmetrics.js` does the reading, on the phone. The words of the picture give the dates and a first idea of the table (`findTable`), the print itself gives the exact one (`refine`), and the table is laid flat. Every box is read three times or more. A second reader learns the shapes of the digits from the clear boxes of the same photo (`learnDigits`) and reads every box again.
- `joinMetrics` puts all photos together and checks: columns are days in a row, a percent is a whole number of orders, Total Defects is DH and CAT, Complete Manual FCC is Auto and Manual FCC, and two photos of one number say the same. What stays unclear is marked and shown with its small picture. It is never saved before a person looked at it. A dash in Zepto means 0, so 0 is saved, and a saved number that would become 0 is asked about like any other change. A `-` typed in a box is 0 too. Only a day that has nothing but dashes stays without numbers. A dash for the orders or the items in one order, on a day that has other numbers, is marked to be checked.
- The start of the names is measured on every photo, because it depends on the width of the screen. A name whose beginning is cut fits several lines and is not used alone. A line the app does not know is named to the person, and can be added as an own number with the name it has in Zepto.
- `outbound.js` keeps what was read for all days until it is saved. The days stand side by side, each with how it stands: new, changed, to check, saved or empty. One button saves or sends all of them; numbers that change are shown, old and new, and asked about first. The days of a manager or an incharge each get the photos that show them as proof. An incharge can send only the days that the service allows, today and the two before.
- Weeks and months, photos without dates and photos of other screens are refused with a message that says what to do.
- `test/mkmetrics.py` draws such photos with made-up numbers. `test/metrics.test.mjs`, `test/readmetrics.py` and `test/outbound.py` check all of this. Real photos do not belong in this repository.

### Zepto's shrinkage and DQ loss files

Zepto gives two Excel files a month for a store. **Shrinkage and DQ loss files** in Store metrics takes both together, in the owner's, the manager's and the incharge's screen, and fills Shrinkage and DQ loss of every day in them. They can also be picked together with the photos.

- `losses.js` knows a file by its headings, also as CSV. Shrinkage is the sum of `inhouse_net_amount` of a day, with the sign of the file: minus on some days and plus on others. DQ loss is the sum of `dq_value`. The second sheet of the shrinkage file, a summary of the month, has no days and is not used.
- **Signs:** DQ loss, expired and damaged stock are money lost, so every screen, file and message shows them with a minus (`MINUS` and `shown` in `core.js`). They are kept as the amount without a sign, and a box takes them typed with or without the minus. Shrinkage (`UNDER0`) is kept and shown as it is in the file: a minus counts as lost, a plus as found. All losses together is the plain sum of what is shown. In the code `loss` is the money lost, above 0.
- A day between the first and the last one without a row had no loss: 0. The day on which the shrinkage file was made was not over, so it is left out.
- They are for the daily store metrics only. Zepto's monthly bill has all losses in it, so the profit never has them as a cost. Only for a store that lives on typed payment terms, while there is no bill, they are taken off the estimate of what Zepto pays (`took` in `profit` of `core.js`). There a plus in the shrinkage only takes away from the minus of other days and is never an income (`lossSum`).
- What was read goes the same way as the photos (`outbound.js`): the days side by side, one button for all of them, saved numbers that change are asked about first. The file is downloaded again every day, so the newest one replaces the one before it.
- A file of another store of the same owner is refused by the name in it. The proof of a day is a small file with only the items of that day.
- `sheet.js` reads a big sheet as text (`quickRows`), because the browser's own way needs several seconds and a lot of memory on a phone.
- `test/losses.test.mjs` and `test/losses.py` check all of this with made-up files. Real files do not belong in this repository.

### The two lists of the whole store

Once a day Zepto also gives the packers of the whole store (Packer, IPP, Orders) and the putaway of the whole store (user, Sum of transactionQty). Both are uploaded together under Whole store, in either app, and everyone in them is filled in at once.

- They are kept in `shifts['*']` as `people: {staffId: {ipp, orders, units}}` and `rest: [{name, ...}]` for names that are not in the staff list, so the totals stay those of Zepto. Someone added to the staff later under the same name gets the numbers by themselves (`wholeOf`).
- `strangers` gives the people of the lists who are not in the staff list, and the ranking offers to add them.
- The lists say nothing about attendance or pay.
- `readzepto.js` checks every number against the colour behind it, because Excel colours a number by its size. A number that does not fit its colour is read again, or marked for a person to look at.
- The photo of one shift's packer report (it has a Shift column) is refused, with the words why. The same photo for two days is noticed (`sameWhole`).
- **Minimum targets** ask only for what the reports have (`ASK`): IPP and orders for packers, the quantity for putaway. An older limit on defects or wrong items asks for nothing (`goalNow`).
- On the screen the two lists stand side by side, Packers and Putaway: a tap on the name or a swipe goes from one to the other (`wholeLists` with the `tabs` of `kit.js`), in both apps and in the owner's check. The names stay on top of a long list, and a new photo opens the list that was read. A packer has two numbers, so `compare.css` has a layout for two (`.wt.n2`): another number needs its own.
- The ranking in both apps shows these numbers under each name (`rowNums`).
- `test/whole.test.mjs`, `test/whole.py` and `test/readzepto.py` check all of this, and `test/lists.browser.mjs` the swipe with 31 packers and 16 for putaway.

## A person's own screenshot after the shift

After the shift each packer sends a screenshot of the screen **Shift Details** in Zepto's Thor app, from the staff app (home screen, or More, My shift numbers). The phone reads Orders, IPP and the time it was refreshed. The person checks the two boxes and sends. The defects on that screen only help to recognise it. Putaway staff, return associates and shift incharges can send one too, but are not reminded.

- `readthor.js` reads it. The labels are found first, then each number is cut out and read again at least three times, and the reading must fit the shapes that are there: how many digits, where the point is, how many holes. What is not clear is marked and must be looked at before sending. Another picture is refused, and the numbers can be typed; the owner sees which ones were typed.
- A photo of the phone works too, not only a screenshot. The picture is turned level and its light is made even (`straight`, `evenOut`), and all distances are measured in letters, because the phone can be a small part of the photo. Where Orders and IPP are too soft to read, their place comes from the other words of the screen (`thorGuess`) and the two labels are read again close up (`thorLabel`): at least one must be read, and the other must have the right length. Otherwise both numbers are marked, and a number under a label that does not fit stays empty.
- When digits touch, or a hole comes and goes with a little less ink, their shapes prove little. Then five readings of two kinds have to agree, and nearly all others with them. Two thin digits side by side, as in 11, are read one by one. A value with fewer digits than can be seen is never filled in. The refreshed time stays empty when its letters are only a few dots tall.
- The screen shows no name and no date. The person is the login. The day comes from the name of the file or its time, together with the refreshed time and the shift (`ownDate`). The person can change it. Today and the two days before can be sent.
- It is kept in `days/<store>_<date>` as `own: {staffId: {v, rt, at, n, shift, hand, f, was}}`. Only the service writes it (`own-save`), and only for the person who is logged in. Up to 12 photos a person a day, in the folder `self` of `proof`. A checked report closes the day for changes.
- When the whole store's lists are there, `ownResult` compares them: **Matches**, **Different**, **Only a part** (refreshed before the shift ended, or a shift that goes past midnight), **Not in the report**, or **Waiting for the report**. Small differences from rounding are allowed. It follows every later change of a report by itself.
- The person sees the result on their own page. The shift incharge sees the whole team below the numbers they fill in, who did not send one, and is asked again before sending when numbers differ. Owners and managers see it on the report's card, in the report editor and in the log. The same numbers and time from two people, or on two days, are pointed out.
- Points, prizes, attendance and pay come only from the reports. The screenshot fills only the person's own day view where the report has an empty box, such as Orders.
- `test/own.test.mjs` checks the rules, `test/attack10.mjs` tries to break the service, and `test/own.browser.mjs` goes through the screens of all roles. The last two need `fresh.sh`.
- `test/readthor.py` reads made-up screens as screenshots, sent on by WhatsApp, blurred and shaken, and as photos of a phone. `SEED=5` makes other screens. A number or a time that is wrong and not marked must be 0.

## Alerts on the phone

- No Firebase and nothing to pay. The service sends with the open Web Push standard (`online/functions/alerts/push.js`). The phone's own browser maker carries the message (Google for Chrome, Apple for iPhone), locked so that only that phone can read it.
- `012-alerts.sql` decides who is told. It follows the activity log, messages, rosters and the help desk, writes `public.alerts`, and calls the service at once with `pg_net`. Nobody is told about something they did themself. An alert never holds a salary, an account number or a PAN. When someone types one into a message, a question or a task, `mask` in `alert-text.js` puts ••• in its place in the alert. The message itself stays as it was written.
- `private.remind()` runs every 10 minutes with `pg_cron`: a shift that starts in an hour, yesterday's store report or a roster that is missing, licences, tasks, salary day, and one line in the morning. It works inside the database, so it uses none of the free calls. It also sends again what did not reach a phone, and removes alerts after 60 days.
- The words are in `app/js/alert-text.js`, in four languages. After a change there, run `online/functions/alerts/make.sh` and put `publish/index.ts` into the `alerts` function in Supabase. It is apart from `join`, so publishing one never changes the other.
- The service makes its own pair of sending keys the first time, and the database keeps them. If they are lost, everyone has to turn alerts on again.
- `online/web/alerts.js` is the phone's side, and `sw.js` shows the alert and opens the right screen. Each app has its own scope (`/owner`, `/staff`), because Android uses it to find the app that shows the alert.
- Android 13 and newer: Chrome asks the installed app for the permission, so the APK needs `Alerts.java`. Older APKs are told to update. The site offers `/store-staff.apk` and `/store-owner.apk` only when they are the new kind. iPhones need iOS 16.4 or newer and the app on the Home Screen.
- `test/alert-text.test.mjs` checks that numbers are hidden and ordinary words, dates and times are not. `test/push.test.mjs` checks the locking with the numbers of the standard, `test/attack9.mjs` who gets what and the clock, `test/alerts.py` the screens and taps.

### The sound of an alert
- An app that is open on the screen plays the store's own tone, `app/js/chime.js`. It is made from notes in the browser, so a change reaches every phone with the site and needs no new Android app.
- `sw.js` asks the open page (`fm: 'ring'`). It has 0.45 seconds to say yes, and then the notification is silent. Without a yes the phone rings as before. The same news rings once, also when it comes as an alert and over the live channel.
- With the app closed, Android plays the sound of its channel "Alerts". A website cannot change that. The Alerts page of both apps has the tone as a file (`art/store-tone.mp3`) and says where to choose it on the phone. A tone that is there from the start would need a new Android app. An iPhone always uses its own sound.
- `localStorage` `fm-sound` = `0` switches the tone off on this phone. The quiet hours count for it too.
- `node test/ring.browser.mjs` checks this with a real alert.

## The New Year bonus
- The owner opens More, New Year bonus, or the card on Today, from 10 December to 10 January. For 2027 Zepto's two bonuses stand ready: `app/js/fest-zepto.js` has the amounts, times and cities of its posters (`art/ny27-night.webp`, `art/ny27-slot.webp`), `fest-words.js` the rules in four languages. Zepto pays them directly. The owner can add a bonus of their own, which the owner pays with Bonus or advance. Nothing here touches a salary.
- It is one message in `notices` with `fest` in it, so older apps show it as a plain message. The id begins with `fest-`, or `fest-z-` when Zepto's are in it. `sw.js` uses that for the words and the picture of the alert. The alert never has an amount in it.
- In the Staff app (`fest.js`, `fest.css`) it opens by itself every time the app is opened or comes back to the front, until the person has opened the gift. After that it comes once more on 31 December and once in the new year. Later it is a card on Home with a clock until 9 PM. "Opened" is the same `read` reply as for any message.
- Two characters bring it, drawn and moved with SVG and CSS in `buddy.js` and `buddy.css`: Chinni for girls, Rocky for boys. `my_sex()` in `online/db/019-new-year.sql` gives the app the letter F or M of the person who is logged in, and nothing about anyone else. Without it, or when the record does not say, the person chooses. Nobody guesses it from a name. The choice stays on the phone (`fm-pal`).
- They answer to a tap, a swipe, a long press and too many taps. The one on the pages covers the eyes when the salary shows, points at a new message, and sleeps when nothing happens.
- They talk (`voice.js`): recordings in `app/voice`, a sweet voice for Chinni and a cheerful one for Rocky, in the four languages. They are recorded with Sarvam's Bulbul (`tools/voices-sarvam.py`): one voice for each language, a sweet girl for Chinni (`ishita_en_social`, `ishita_hi_social`, `chaitra_kn_conversation`, `kavitha_te_conversation`) and a cheerful boy for Rocky (`sunny_en_social`, `chirag_hi_social`, `chetan_kn_conversation`, `chiranjeevi_te_stories`); `SARVAM_API_KEY` is needed and the words go to Sarvam to be spoken, about ₹2 for 1,000 letters. `tools/voices.py` is the older way, on this computer with a free speech model. The lines come from `tools/lines.mjs`: after a change of a spoken line, or a new one, run the tool again. "Hey <name>!" is a recording of its own (`voice/n`, the list is `tools/names.txt`, a general list of first names and not the staff). A name that is not in it hears a plain "Hey!". The mouth follows how loud the recording is. Without a recording they babble, with the same mouth. `callName` finds the name people are called by ("Putha Sri Hari Reddy" is Sri).
- The first touch anywhere on the screen starts the music and the voice, because a phone lets nothing sound before it. Until then the button of the sound says "Tap for sound" (`dumb` in `fest.js`), and a tap on it never switches off a sound that was not heard yet. An installed app may sound at once. Every movement has its own sound (`sfx` in `chime.js`), a music box plays while the gift is closed and a party after it, softer while they speak.
- The small one walks along the bottom of the screen and does something at each end. When a message comes while the app is open (`show.js`), Rocky brings it on his motorbike and Chinni flies in as a fairy. The message is a button all the time.
- Fireworks (`sky` in `fest.js`): small ones while the gift is closed, then big ones, in the sky and on the road. A slow phone gets fewer sparks.
- "See the Zepto poster" (`genie.js`): the letters shine and become smoke, a genie comes out of them and brings the poster, and the character looks at it. A tap makes the poster big. X, Back or Escape sends him back into the words.
- With "reduce motion" on the phone nothing flies or shakes.
- For another year: a new `ZNY` in `fest-zepto.js` with its posters and words. Without one the owner writes only their own bonus.
- Tests: `node test/fest.test.mjs`, `node test/voice.browser.mjs` (voice, lips, fireworks; needs no data), and `node test/fest.browser.mjs` and `node test/friend.browser.mjs` after `fresh.sh`.

## Chinni and Rocky on every screen
- They live in `friend.js`. On the first screen (Home of the staff, Today of the owner, Home of the owner who only looks) there is a big one in front of the store, in place of the picture that was there. On every other screen a small one comes, says one thing and goes again. On the pages of the bar it stays.
- What they say goes with what the screen shows: `tips()` in `me.js` for the staff (rank, points against last week, salary paid, a message not read, a warning ...), `dayTips` in `today.js`, `tell` in `look.js` and `KEYS` in `owner-friend.js` for the owners. The lines are in `coach-words.js`, some of them only for fun. A line never holds an amount, a score or a date, because it is also spoken. The voice comes once in three minutes for the same screen. For a new screen of the owner add its name to `KEYS`; `fest.test.mjs` fails when one is missing.
- They stay out of the way while somebody types and when a page is open on top. With "reduce motion" they stand still.
- Everybody chooses under More, or Account: Chinni, Rocky or nobody. It stays on the phone (`fm-pal`, `fm-pal-away`). A new owner sees them in turns until one is chosen.
- From 20 December to 10 January (`yearAt`) the street has lights, fireworks and the number of the new year. The rest of the year it is a quiet evening.
- Both of them also stand at the login page (`poster`), and do something in turns.
- **The acts** with something in their hands are in `acts.js`: sparklers, a party popper, balloons, tea, a parcel, a selfie, a kite, a cake, a trophy and more for both; bubbles, a skipping rope, a hoop and flowers for Chinni; a guitar, a football, a skateboard, weights, boxing gloves and a moonwalk for Rocky. A new act needs four things: an entry in `ACTS` (how long, and the drawing of what they hold), its movement in `buddy.css` under `a-<name>`, its sound under the same name in `chime.js` with its length in `LEN`, and its name in `LIKES`. `node test/acts.browser.mjs` checks all four, and that everything is put away afterwards. On the first screen every act comes once before one comes again. Now and then the other one walks by in the street behind (`walkBy`).
- **The icons** of both apps show them too. `node tools/nyicons.mjs 2027` draws them with party hats and the year, `node tools/nyicons.mjs` without, for after the season. Then build and publish as usual. The browser and the alerts take the new icon at once. An app put on the phone from the site takes it too: `build.sh` puts a mark made from the picture behind the address of every icon, Chrome sees the new address within a day or so of use and asks the person to accept the new icon. An iPhone keeps its icon until the app is added again. The Android app has its icon inside the app file, so there it changes only with a new build of the app. The tool has already put the new icon and opening picture into `android/`, for the next build.
- **`/get-staff` and `/get-owner`** put the app on a phone from the site, without an app file (`online/web/get.js`): one button when Chrome offers it, and the steps by hand. They lie outside `/staff` and `/owner`, so that a link to them opens in Chrome and not in the installed Android app. Such an app has its own alerts setting and the usual alert sound of the phone, not the loud "Alerts" channel of the Android app file, so alerts have to be turned on again in it. `node test/get.browser.mjs`
- **"Get the new icon"** in the Staff app leads to `/get-staff`: a card on Home ("Not now" puts it away for three days) and a button under More. Only people inside the Android app file see it, because only they have the old icon. While the card is there it stands in for "Update your app", which says to keep the old app. Nothing on a page inside the Android app can open Chrome, so `/get-staff` sends the person a message of the app, and a tap on that opens Chrome; without alerts the person copies the link. `online/web/icon.txt` switches the card and the button on (1) or off (0) for everyone: set it to 0 once the Android app file itself has the same icon. It is 0 since version 3.3: both signed apps carry the 2027 icon (checked inside the APK files), and the card's route through Chrome made a new WebAPK again, which then was told to update in turn. The icon comes only with the signed Store Staff and Store Owner apps. `python test/update.py icon` checks the pages after `build.sh`.

## Prizes and minimum targets

- Weekly, Monday to Sunday. Every shift has its own packers, its own putaway and its own incharge, each with their own prizes (`lists: 'shift'`): night 2 and 2, other shifts 3 and 3, or 5 when the shift has only packers. Such a shift has no putaway prize until it gets a putaway person or amounts of its own (`hasPut`). The best incharge of each shift wins `prize.si`, or the store's own `Evening|si`. In Prizes, Usual prizes the owner can choose one list for the whole store instead (`lists: 'store'`), then the best incharge of all shifts wins once (`si`). Weeks before 21 December 2026 had one incharge of all shifts.
- `test/points.test.mjs` and `test/points.browser.mjs` check the points, the lists and the screens.
- A minimum target can be set for each team, for one store, and for one shift when every shift has its list. For packers and putaway it gives the points of each shift, and an older target for the whole week is shared by its six shifts (`goalNow`). A target on numbers that Zepto's lists do not have (`NOT_IN`) does not count for a week with those lists only, and the owner is told to change it. A change starts on a Monday, so a finished week never changes.

## Older days
- The app starts with the days since the last closed salary month or so. An older month is fetched when a screen needs it, and after that its changes arrive by themselves too (`needMonth` in `data.js`). A screen that shows older days asks `hasDays(from, to)` first and shows `notHere(...)` until it is `true`. Otherwise a day that is only not loaded looks as if nobody had sent a report. A screen of a whole month asks `hasMonth(m)`: Profit, Salary, Attendance, the incentives of a month, Days not reported, Notice not served, Housekeeping and security. So an amount is never shown, and a month never closed, from a part of its days. A file waits for them too, and is not made without them (`wholeMonth` in `files.js`).
- The page of a day also shows who came, with the hours. For a day before "Salary counts from" the marks are only to look at: they are not paid, not listed and not asked for.

## How a screen of the owners is built
- The owner asked on 29 December 2026 that every screen is easy to understand and not complex. So each one starts with what it is about: one name, one big number, one short sentence (`headline` in `plain.js`). A money page then has one sum (`sumBox`): what comes in, what goes out, and the result under a line. A line opens to show what it is made of (`parts`).
- What is needed only now and then stands closed under its name (`fold`), with a few words that say what is inside: payment dates, how a salary is worked out, downloads, PAN and bank, papers. What needs a look is never hidden: it is said on the closed line, or the box is open.
- Lists are lines with a name, a few words and one number at the right (`rowsBox`, and `each` for the stores). No table that has to be pushed sideways where a list does it. Green is good, yellow is near or waits, red needs something done. A loss always has a minus, and the word loss.
- `profit.js` draws the Profit page of both owner apps, `billAll` in `billing.js` all stores under Zepto bill, `salaryHead` and `sumLines` in `money.js` the salary list. So both apps show the same words and the same numbers.
- **Today** has one round mark for each day of the week (all fine, something to look at, a target missed, no report), then what is to do as lines that open, the first four at first. Yesterday's numbers stand in plain boxes, each with its target or limit in words.

## The app of the other owners

- An owner who may only look (`box.view`) gets the screens of `look.js` and `look.css`, not the main app without its buttons. They are Home, Store (`nums`), Staff (`people`, one person is `one`), Attendance (`came`), Money (`cash`) and Account. An owner with full control has the main app.
- Nothing there asks for work: no tasks, checks of reports, uploads, licences, rules, letters or activity log. Alerts about reports to check and things to do are left out too, on the phone as well (`skip` in `online/web/alerts.js`). A new screen with work for the main owner stays out by itself. A new number that such an owner needs goes into `look.js`.
- Every amount comes from `core.js` and from the same helpers as the main app (`daySum`, `sheetOf`, `payments`), so both apps always show the same. Do not work out a number a second time.
- Home, Store and the page of a person show the few numbers that matter. Every number of Zepto's report, what each person did, each day, and the details, bank and papers of a person are closed at first (`fold`).
- Anything that opens a screen by the name it has in the main app, such as an alert, a link or a saved place, goes through `fit` in `ui.js` and lands on the matching screen, or on Home. `SHARED` lists the few screens that both apps use. There, buttons that change something are taken out (`EDITS`), and forms open as a list to read (`SEE`). The database refuses their changes in any case.
- Today counts only when its store report is in. Until then the last full day is shown, and a week or a month ends with it. Counts are the average of a day, with the sum beside it. A chart has room below its zero line, for the losses and for shrinkage with a minus.
- The main owner sees this app with **See what they see**, next to Add an owner. It stays in that browser tab until **Back to my app**.
- The button left of the bell changes the language: English, हिन्दी, ಕನ್ನಡ or తెలుగు. The choice stays on that phone, and Account has it too. The main owner's own app is always in English. A main owner who tries a language in See what they see changes only that tab.
- The screens are written in English. `speak.js` puts the other language on the page right after something is drawn, from the lines in `look-words.js` (`[English, Hindi, Kannada, Telugu]`, the marks are explained in `speak.js`) and from the words of the Staff app in `lang.js`. The file with the words is fetched only by a phone that needs it.
- Names, stores, amounts, codes and what someone typed are never changed. Mark a new place for typed text with `translate="no"`. The files to download and the alerts on the phone itself stay in English.
- After a change to a text on one of these screens, change its line in `look-words.js` too. A text without a line stays in English, and `test/speak.browser.mjs` names it.
- `test/profit.browser.mjs` checks the profit on the screens of both owner apps, in the four languages: no amount on a first screen before the bill, the salaries as on the Salary page, only added costs in Other costs, and the final profit once the bill is in. It needs no database.
- `test/owners.browser.mjs` checks this app beside the main owner's, on half a year of made-up days (`richseed.mjs`): the same salary, profit and attendance to the rupee, none of the main owner's work, old days, weak internet and refused changes. It needs `fresh.sh`.
- `node test/speak.test.mjs` checks every line of `look-words.js`: three languages, with the same numbers, names and bold parts. `node test/speak.browser.mjs` checks the button and walks through all screens in the four languages: no English left, every number the same as in English, nothing wider than a small phone. Neither needs a database.

## Shared touch parts

`app/js/kit.js` and `app/css/kit.css` hold the date, time and list pickers, hints, flip cards, swipe cards, tabs and pages of 25 for both apps.
