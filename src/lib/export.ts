import { ABOUT, FREE, MEMORIES, MESSAGE, answerText, relationshipLabel } from "./contribution";
import type { Memory } from "./client/useMemories";
import { toCsv } from "./csv";

export const fileName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "person";
export const extensionOf = (b: Blob) => (b.type === "image/png" ? "png" : "jpg");

/** One folder per person. The number keeps two people with the same name apart. */
export const folderOf = (m: Memory, index: number) => `${String(index + 1).padStart(2, "0")}-${fileName(m.name)}`;

export const participantsCsv = (people: Memory[]) => toCsv([
  ["Name", "First name", "Last name", "Email", "Language", "Relationship", "In their words", "Started", "Completed", "Letter", "Letter status", "Letter delivered", "Photographs"],
  ...people.map((m) => [m.name, m.first_name, m.last_name, m.email, m.language, relationshipLabel(m.answers?.relationship ?? ""), m.answers?.relationshipNote ?? "",
    m.started_at ?? "", m.submitted_at ?? "", m.letter_choice ?? "", m.letter_status ?? "", m.delivered_at ?? "", String(m.answers?.photos.length ?? 0)]),
]);

export const contributionsJson = (people: Memory[]) => JSON.stringify(people.map((m, i) => ({
  id: m.id, name: m.name, email: m.email, language: m.language, folder: folderOf(m, i),
  startedAt: m.started_at, completedAt: m.submitted_at,
  answers: m.answers && Object.fromEntries(Object.entries(m.answers).filter(([k]) => k !== "photos")),
  photographs: m.answers?.photos.map((p, n) => ({ number: n + 1, id: p.id, caption: p.caption })) ?? [],
  letter: { choice: m.letter_choice, status: m.letter_status, deliveredAt: m.delivered_at, transcript: m.transcript },
  voiceMessage: !!m.voice_id,
  unreadable: m.damaged || undefined,
})), null, 2);

export function writtenText(m: Memory): string {
  const a = m.answers;
  const parts = [m.name.toUpperCase(), a ? [relationshipLabel(a.relationship), a.relationshipNote].filter(Boolean).join(" · ") : ""];
  if (a) for (const q of [...ABOUT, ...MEMORIES, ...MESSAGE, ...FREE]) if (answerText(a, q.key)) parts.push(`${q.en}\n${answerText(a, q.key)}`);
  const captions = a?.photos.map((p, i) => p.caption && `${i + 1}. ${p.caption}`).filter(Boolean) ?? [];
  if (captions.length) parts.push(`Photograph captions\n${captions.join("\n")}`);
  if (m.transcript) parts.push(`Handwritten letter\n${m.transcript}`);
  return parts.filter(Boolean).join("\n\n") + "\n";
}
