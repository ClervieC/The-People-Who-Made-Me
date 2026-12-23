import { PersonInput } from "./person";

/** Reads comma, semicolon (French Excel) or tab separated files, with quotes. */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/, 1)[0];
  const sep = [";", "\t", ","].reduce((best, s) => (first.split(s).length > first.split(best).length ? s : best), ",");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const HEADERS: Record<string, keyof PersonInput> = {
  first_name: "first_name", firstname: "first_name", prenom: "first_name",
  last_name: "last_name", lastname: "last_name", surname: "last_name", nom: "last_name",
  email: "email", email_address: "email", mail: "email", language: "language", langue: "language",
};
const normal = (h: string) => h.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^e-mail/, "email").replace(/[\s-]+/g, "_");

export function readPeople(text: string): { people: PersonInput[]; problems: string[] } {
  const [head = [], ...rows] = parseCsv(text);
  const columns = head.map((h) => HEADERS[normal(h)]);
  if (!columns.includes("first_name") || !columns.includes("email")) return { people: [], problems: ["The first row needs the columns first_name and email (last_name and language are optional)."] };
  const people: PersonInput[] = [], problems: string[] = [];
  rows.forEach((row, i) => {
    const raw: Record<string, string> = {};
    columns.forEach((c, j) => { if (c) raw[c] = row[j] ?? ""; });
    raw.language = /^fr/i.test((raw.language ?? "").trim()) ? "fr" : "en";
    const r = PersonInput.safeParse(raw);
    if (r.success) people.push(r.data);
    else problems.push(`Row ${i + 2}: ${r.error.issues[0].message}`);
  });
  return { people, problems };
}

/** Leading = + - @ would run as a formula in spreadsheet apps. */
export const toCsv = (rows: string[][]) =>
  "\uFEFF" + rows.map((r) => r.map((c) => `"${(/^[=+\-@\t\r]/.test(c) ? `'${c}` : c).replace(/"/g, '""')}"`).join(",")).join("\r\n") + "\r\n";
