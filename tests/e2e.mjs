/**
 * Full journey in a real browser against a disposable stack (see README).
 *   node --env-file=<test env> tests/e2e.mjs <folder with test photographs> <folder for screenshots>
 * It empties the database it is pointed at, so it refuses anything but localhost:3100.
 */
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import http from "node:http";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import postgres from "postgres";

const [IMG, SHOTS] = process.argv.slice(2);
const URL_ = "http://localhost:3100";
if (process.env.APP_URL !== URL_ || !process.env.DATABASE_URL.includes("@localhost:")) throw new Error("Refusing to run: not a local test environment");
const MARK = "ZEBRA-SECRET-PHRASE";
const ADMIN = { email: "admin@example.com", password: "correct-horse-battery" };
let passed = 0, failed = 0;
const check = (name, ok, detail = "") => { if (ok) passed++; else failed++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` ${detail}`}`); };
const until = async (f, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await f()) return true; return false; };
const section = (s) => console.log(`\n${s}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- same layout as production: one address for the app and signed storage links
mkdirSync(SHOTS, { recursive: true });
rmSync(process.env.EMAIL_OUTBOX_DIR, { recursive: true, force: true });
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
const app = spawn("node", [".next/standalone/server.js"], { env: { ...process.env, PORT: "3101", HOSTNAME: "127.0.0.1", NODE_ENV: "production" }, stdio: ["ignore", "ignore", "pipe"] });
let serverErrors = "";
app.stderr.on("data", (d) => { serverErrors += d; });
const proxy = http.createServer((req, res) => {
  const port = req.url.startsWith("/storage/v1/object/") ? 59321 : 3101;
  const up = http.request({ host: "127.0.0.1", port, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(up);
}).listen(3100);

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 2, onnotice() {} });
const supa = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const outbox = () => existsSync(`${process.env.EMAIL_OUTBOX_DIR}/outbox.jsonl`) ? readFileSync(`${process.env.EMAIL_OUTBOX_DIR}/outbox.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
const linkIn = (mail) => mail.text.match(/http\S+\/i#\S+/)?.[0];
const browser = await chromium.launch({ channel: "chrome" });
const contexts = [];
async function visitor(width = 1280, height = 900, locale = "en-GB") {
  const ctx = await browser.newContext({ viewport: { width, height }, locale, acceptDownloads: true });
  contexts.push(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.problems = [];
  page.on("pageerror", (e) => page.problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of (4|5)\d\d/.test(m.text())) page.problems.push(m.text()); });
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const call = (page, path, method = "GET", body) => page.evaluate(async ([p, m, b]) => { const r = await fetch(`/api/${p}`, { method: m, headers: b ? { "Content-Type": "application/json" } : undefined, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, text: await r.text() }; }, [path, method, body]);
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const saved = (page) => page.getByRole("status").filter({ hasText: /^(Saved|Enregistré)$/ }).waitFor();
async function enter(page, link, email) {
  await page.goto(link);
  await page.getByLabel(/Confirm your email|Confirme ton e-mail/).fill(email);
  await page.getByRole("button", { name: /Start my page|Return to my page|Commencer ma page|Revenir à ma page/ }).click();
  await page.waitForURL("**/contribute");
  await page.locator("article h1").waitFor();
}

try {
  // --- clean slate
  await sql`truncate public.participants, public.vault, public.admin_users cascade`.catch(async () => { throw new Error("could not reset"); });
  await sql`update public.settings set deadline_at = '2027-12-01 00:00:00+01', reveal_at = '2027-12-25 09:00:00+01', keeper_setup_hash = null`;
  await sql`delete from auth.users where email in (${ADMIN.email}, 'intruder@example.com')`;
  for (const u of [ADMIN, { email: "intruder@example.com", password: "another-long-password" }]) {
    const { data, error } = await supa.auth.admin.createUser({ ...u, email_confirm: true });
    if (error) throw error;
    if (u === ADMIN) await sql`insert into public.admin_users values (${data.user.id})`;
  }
  for (let i = 0; i < 40 && !(await fetch(URL_).then((r) => r.ok, () => false)); i++) await sleep(250);

  section("Administrator and keeper");
  const admin = await visitor();
  await admin.goto(`${URL_}/admin`);
  check("dashboard requires sign-in", admin.url().endsWith("/admin/login"));
  await admin.getByLabel("Email").fill("intruder@example.com"); await admin.getByLabel("Password").fill("another-long-password"); await button(admin, "Sign in").click();
  await admin.getByRole("alert").filter({ hasText: "don’t match" }).or(admin.getByText("don't match")).first().waitFor();
  check("a signed-in non-administrator is refused", (await call(admin, "admin/overview")).status === 401);
  await admin.getByLabel("Email").fill(ADMIN.email); await admin.getByLabel("Password").fill(ADMIN.password); await button(admin, "Sign in").click();
  await admin.getByRole("heading", { name: "The book is filling up" }).waitFor();
  await admin.locator('input[type="file"]').setInputFiles({ name: "people.csv", mimeType: "text/csv", buffer: Buffer.from("first_name,last_name,email,language\nAlice,Martin,alice@example.com,en\nBruno,Petit,bruno@example.com,fr\nChloe,Durand,chloe@example.com,en\nBad,Row,nope,en\n") });
  await admin.getByText("3 added").waitFor();
  check("CSV import adds valid rows and reports bad ones", await admin.getByText("Row 5").isVisible());
  check("invitations wait for the vault", (await call(admin, "admin/invite", "POST", { id: (await sql`select id from participants limit 1`)[0].id })).status === 409);

  await admin.goto(`${URL_}/admin/settings`);
  await button(admin, "Or let someone else hold the recovery file").click();
  const keeperLink = await admin.getByLabel("Vault link").inputValue();
  await shot(admin, "admin-settings");
  const keeper = await visitor();
  await keeper.goto(keeperLink);
  const dl = keeper.waitForEvent("download");
  await button(keeper, "Download the recovery file").click();
  const recovery = `${SHOTS}/recovery.json`; await (await dl).saveAs(recovery);
  await keeper.getByLabel(/found the file/).check();
  await shot(keeper, "keeper-setup");
  await button(keeper, "Lock until the reveal").click();
  await keeper.getByRole("heading", { name: "The vault is locked." }).waitFor({ timeout: 40000 });
  check("the keeper creates a vault locked with drand", true);
  const { privateKey } = JSON.parse(readFileSync(recovery, "utf8"));
  const [vault] = await sql`select * from vault`;
  check("the database never receives the open key", !JSON.stringify(vault).includes(privateKey) && !vault.released_key);
  check("the keeper link works once", (await call(keeper, "keeper/setup", "POST", { token: keeperLink.split("#")[1] })).status === 404);

  section("Invitations");
  await admin.goto(`${URL_}/admin`);
  await button(admin, "Send 3 new invitations").click(); await button(admin, "Yes, send").click();
  await admin.getByText("3 invitations sent.").waitFor();
  const mails = outbox(), mailTo = (who) => outbox().filter((m) => m.to.startsWith(who)).at(-1);
  check("everyone gets their own link, in their language", new Set(mails.map(linkIn)).size === 3 && mailTo("bruno").text.startsWith("Bonjour Bruno"));
  check("the deadline is written out", mailTo("alice").text.includes("November 30, 2027") && !/\{\{/.test(mailTo("alice").text));
  const aliceLink = linkIn(mailTo("alice")), brunoOld = linkIn(mailTo("bruno"));
  check("no link secret is stored", !JSON.stringify(await sql`select * from invitations`).includes(aliceLink.split("#")[1]));
  await admin.getByRole("row", { name: /Bruno/ }).getByRole("button", { name: "Resend" }).click();
  await admin.getByText("Invitation sent to Bruno.").waitFor();
  const brunoLink = linkIn(mailTo("bruno"));

  section("A participant completes the form");
  const alice = await visitor();
  await alice.goto(aliceLink); await alice.getByText("Dear Alice,").waitFor(); await shot(alice, "welcome-desktop");
  await alice.getByLabel(/Confirm your email/).fill("wrong@example.com"); await button(alice, "Start my page").click();
  check("the email must match the invitation", await alice.getByText("isn’t the address").waitFor().then(() => true));
  await enter(alice, aliceLink, "Alice@Example.com");
  check("name and email are filled in", await alice.getByLabel("Your full name").inputValue() === "Alice Martin");
  await alice.getByText("Travel / Living abroad").click();
  await alice.getByLabel("When and where did we meet?").fill("Lisbon, 2019");
  await shot(alice, "about-desktop");
  await button(alice, "Next").click();
  await alice.getByLabel(/favourite memory/).fill(`${MARK} the night train\n\nand the missed stop 🚂`);
  await alice.getByLabel("Word 1").fill("loud"); await alice.getByLabel("Word 2").fill("loyal"); await alice.getByLabel("Word 3").fill("late");
  await saved(alice); await shot(alice, "memories-desktop");
  await button(alice, "Next").click();
  await alice.getByLabel(/tell me one thing/).fill("First version"); await saved(alice);
  await button(alice, "Next").click();
  await alice.getByLabel("Whatever you feel like writing").fill(`${MARK} a poem\n\nabout trains`); await saved(alice); await shot(alice, "blank-page-desktop");

  section("Photographs");
  await button(alice, "Next").click();
  await alice.locator('input[type="file"][multiple]').setInputFiles(["big.jpg", "pic.png", "phone.heic", "broken.jpg"].map((f) => `${IMG}/${f}`));
  await alice.getByText("couldn’t read this file").waitFor({ timeout: 90000 });
  await alice.waitForFunction(() => document.querySelectorAll("li[data-photo] img").length === 3 && !document.querySelector("progress"), null, { timeout: 90000 });
  check("JPG, PNG and HEIC upload; an unreadable file is explained", true);
  await button(alice, "Forget it").click();
  const order = () => alice.locator("li[data-photo]").evaluateAll((l) => l.map((x) => x.dataset.photo));
  await alice.getByLabel("Caption for photograph 1").fill(`${MARK} caption`);
  const before = await order();
  await button(alice, "Move later").first().click();
  check("photographs can be reordered", (await order())[1] === before[0]);
  await alice.locator("li[data-photo]").nth(2).locator('input[type="file"]').setInputFiles(`${IMG}/small.jpg`);
  await alice.waitForFunction((old) => document.querySelectorAll("li[data-photo] img").length === 3 && !document.querySelector(`[data-photo="${old}"]`) && !document.querySelector("progress"), before[2], { timeout: 60000 });
  check("replacing keeps the position", (await order()).length === 3 && (await order())[0] === before[1]);
  await saved(alice); await shot(alice, "photos-desktop");
  await alice.locator("li[data-photo]").nth(0).getByRole("button", { name: "Remove" }).click(); await button(alice, "Yes, remove").click();
  await alice.waitForFunction(() => document.querySelectorAll("li[data-photo]").length === 2);
  await saved(alice);
  const aliceId = (await sql`select id from participants where email = 'alice@example.com'`)[0].id;
  const { data: folders } = await supa.storage.from("photographs").list(aliceId);
  check("removed and replaced files leave storage too", folders.length === 2, `found ${folders.length}`);

  section("Handwritten letter");
  check("no address before choosing a letter", (await call(alice, "participant/address")).status === 403);
  await button(alice, "Next").click();
  await alice.getByLabel(/Yes, I would love to send/).check();
  await alice.getByText("1 Example Street").waitFor();
  check("the address appears after choosing a letter", true);
  await alice.getByLabel("I have sent it.").check();
  check("the letter status is saved", await until(async () => (await sql`select status from letters where participant_id = ${aliceId}`)[0]?.status === "sent"));
  await alice.getByLabel("I am planning to send it.").check();
  check("the letter status can change", await until(async () => (await sql`select status from letters where participant_id = ${aliceId}`)[0]?.status === "planning"));
  await alice.getByLabel("I have sent it.").check();
  await shot(alice, "letter-desktop");
  await button(alice, "Next").click(); await alice.getByText("the night train").waitFor(); await shot(alice, "review-desktop");
  await button(alice, "I’ve finished").click(); await alice.getByRole("heading", { name: "Thank you, Alice." }).waitFor(); await shot(alice, "done-desktop");

  section("Coming back on another device, and editing");
  const phone = await visitor(390, 844);
  await enter(phone, aliceLink, "alice@example.com");
  check("finished: coming back opens the summary", await phone.getByText("the night train").isVisible());
  await button(phone, "It’s in the post!").or(button(phone, "Not sent after all")).waitFor();
  await button(phone, "Edit my page").click(); await button(phone, /^2\. /).click();
  check("saved words come back", (await phone.getByLabel(/favourite memory/).inputValue()).includes("missed stop 🚂"));
  await shot(phone, "memories-mobile");
  await button(phone, /^3\. /).click(); await phone.getByLabel(/tell me one thing/).fill(`${MARK} Second version`); await saved(phone);
  await button(phone, /^5\. /).click(); await phone.waitForFunction(() => document.querySelectorAll("li[data-photo] img").length === 2); await shot(phone, "photos-mobile");
  await button(phone, /^6\. /).click(); await phone.getByText("1 Example Street").waitFor(); await shot(phone, "letter-mobile");
  check("no sideways scrolling on a phone", await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button(alice, "Edit my page").click(); await button(alice, /^3\. /).click(); await alice.getByLabel(/tell me one thing/).fill("stale tab");
  await alice.getByText("changed in another tab").waitFor();
  check("an outdated tab can't overwrite newer words", true);

  section("Isolation between participants");
  const bruno = await visitor(390, 844, "fr-FR");
  await bruno.goto(brunoOld); check("a replaced link stops working", await bruno.getByText("lien plus récent").waitFor().then(() => true));
  await bruno.goto("about:blank"); await bruno.goto(brunoLink); await bruno.getByText("À toi, Bruno,").waitFor(); await shot(bruno, "welcome-mobile-fr");
  await enter(bruno, brunoLink, "bruno@example.com");
  const his = await call(bruno, "participant/contribution");
  check("Bruno's page holds nothing of Alice's", his.status === 200 && !his.text.includes(aliceId) && JSON.parse(his.text).contribution === null);
  const alicePhoto = (await sql`select id from photos where participant_id = ${aliceId} limit 1`)[0].id;
  await call(bruno, `participant/photos/${alicePhoto}`, "DELETE");
  check("Bruno can't delete or claim Alice's photographs", (await sql`select 1 from photos where id = ${alicePhoto}`).length === 1 && (await call(bruno, `participant/photos/${alicePhoto}`, "POST", {})).status === 404);
  check("one person's email doesn't open another's link", (await call(bruno, "participant/session", "POST", { auth: "A".repeat(43), email: "alice@example.com" })).status === 404);
  const stranger = await visitor(); await stranger.goto(URL_);
  check("strangers get nothing", (await call(stranger, "participant/contribution")).status === 401 && (await call(stranger, "admin/memories")).status === 401 && (await call(stranger, "keeper/participants")).status === 401);
  check("the public page doesn't show the address", !(await stranger.content()).includes("Example Street"));
  await shot(stranger, "landing-desktop");
  await stranger.setViewportSize({ width: 390, height: 844 }); await shot(stranger, "landing-mobile");
  check("words can't be sealed to an old vault", (await call(bruno, "participant/contribution", "PUT", { ciphertext: "AAAA", version: 0, keys: { wrapped: "AAAA", sealed: "AAAA", vault: "AAAA" } })).status === 409);
  await button(bruno, /^2\. /).click(); await bruno.getByLabel(/souvenir préféré/).fill("Le grand détour"); await saved(bruno); await shot(bruno, "memories-mobile-fr");

  section("What the administrator can reach before the reveal");
  await admin.reload(); await admin.getByRole("row", { name: /Alice/ }).getByText("Completed").waitFor();
  check("statuses are visible", await admin.getByRole("row", { name: /Bruno/ }).getByText("Contribution: Started").isVisible() && await admin.getByRole("row", { name: /Alice/ }).getByText("Letter: Sent").isVisible());
  await button(admin, "Letter arrived").click(); await admin.getByRole("row", { name: /Alice/ }).getByText("Letter: Delivered").waitFor();
  await shot(admin, "admin-desktop"); await admin.setViewportSize({ width: 390, height: 844 }); await shot(admin, "admin-mobile"); await admin.setViewportSize({ width: 1280, height: 900 });
  const secrets = [MARK, "night train", "Lisbon", "loyal", "Travel", "Le grand détour"];
  const leaks = (t) => secrets.filter((s) => t.includes(s));
  const overview = await call(admin, "admin/overview");
  check("the dashboard data holds no content", overview.status === 200 && !leaks(overview.text).length && !/photo|ciphertext|sealed/.test(overview.text));
  for (const [p, m, b] of [["admin/memories", "GET"], ["admin/memories/photos", "POST", { id: aliceId, size: "full" }], ["admin/memories/transcript", "PUT", { id: aliceId, transcript: "x" }]]) {
    const r = await call(admin, p, m, b); check(`${m} /api/${p} is refused`, r.status === 403 && r.text.includes("NOT_REVEALED"), r.text);
  }
  await admin.goto(`${URL_}/admin/memories`); check("the memories page sends you back", new URL(admin.url()).pathname === "/admin");
  check("the reveal can't be moved forward", (await call(admin, "admin/settings", "PUT", { ...JSON.parse((await call(admin, "admin/settings")).text).settings, reveal_at: "2027-12-02T00:00:00.000Z" })).text.includes("BEFORE_TIME_LOCK"));
  await admin.goto(`${URL_}/admin`);
  await admin.getByRole("row", { name: /Alice/ }).getByRole("button", { name: "Remind" }).click(); await admin.getByText("a reminder was sent").waitFor();
  check("a reminder never carries a link", !linkIn(mailTo("alice")) && !mailTo("alice").text.includes("#"));
  const everything = JSON.stringify([await sql`select * from contributions`, await sql`select * from photos`, await sql`select * from letters`, await sql`select * from vault`, await sql`select * from invitations`, await sql`select * from settings`]);
  check("the whole database holds no readable content", !leaks(everything).length, leaks(everything).join());
  const { data: raw } = await supa.storage.from("photographs").download(`${aliceId}/${alicePhoto}/full`);
  const head = Buffer.from(await raw.arrayBuffer()).subarray(0, 4).toString("hex");
  check("stored photographs are scrambled", !head.startsWith("ffd8") && !head.startsWith("8950"));
  check("anonymous storage access is refused", !(await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/public/photographs/${aliceId}/${alicePhoto}/full`)).ok);
  const adminId = (await sql`select user_id from admin_users`)[0].user_id;
  const as = (role, q) => sql.begin(async (tx) => { await tx.unsafe(`set local role ${role}`); await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: adminId, role })}, true)`; return tx.unsafe(q); }).then((r) => r.length, (e) => e.code);
  check("row level security: administrator reads names", await as("authenticated", "select * from participants") === 3);
  const denied = await Promise.all(["contributions", "photos", "vault", "invitations", "settings"].flatMap((t) => [as("authenticated", `select * from ${t}`), as("anon", `select * from ${t}`)]));
  check("row level security: content tables are closed to everyone", denied.every((d) => d === "42501"), denied.join());
  check("the database refuses an early release", await sql`update vault set released_key = 'x'`.then(() => false, (e) => e.message === "NOT_REVEALED"));

  section("Lost link, replaced by the keeper");
  await keeper.goto(`${URL_}/keeper`); await keeper.locator('input[type="file"]').setInputFiles(recovery);
  await keeper.getByRole("listitem").filter({ hasText: "alice@example.com" }).getByRole("button").click();
  const reissued = await keeper.getByLabel("New link").inputValue(); await shot(keeper, "keeper-tools");
  const back = await visitor(); await enter(back, reissued, "alice@example.com"); await button(back, "Edit my page").click(); await button(back, /^3\. /).click();
  check("the new link opens the same words", (await back.getByLabel(/tell me one thing/).inputValue()).includes("Second version"));
  check("the lost link is dead", (await call(phone, "participant/contribution")).status === 401);

  section("Deadline");
  await sql`update settings set deadline_at = now()`;
  const [{ version }] = await sql`select version from contributions where participant_id = ${aliceId}`;
  const writes = [["participant/contribution", "PUT", { ciphertext: "AAAA", version }], ["participant/submit", "POST", {}], ["participant/photos", "POST", {}], [`participant/photos/${alicePhoto}`, "DELETE"], ["participant/letter", "PUT", { choice: "online", status: null }]];
  for (const [p, m, b] of writes) check(`${m} ${p.replace(alicePhoto, "…")} is locked`, (await call(back, p, m, b)).status === 423);
  await back.reload(); await back.getByText("Your pages are sealed").waitFor();
  check("participants can still read their pages", await back.getByText("the night train").isVisible()); await shot(back, "locked-desktop");
  check("the deadline alone reveals nothing", (await call(admin, "admin/memories")).status === 403);

  section("Reveal (waiting for a real drand round)");
  await keeper.getByLabel(/New date and time/).fill("2027-12-10T08:00"); await button(keeper, "Lock until this date").click(); await keeper.getByText("The vault now opens on").waitFor();
  check("the keeper can bring the date forward", (await sql`select reveal_at from settings`)[0].reveal_at.toISOString() === "2027-12-10T07:00:00.000Z");
  const { lockUntilRound, roundFor } = await import("../src/lib/timelock.ts");
  const at = new Date(Date.now() + 12000), round = roundFor(at);
  const relocked = await call(keeper, "keeper/relock", "POST", { lockedKey: await lockUntilRound(privateKey, round), round, unlockAt: at.toISOString() });
  check("a new lock is accepted only from the keeper", relocked.status === 200 && (await call(admin, "keeper/relock", "POST", {})).status === 401);
  const cron = () => fetch(`${URL_}/api/cron/reveal`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }).then((r) => r.json());
  check("still sealed until that second", (await call(admin, "admin/memories")).status === 403 && (await cron()).released === false);
  check("the reveal job needs its secret", (await fetch(`${URL_}/api/cron/reveal`)).status === 401);
  await sleep(at.getTime() - Date.now() + 4000);
  check("the reveal job opens the vault without the dashboard", (await cron()).released === true);
  await admin.goto(`${URL_}/admin/memories`);
  await admin.getByText(`${MARK} the night train`).waitFor(); await admin.waitForFunction(() => document.querySelectorAll("article li img").length === 2);
  check("words, captions and photographs are readable", await admin.getByText(`${MARK} caption`).isVisible() && await admin.getByText(`${MARK} a poem`).isVisible() && await admin.getByText("Le grand détour").isVisible());
  await shot(admin, "memories-desktop-reveal");
  const pd = admin.waitForEvent("download"); await button(admin, "Download original").first().click(); const orig = await (await pd).path();
  check("originals download as images", readFileSync(orig).subarray(0, 2).toString("hex") === "ffd8" && statSync(orig).size > 50000);
  await admin.getByLabel("How we know each other").selectOption("travel"); check("filtering by relationship works", await admin.locator("article").count() === 1);
  await admin.getByLabel(/Handwritten letter/).fill("Dear you, typed from paper."); await button(admin, "Save letter").click(); await admin.getByText("Saved", { exact: true }).waitFor();

  section("Exports");
  await admin.goto(`${URL_}/admin/export`);
  const grab = async (name) => { const w = admin.waitForEvent("download", { timeout: 60000 }); await button(admin, name).click(); const d = await w; const f = `${SHOTS}/${d.suggestedFilename()}`; await d.saveAs(f); return f; };
  await grab("Download all (ZIP)");
  const csv = readFileSync(await grab("Download CSV"), "utf8"); check("CSV lists everyone", ["Alice", "Bruno", "Chloe"].every((n) => csv.includes(n)));
  const json = JSON.parse(readFileSync(await grab("Download JSON"), "utf8")); check("JSON holds words, captions and the typed letter", JSON.stringify(json).includes(MARK) && json[0].photographs.length === 2 && json[0].letter.transcript.startsWith("Dear you"));
  await shot(admin, "export-desktop");
  await admin.goto(`${URL_}/admin/print`); await admin.waitForFunction(() => document.querySelectorAll(".book-photos img").length === 2);
  await admin.waitForTimeout(300);
  await admin.pdf({ path: `${SHOTS}/book.pdf`, preferCSSPageSize: true, printBackground: true });
  check("print layout renders", statSync(`${SHOTS}/book.pdf`).size > 10000); await shot(admin, "print-desktop");

  section("Health");
  const problems = [...new Set([admin, keeper, alice, phone, bruno, back, stranger].flatMap((p) => p.problems))];
  check("no browser errors", !problems.filter((p) => !p.includes("HEIC conversion")).length, problems.join(" | "));
  check("no server errors", !serverErrors.trim(), serverErrors.slice(0, 800));
} catch (e) {
  failed++;
  console.log(" FAIL  stopped:", e.message);
  for (const [i, c] of contexts.entries()) for (const p of c.pages()) { await p.screenshot({ path: `${SHOTS}/crash-${i}.png` }).catch(() => {}); if (p.problems?.length) console.log(i, p.problems.slice(0, 3)); }
  if (serverErrors) console.log(serverErrors.slice(0, 1500));
} finally {
  await browser.close(); app.kill(); proxy.close(); proxy.closeAllConnections(); await sql.end();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
}
