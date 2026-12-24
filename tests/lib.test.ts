import { describe, expect, it } from "vitest";
import { needsOf } from "../src/components/participant/needs";
import type { Contribution } from "../src/lib/client/useContribution";
import { ABOUT, MESSAGE, asked, emptyAnswers } from "../src/lib/contribution";
import * as c from "../src/lib/crypto";
import { readPeople, toCsv } from "../src/lib/csv";
import { wayIn } from "../src/lib/nudge";
import { formatDay, fromLocalInput, toLocalInput } from "../src/lib/dates";
import { writtenText } from "../src/lib/export";
import { lockUntilRound, openTimeLock, roundFor, selfTest } from "../src/lib/timelock";

describe("encryption", () => {
  it("lets the participant and the vault open a contribution, and nobody else", async () => {
    const vault = await c.generateVaultKeys(), other = await c.generateVaultKeys();
    const link = await c.deriveLink(c.newLinkSecret()), stranger = await c.deriveLink(c.newLinkSecret());
    const raw = c.randomBytes(32), id = "alice";
    const text = await c.encryptJson(await c.importAes(raw), { m: "été à Lannion ❤️" }, c.ctx.answers(id));
    const wrapped = await c.wrapContentKey(link.wrapKey, raw, id);
    const sealed = await c.seal(vault.publicKey, raw, c.ctx.contentKey(id));

    for (const key of [await c.unwrapContentKey(link.wrapKey, wrapped, id), await c.unseal(vault.privateKey, sealed, c.ctx.contentKey(id))]) {
      expect(await c.decryptJson(await c.importAes(key), text, c.ctx.answers(id))).toEqual({ m: "été à Lannion ❤️" });
    }
    await expect(c.unwrapContentKey(stranger.wrapKey, wrapped, id)).rejects.toThrow();
    await expect(c.unwrapContentKey(link.wrapKey, wrapped, "bob")).rejects.toThrow();
    await expect(c.unseal(other.privateKey, sealed, c.ctx.contentKey(id))).rejects.toThrow();
    await expect(c.decryptJson(await c.importAes(raw), text, c.ctx.answers("bob"))).rejects.toThrow();
    expect(await c.keysMatch(vault.publicKey, other.privateKey)).toBe(false);
  });
  it("hides how much was written", async () => {
    const key = await c.importAes(c.randomBytes(32));
    expect((await c.encryptJson(key, "a", "x")).length).toBe((await c.encryptJson(key, "a".repeat(5000), "x")).length);
  });
});

describe("time lock (real drand network)", () => {
  it("opens a past round", async () => { await selfTest(); });
  it("refuses a future round", async () => {
    const locked = await lockUntilRound("secret", roundFor(new Date(Date.now() + 86_400_000)));
    expect(locked).not.toContain("secret");
    await expect(openTimeLock(locked)).rejects.toThrow(/too early/i);
  });
});

describe("dates", () => {
  it("keeps 30 November open until midnight in Paris", () => {
    const deadline = new Date("2027-12-01T00:00:00+01:00");
    expect(formatDay(new Date(deadline.getTime() - 1000), "Europe/Paris", "en")).toBe("November 30, 2027");
    expect(formatDay(new Date(deadline.getTime() - 1000), "Europe/Paris", "fr")).toBe("30 novembre 2027");
    expect(formatDay(deadline, "Europe/Paris", "fr")).toBe("1er décembre 2027");
  });
  it.each(["2027-12-25T09:00", "2027-07-14T23:30", "2027-03-28T03:30", "2027-10-31T12:00"])("round-trips %s", (local) => {
    expect(toLocalInput(fromLocalInput(local, "Europe/Paris"), "Europe/Paris")).toBe(local);
  });
});

describe("CSV", () => {
  it("reads French Excel files and reports bad rows", () => {
    const r = readPeople('\uFEFFPrénom;Nom;E-mail;Langue\r\nZoé;"Le Goff; Dr";ZOE@example.com;Français\r\nTom;;nope;en\r\n');
    expect(r.people).toEqual([{ first_name: "Zoé", last_name: "Le Goff; Dr", email: "zoe@example.com", language: "fr" }]);
    expect(r.problems).toEqual(["Row 3: this email doesn't look right"]);
  });
  it("neutralises formulas on export", () => expect(toCsv([['=1+1', 'a"b']])).toBe('\uFEFF"\'=1+1","a""b"\r\n'));
});

describe("exports", () => {
  it("include the blank page, line breaks and all", () => {
    const m = { name: "Zoé", answers: { ...emptyAnswers("Zoé", "zoe@example.com"), free: "Un poème\n\nsur les trains" }, transcript: null } as unknown as Parameters<typeof writtenText>[0];
    expect(writtenText(m)).toBe("ZOÉ\n\nWhatever you feel like writing\nUn poème\n\nsur les trains\n");
  });
});

describe("how to get back in", () => {
  const way = { language: "fr" as const, email: "lea@example.com", emailOpens: true, byMessage: true, sentAt: "2027-02-01T12:00:00Z", timezone: "Europe/Paris", site: "https://book.example" };
  it("is the email address once the site knows the link", () => {
    expect(wayIn(way)).toContain("https://book.example");
    expect(wayIn(way)).toContain("lea@example.com");
    expect(wayIn({ ...way, language: "en" })).toContain("enter your email address: lea@example.com");
  });
  it("is the original link until then, or while the address is missing", () => {
    for (const w of [{ ...way, emailOpens: false }, { ...way, email: null }]) expect(wayIn(w)).toContain("mon message du 1er février 2027");
  });
});

describe("retired questions", () => {
  it("are only shown to people who had answered them", () => {
    const a = emptyAnswers("Ann", "ann@example.com"), keys = (x: typeof a) => [...asked(ABOUT, x), ...asked(MESSAGE, x)].map((q) => q.key);
    expect(keys(a)).toEqual(["whereMet", "oneThing", "advice", "hope", "adventure", "song"]);
    expect(keys({ ...a, period: "2015", anythingElse: "Yes" })).toEqual(["whereMet", "period", "oneThing", "advice", "hope", "adventure", "song", "anythingElse"]);
  });
});

describe("what the book needs", () => {
  const make = (over: { free?: string; photos?: number; letter?: object; received?: string; voice?: object }) => needsOf({
    info: { letterReceivedAt: over.received ?? null }, letter: over.letter ?? { choice: null, status: null }, voice: over.voice ?? null,
    answers: { ...emptyAnswers("Ann", "ann@example.com"), free: over.free ?? "", photos: Array.from({ length: over.photos ?? 0 }, (_, i) => ({ id: String(i), caption: "" })) },
  } as unknown as Contribution);
  it("asks for two photographs, and a letter or some words", () => {
    expect(make({ free: "Hello", photos: 2 }).all).toBe(true);
    expect(make({ letter: { choice: "yes", status: "planning" }, photos: 2 }).all).toBe(true);
    expect(make({ received: "2027-10-01", photos: 2 }).all).toBe(true);
    expect(make({ free: "Hello", photos: 1 }).all).toBe(false);
    expect(make({ free: "  ", photos: 5 }).all).toBe(false);
    expect(make({ letter: { choice: "yes", status: "unsure" }, photos: 2 }).all).toBe(false);
    expect(make({ letter: { choice: "online" }, photos: 2 }).all).toBe(false);
    expect(make({ voice: { url: "x" }, photos: 2 }).all).toBe(false);
  });
});
