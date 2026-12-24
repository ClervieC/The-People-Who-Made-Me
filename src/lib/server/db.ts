import "server-only";
import postgres from "postgres";
import { env } from "./env";

const store = globalThis as unknown as { __sql?: postgres.Sql };

/**
 * Two settings are required by Supabase's transaction pooler: no prepared statements, and one query
 * at a time per connection. Several in flight on one connection hang forever, and so does every later
 * request that reuses it. `queue_timeout` turns a long wait into an error.
 */
export function db(): postgres.Sql {
  return (store.__sql ??= postgres(env("DATABASE_URL"), { prepare: false, max: 5, max_pipeline: 1, queue_timeout: 15, idle_timeout: 20 }));
}

export type Settings = {
  owner_name: string;
  timezone: string;
  deadline_at: Date;
  reveal_at: Date;
  email_subject_en: string;
  email_body_en: string;
  email_subject_fr: string;
  email_body_fr: string;
  keeper_setup_hash: string | null;
  /** Evaluated with the database clock. */
  deadline_passed: boolean;
  reveal_passed: boolean;
};

export async function getSettings(): Promise<Settings> {
  const [row] = await db()<Settings[]>`
    select *, now() >= deadline_at as deadline_passed, now() >= reveal_at as reveal_passed from public.settings`;
  return row;
}

export type Vault = {
  public_key: string;
  locked_key: string;
  drand_round: string;
  unlock_at: Date;
  created_at: Date;
  released_key: string | null;
};

export async function getVault(): Promise<Vault | null> {
  const [row] = await db()<Vault[]>`select * from public.vault`;
  return row ?? null;
}
