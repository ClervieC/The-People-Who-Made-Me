export const RELATIONSHIPS = [
  ["family", "Family", "Famille"],
  ["childhood", "Childhood", "Enfance"],
  ["school", "School", "École"],
  ["university", "University", "Études supérieures"],
  ["work", "Work", "Travail"],
  ["travel", "Travel / Living abroad", "Voyage / Vie à l’étranger"],
  ["friendship", "Friendship", "Amitié"],
  ["other", "Other", "Autre"],
] as const;

export type PhotoEntry = { id: string; caption: string };
export type Answers = {
  fullName: string; email: string; relationship: string; relationshipNote: string; whereMet: string; period: string;
  favourite: string; funny: string; reminds: string; threeWords: [string, string, string]; forgotten: string;
  oneThing: string; advice: string; hope: string; adventure: string; anythingElse: string; free: string;
  photos: PhotoEntry[];
};

export const emptyAnswers = (fullName: string, email: string): Answers => ({
  fullName, email, relationship: "", relationshipNote: "", whereMet: "", period: "",
  favourite: "", funny: "", reminds: "", threeWords: ["", "", ""], forgotten: "",
  oneThing: "", advice: "", hope: "", adventure: "", anythingElse: "", free: "", photos: [],
});

export type TextKey = { [K in keyof Answers]: Answers[K] extends string ? K : never }[keyof Answers];
export type Question = { key: TextKey | "threeWords"; en: string; fr: string; hint?: [string, string] };

export const ABOUT: Question[] = [
  { key: "whereMet", en: "When and where did we meet?", fr: "Quand et où nous sommes-nous rencontrés ?", hint: ["A rough guess is fine", "À peu près, c’est très bien"] },
  { key: "period", en: "Which period of my life do you associate yourself with?", fr: "À quelle période de ma vie t’associes-tu ?" },
];
export const MEMORIES: Question[] = [
  { key: "favourite", en: "What is your favourite memory of us?", fr: "Quel est ton souvenir préféré de nous ?", hint: ["Close your eyes, take the first one", "Ferme les yeux, prends le premier qui vient"] },
  { key: "funny", en: "Is there a funny, embarrassing or completely random moment involving us that you still remember?", fr: "Y a-t-il un moment drôle, gênant ou complètement improbable entre nous dont tu te souviens encore ?", hint: ["Nothing is off limits", "Tout est permis"] },
  { key: "reminds", en: "What is something that instantly reminds you of me?", fr: "Qu’est-ce qui te fait immédiatement penser à moi ?", hint: ["A song, a smell, a snack…", "Une chanson, une odeur, un goûter…"] },
  { key: "threeWords", en: "If you had to describe our relationship in three words, what would they be?", fr: "Si tu devais décrire notre relation en trois mots, lesquels choisirais-tu ?" },
  { key: "forgotten", en: "Is there a moment with me that you think I might have forgotten but you still remember?", fr: "Y a-t-il un moment avec moi que j’ai peut-être oublié, mais dont tu te souviens encore ?" },
];
export const MESSAGE: Question[] = [
  { key: "oneThing", en: "If you could tell me one thing, what would it be?", fr: "Si tu pouvais me dire une seule chose, ce serait quoi ?" },
  { key: "advice", en: "What advice would you give me for this next chapter of my life?", fr: "Quel conseil me donnerais-tu pour ce prochain chapitre de ma vie ?" },
  { key: "hope", en: "What is something you hope I will experience or accomplish?", fr: "Qu’est-ce que tu espères que je vivrai ou accomplirai ?" },
  { key: "adventure", en: "What adventure or experience should we still do together?", fr: "Quelle aventure ou expérience devons-nous encore vivre ensemble ?", hint: ["I might hold you to it", "Je risque de te prendre au mot"] },
  { key: "anythingElse", en: "Is there anything else you would like to tell me?", fr: "Y a-t-il autre chose que tu aimerais me dire ?" },
];
/** The blank page: no question, just room to write. */
export const FREE: Question[] = [
  { key: "free", en: "Whatever you feel like writing", fr: "Tout ce que tu as envie d’écrire" },
];

export const answerText = (a: Answers, key: Question["key"]) =>
  key === "threeWords" ? a.threeWords.filter((w) => w.trim()).join(" · ") : a[key].trim();
export const relationshipLabel = (value: string, lang: "en" | "fr" = "en") => {
  const r = RELATIONSHIPS.find(([k]) => k === value);
  return r ? r[lang === "fr" ? 2 : 1] : "";
};
