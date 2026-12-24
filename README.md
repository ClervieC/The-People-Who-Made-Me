# The People Who Made Me

*A collection of memories, stories & little pieces of life.*

A private website where 30–50 people each add memories, messages and photographs to a 30th-birthday book. Participants know what it's for. The owner's side of the site shows none of it until the reveal date.

- **Participants** open a personal link the first time, then just enter their email, on any device. No password. English and French.
- **The owner** signs in at `/admin` and sees names and progress, never content.
- **The vault** seals everything until the reveal. The owner creates it and puts its recovery file away, or asks a trusted person to hold it.

## How the secret is kept

Everything is encrypted in the participant's browser, except answers to the party poll. The database and photo storage only ever hold scrambled data. The app itself could unlock it, because an email address alone opens a page (see below).

1. Each participant gets a random AES-256 key. It encrypts their answers and photographs.
2. That key is stored **locked with a secret from their personal link**, so they can come back and edit. The secret sits after the `#` in the link, a part browsers never send to servers. The database stores a hash of a separate login code derived from it, and the secret itself encrypted with a key made from `SESSION_SECRET`. That is what lets an email address open the page.
3. The key is also stored **sealed to the vault's public key**, for the reveal.
4. The vault's private key is made in a browser, never on the server, and **time-locked with [drand](https://docs.drand.love)**. It can't be opened until that public network, run by independent organisations, publishes the value for the reveal date.

Once the date passes, a small job on the server opens the vault, independently of the dashboard. The memories are then decrypted in the owner's browser.

The deadline and reveal date are also enforced by database triggers using the database clock. Row Level Security gives a signed-in administrator names and letter statuses only.

### What this does not protect against

- **Changing the code.** Whoever runs the server could deploy a modified version that spies on *future* visits. With `SESSION_SECRET` and the database, they could also open what is already stored. The secret rests on the owner's promise not to.
- **Using someone's link.** A personal link opens that person's page. Invitations are sent from the owner's Gmail, which keeps a copy of each one in Sent, links included. Replies and bounced emails can quote them too. Links sent by WhatsApp or SMS stay in those conversations. The owner has chosen this and simply has to leave those links alone. With your own domain, a Resend account held by someone else avoids this: leave the Gmail variables empty and set the Resend ones.
- **Knowing someone's email.** There is no password or code, so anyone who enters a participant's address can read and change their page. The owner chose this for simplicity, and the welcome page says so.
- **Holding the recovery file.** Whoever has it, plus the database, can read everything. If the owner holds it, the secret rests on not using it.
- **Opening an envelope.** Paper letters rely on the "Please do not open" note.
- **drand itself.** If enough of its operators colluded, or future computers broke its cryptography, the lock could open early. If the network disappeared, the recovery file opens the vault instead.
- **Metadata.** The database shows who wrote, when, how many photographs they have and their approximate file sizes. The dashboard doesn't show photo counts.

## Before inviting anyone

The site runs at https://the-people-who-made-me.vercel.app, on Vercel and Supabase Cloud. Every push to `main` publishes it.

1. **Create your administrator account** from the project folder. It asks for a password without showing it, and also works to change it later:
   ```bash
   node --env-file=.env.vercel scripts/create-admin.mjs you@example.com
   ```
2. **Set up email.** Turn on 2-step verification for your Google account, create an [app password](https://myaccount.google.com/apppasswords), and add it to Vercel as `GMAIL_APP_PASSWORD` (Production), next to `GMAIL_USER`. Then redeploy.
3. **Choose the reveal date** in Settings. It starts at 1 December 2027, 09:00 (Paris), the morning after the deadline, to leave time for the collages.
4. **Create the vault** in Settings. Download the recovery file, put it somewhere safe with a second copy, and lock the vault. The file can open everything early, so leave it alone unless you need it. If you'd rather not hold it, Settings can create a one-time link for someone else to do this step.
5. **Add people** by hand or by CSV, then send the invitations.

`.env.vercel` holds the project's secrets. Git ignores it. Keep it private and don't lose it.

CSV columns: `first_name`, and optionally `last_name`, `email` and `language` (`en` or `fr`). French headers and semicolons work too.

## Day to day

| Situation | What to do |
|---|---|
| Someone lost their link, nothing written yet | **Resend** in the dashboard. The old link stops working. |
| Someone lost their link | They enter their email on the home page. If the site asks for their link (only for links never used since email login was added), resend it if they haven't started; otherwise make a new one at `/keeper` with the recovery file. |
| You don't have their email, or they rarely read it | **WhatsApp / SMS** in the dashboard, before they start writing. It prepares a message with a new link; any earlier link stops working. They enter their email when they open it, and it appears in the dashboard. |
| Nudge someone who has started | **Remind**. The email replies to their original invitation and contains no link. |
| Someone comes back later | They enter their email on the home page, on any device. |
| You change `SESSION_SECRET` | Everyone needs their personal link once more. Avoid it. |
| Reveal later | Settings. The dashboard waits, but the time lock itself keeps its earlier date until you set the new one at `/keeper`. |
| Reveal earlier | At `/keeper`, with the recovery file. |
| Storage fills up | You get an email at 70 % and 90 %, and the dashboard shows a gauge. Upgrade the Supabase plan, set `STORAGE_LIMIT_GB` in Vercel to the new size, and redeploy. |
| Remove someone | **Delete**. It erases the person and everything they sent, at any time, for good. Older backups and sent emails still hold their details; delete those yourself if needed. |
| A letter arrives | **Letter arrived**, and leave it sealed. Their page then tells them it reached you, even after the deadline. **Undo delivered** takes it back. |
| The vault doesn't open on the day | Wait a few minutes. If it still fails, open it by hand at `/keeper` with the recovery file. |

**Party poll** asks the people you tick whether to celebrate in January or summer 2028, and what to do. You see those answers straight away: they are the one thing people write that isn't encrypted, and the page tells them so.

**Worth a nudge** in the dashboard lists people who have been quiet for three days, with a message ready for WhatsApp or SMS. It carries no link, so the one they have keeps working. Someone you nudge leaves the list for a week.

"I've finished" needs at least two photographs, and either words on the message page (step 5) or a promised letter. A voice message alone doesn't count, because it can't be printed.

### Automatic reminders

Sent in the morning (Paris time) from your Gmail, once per person:

- **15 June 2027**: those who haven't pressed "I've finished", with a word about looking through old photographs over the summer.
- **25 October 2027**: people who chose a paper letter and haven't marked it as sent. The email points to their page for the address.
- **1 November 2027**: everyone invited. People who have finished get a thank-you instead.
- **15 and 29 November 2027**: only those who haven't pressed "I've finished".

People who haven't written anything get a new link in the June and November emails, unless you invited them by WhatsApp or SMS: their first link keeps working. Anyone invited less than two days before is skipped. Settings shows how many went out. The dates live in the `reminders` table.

After the reveal, The Memories opens as a wall of envelopes, one per person. Opened ones are remembered, and everything can also be shown on one page. `/admin/preview` shows it beforehand with made-up people.

**The Memories**, **Export & print** and **Thank you** appear in the menu after the reveal. Exports: ZIP archive, CSV, JSON, original photographs, voice messages and a 30 × 30 cm print layout. Letters can be typed in to join the exports. Scans aren't uploaded; the print layout leaves a full page for them. **Thank you** emails everyone who took part, with your own words and an optional photograph. Send yourself a test first.

Each person can also record one voice message of up to three minutes, or choose an audio file up to 20 MB. It is encrypted like everything else.

Photographs are kept as sent when they are at most 3600 px and 6 MB. Larger ones and HEIC files become 3600 px JPEGs, enough for a full 30 cm page at 300 dpi.

## Backups

From the project folder:

```bash
npm run backup
```

This saves the database, photographs and voice messages to `~/memory-book-backups`. Contents stay encrypted, and photographs already saved aren't downloaded again. Names, emails and participation statuses are readable, so keep the folder private. `scripts/install-weekly-backup.sh` schedules it on a Mac every Sunday at 18:00. Run it by hand once more just after the deadline.

To put back whatever is missing, without changing what's there:

```bash
npm run restore -- ~/memory-book-backups/database-<date>.json
```

On a brand-new Supabase project, apply the database first, restore, then create the administrator again.

With the Docker setup, use `deploy/backup.sh user@server` instead. To restore on a new server: copy the project, save `server.env` as `deploy/.env`, run `./deploy.sh`, then `./restore.sh database.dump photos.tar.gz`. It refuses to run over existing contributions.

## Running it on your own server instead

One Docker Compose project, separate from anything else on the machine: Postgres, Supabase login and storage, the Next.js app and the reveal job. Ports listen on localhost only; the server's Caddy adds HTTPS using [deploy/site.Caddyfile](deploy/site.Caddyfile).

First installation:

```bash
rsync -a --exclude node_modules --exclude .next --exclude .git --exclude '.env*' ./ user@server:memory-book/
ssh user@server
cd memory-book/deploy
./setup-env.sh https://your-address   # random secrets, never overwritten
./deploy.sh                           # run it again after any change
```

Then add `site.Caddyfile` to `/etc/caddy/Caddyfile` and run `sudo systemctl reload caddy`.

To update, repeat the `rsync` and `./deploy.sh`. New files in `supabase/migrations` are applied once each.

### Changing the address

Point the new name at the server, change it in `/etc/caddy/Caddyfile`, set `APP_URL` in `deploy/.env`, reload Caddy and run `./deploy.sh`.

## Vercel, from scratch

The app runs on Vercel with a Supabase Cloud project (choose the Frankfurt region, next to `fra1` in `vercel.json`).

1. Apply the database: `supabase link --project-ref <ref>`, then `supabase db push`.
2. In Supabase, turn off new sign-ups. Create the administrator with `scripts/create-admin.mjs`, as above.
3. In Vercel, set every variable from `.env.example` except `SUPABASE_PUBLIC_URL` and `EMAIL_OUTBOX_DIR`. `DATABASE_URL` is Supabase's **transaction pooler** address (port 6543). Set `APP_URL` to the final address before inviting anyone.
4. Deploy with `npx vercel --prod`.

`vercel.json` checks once a day whether the reveal date has passed, and sends the reminders. Opening The Memories after that date also opens the vault at once.

## Development

```bash
npm install
cp .env.example .env.local   # every variable is explained there
npm run dev
npm run typecheck && npm run lint && npm test
```

`tests/e2e.mjs` walks through the whole project in Chrome: vault, invitations, writing, photographs, letters, isolation, deadline, a real drand reveal and exports. **It erases the database it's given**, so point it at a disposable stack. Start one from `deploy/` with its own `STACK_NAME` and ports, reach it through an SSH tunnel on ports 59321 and 59322, then:

```bash
npm run build && node --env-file=test.env tests/e2e.mjs <folder with photos> <output folder>
```

The photo folder needs `big.jpg`, `small.jpg`, `pic.png`, `phone.heic` and an unreadable `broken.jpg`.
