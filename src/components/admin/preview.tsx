"use client";
import { useState } from "react";
import type { Memory } from "@/lib/client/useMemories";
import { type Answers, emptyAnswers } from "@/lib/contribution";
import { Envelopes } from "./envelopes";

const someone = (id: string, name: string, language: string, answers: Partial<Answers>, extra: Partial<Memory> = {}): Memory => ({
  id, name, first_name: name, last_name: "", email: "", language, answers: { ...emptyAnswers(name, ""), ...answers }, key: null, damaged: false,
  started_at: null, updated_at: null, submitted_at: "sample", letter_choice: null, letter_status: null, delivered_at: null, transcript: null, voice_id: null, unsealed_at: null, ...extra,
});

/** Invented from start to finish. Nothing here comes from the real book. */
const PEOPLE = [
  someone("a", "Camille (exemple)", "fr", {
    relationship: "childhood", relationshipNote: "Voisines de palier",
    whereMet: "Dans l’escalier de l’immeuble, en 2003. Tu portais des bottes de pluie en plein mois d’août.",
    favourite: "Le soir où on a raté le dernier train et qu’on a décidé de rentrer à pied. Trois heures de marche, un paquet de biscuits pour deux, et on a refait le monde jusqu’à la porte de chez toi.\n\nJe crois que je n’ai jamais autant ri.",
    threeWords: ["Fous rires", "Biscuits", "Toujours"], oneThing: "Ne change rien, surtout pas les bottes de pluie.", envelope: "lilac", song: "« Alors on danse », évidemment.",
    photos: [{ id: "1", caption: "la plage, un jour de vent" }, { id: "2", caption: "tout en haut, enfin" }],
  }, { voice_id: "sample" }),
  someone("b", "Sam (exemple)", "en", {
    relationship: "travel", envelope: "navy", whereMet: "A hostel kitchen, fighting over the only clean pan.",
    funny: "You confidently ordered dinner in the local language and we got eleven desserts. We ate all of them.",
    adventure: "The night train we keep talking about. I’m bringing the pan.",
  }, { letter_choice: "yes", delivered_at: "sample" }),
  someone("c", "Tante Jo (exemple)", "fr", { relationship: "family", envelope: "coral", free: "Trente ans déjà ! Je te revois encore courir dans le jardin avec le chien derrière toi.\n\nJe t’embrasse fort." }),
];

export function Preview() {
  const [opened, setOpened] = useState(() => new Set<string>());
  return (
    <div>
      <p className="mb-8 rounded-xl bg-sun/40 px-4 py-3"><strong>Preview.</strong> These people and memories are made up. On the day, this page will hold the real ones.</p>
      <h1 className="mb-10 text-[clamp(2.75rem,8vw,5rem)]">The People Who <em className="not-italic text-raspberry">Made</em> Me</h1>
      <Envelopes people={PEOPLE} opened={opened} onOpen={(m) => setOpened((s) => new Set(s).add(m.id))} sample />
    </div>
  );
}
