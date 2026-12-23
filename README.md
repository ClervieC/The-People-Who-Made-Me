# The People Who Made Me

*A collection of memories, stories & little pieces of life.*

A private website where 30–50 people each add memories, messages and photographs to a 30th-birthday book. Participants know what it's for. The owner can't read anything until the reveal date.

- **Participants** open a personal link. No account or password. English and French.
- **The owner** signs in at `/admin` and sees names and progress, never content.
- **The keeper**, one trusted person, creates the vault at `/keeper` and holds the only spare key.

## How the secret is kept

Everything is encrypted in the participant's browser. The server, database, photo storage and logs only ever hold scrambled data.

1. Each participant gets a random AES-256 key. It encrypts their answers and photographs.
2. That key is stored **locked with a secret from their personal link**, so they can come back and edit. The secret sits after the `#` in the link, a part browsers never send to servers. The database stores only a hash of a separate login code derived from it.
3. The key is also stored **sealed to the vault's public key**, for the reveal.
4. The vault's private key is made in the keeper's browser and **time-locked with [drand](https://docs.drand.love)**. It can't be opened until that public network, run by independent organisations, publishes the value for the reveal date.

Once the date passes, a small job on the server opens the vault, independently of the dashboard. The memories are then decrypted in the owner's browser.

The deadline and reveal date are also enforced by database triggers using the database clock. Row Level Security gives a signed-in administrator names and letter statuses only.

### What this does not protect against

- **Changing the code.** Whoever runs the server could deploy a modified version that spies on *future* visits. It still couldn't open what is already stored.
- **Using someone's link.** A personal link opens that person's page. Invitations pass through the email provider, whose logs show them. That's why the Resend account should belong to the keeper.
- **Holding the recovery file.** Whoever has it, plus the database, can read everything. The owner must not run the vault setup personally.
- **Opening an envelope.** Paper letters rely on the "Please do not open" note.
- **drand itself.** If enough of its operators colluded, or future computers broke its cryptography, the lock could open early. If the network disappeared, the keeper's file opens the vault instead.
- **Metadata.** The database shows who wrote, when, how many photographs they have and their approximate file sizes. The dashboard doesn't show photo counts.

## Before inviting anyone

1. **Settle the web address.** Links in sent emails can't be changed later. See [Changing the address](#changing-the-address).
2. **Create your administrator account**, on the server:
   ```bash
   cd ~/memory-book/deploy && ./create-admin.sh
   ```
3. **Set up email.** Ask your keeper to open a [Resend](https://resend.com) account, verify a domain you own, and create an API key with **Sending access** only. Leave click tracking off, because it would record the private links. The key goes in the next step.
4. **Fill in `~/memory-book/deploy/.env`**: `POSTAL_ADDRESS`, `RESEND_API_KEY`, `EMAIL_FROM` and `EMAIL_REPLY_TO`. Quote values that contain spaces, for example `POSTAL_ADDRESS='Name\n1 Street\n75000 City'`. Then run `./deploy.sh`.
5. **Choose the reveal date** in Settings. It starts at 1 December 2027, 09:00 (Paris), the morning after the deadline, to leave time for the collages.
6. **Create the keeper's link** in Settings and send it to them. They download the recovery file and lock the vault. Don't open that link yourself.
7. **Add people** by hand or by CSV, then send the invitations.

CSV columns: `first_name`, `email`, and optionally `last_name` and `language` (`en` or `fr`). French headers and semicolons work too.

## Day to day

| Situation | What to do |
|---|---|
| Someone lost their link, nothing written yet | **Resend** in the dashboard. The old link stops working. |
| Someone lost their link after starting | The keeper opens `/keeper` with the recovery file, creates a new link and sends it to that person directly. |
| Nudge someone who has started | **Remind**. The email points to their original invitation and contains no link. |
| Reveal later | Settings. The dashboard waits, but the time lock itself keeps its earlier date until the keeper sets the new one at `/keeper`. |
| Reveal earlier | Only the keeper can, at `/keeper`. |
| A letter arrives | **Letter arrived**, and leave it sealed. |
| The vault doesn't open on the day | Wait a few minutes. If it still fails, the keeper opens it by hand at `/keeper`. |

After the reveal, **The Memories** and **Export & print** appear in the menu: ZIP archive, CSV, JSON, original photographs and a 30 × 30 cm print layout. Letters can be typed in to join the exports. Scans aren't uploaded; the print layout leaves a full page for them.

Photographs are kept as sent when they are at most 3600 px and 6 MB. Larger ones and HEIC files become 3600 px JPEGs, enough for a full 30 cm page at 300 dpi.

## Backups

The server holds the only copy, so back it up regularly from your own computer. The contents stay encrypted.

```bash
deploy/backup.sh ubuntu@54.37.9.86
```

To restore on a new server: copy the project, save `server.env` as `deploy/.env`, run `./deploy.sh`, then `./restore.sh database.dump photos.tar.gz`. It refuses to run over existing contributions.

## Server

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

## Vercel

The app also runs on Vercel with a Supabase Cloud project (choose the Frankfurt region, next to `fra1` in `vercel.json`).

1. Apply the database: `supabase link --project-ref <ref>`, then `supabase db push`.
2. In Supabase, turn off new sign-ups, then add your own user under Authentication → Users with a password you choose. In the SQL editor, make that user the administrator:
   ```sql
   insert into public.admin_users select id from auth.users where email = 'you@example.com';
   ```
3. In Vercel, set every variable from `.env.example` except `SUPABASE_PUBLIC_URL` and `EMAIL_OUTBOX_DIR`. `DATABASE_URL` is Supabase's **transaction pooler** address (port 6543). Set `APP_URL` to the final address before inviting anyone.
4. Deploy with `npx vercel --prod`.

`vercel.json` checks once a day whether the reveal date has passed. Opening The Memories after that date also opens the vault at once.

`deploy/backup.sh` works only with the Docker server, so a Supabase Cloud project needs its own backups.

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
