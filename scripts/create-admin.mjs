// Creates the administrator, or changes their password. The password isn't shown or saved.
//   node --env-file=.env.vercel scripts/create-admin.mjs you@example.com
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes("@")) { console.error("Usage: node --env-file=.env.vercel scripts/create-admin.mjs you@example.com"); process.exit(1); }
if (!process.stdin.isTTY) { console.error("Run this in a terminal, so the password can be typed."); process.exit(1); }

function ask(label) {
  process.stdout.write(label);
  process.stdin.setRawMode(true).setEncoding("utf8").resume();
  return new Promise((done) => {
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\u0003") process.exit(1);
        if (ch === "\r" || ch === "\n") { process.stdin.off("data", onData).setRawMode(false).pause(); process.stdout.write("\n"); return done(value); }
        value = ch === "\u007f" ? value.slice(0, -1) : value + ch;
      }
    };
    process.stdin.on("data", onData);
  });
}

const password = await ask("Password (12 characters or more, hidden): ");
if (password.length < 12) { console.error("Please use at least 12 characters."); process.exit(1); }
if ((await ask("Same password again: ")) !== password) { console.error("The two passwords don't match."); process.exit(1); }

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
try {
  const { auth } = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const [known] = await sql`select id from auth.users where email = ${email}`;
  const { data, error } = known
    ? await auth.admin.updateUserById(known.id, { password })
    : await auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await sql`insert into public.admin_users (user_id) values (${data.user.id}) on conflict do nothing`;
  console.log(`${known ? "Password changed" : "Account created"}. Sign in at ${process.env.APP_URL}/admin`);
} catch (e) {
  console.error("It didn't work:", e.message);
  process.exitCode = 1;
} finally { await sql.end(); }
