export class ApiFailure extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function api<T = { ok: true }>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiFailure(0, "OFFLINE", "We couldn't reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiFailure(res.status, data?.error?.code ?? "SERVER_ERROR", data?.error?.message ?? "Something went wrong. Please try again.");
  return data as T;
}

export const messageOf = (e: unknown) => (e instanceof ApiFailure ? e.message : "Something went wrong. Please try again.");

/** Participant-facing errors in both languages, by code. */
export function explain(e: unknown, L: (en: string, fr: string) => string): string {
  switch (e instanceof ApiFailure ? e.code : "") {
    case "OFFLINE": return L("We couldn’t reach the server. Check your connection; we’ll keep trying.", "Impossible de joindre le serveur. Vérifie ta connexion ; on continue d’essayer.");
    case "UNKNOWN_LINK": return L("We don’t recognise this link. Try opening it directly from your invitation email.", "Ce lien n’est pas reconnu. Essaie de l’ouvrir directement depuis ton e-mail d’invitation.");
    case "REPLACED_LINK": return L("You’ve been sent a newer link. Please use the most recent email.", "Un lien plus récent t’a été envoyé. Utilise l’e-mail le plus récent.");
    case "WRONG_EMAIL": return L("That isn’t the address this invitation was sent to.", "Ce n’est pas l’adresse à laquelle l’invitation a été envoyée.");
    case "DEADLINE_PASSED": return L("The deadline has passed, so this page can no longer be changed.", "La date limite est passée : cette page ne peut plus être modifiée.");
    case "CHANGED_ELSEWHERE": return L("This page was changed in another tab or on another device. Reload to see the latest version.", "Cette page a été modifiée dans un autre onglet ou sur un autre appareil. Recharge-la pour voir la dernière version.");
    case "NO_SESSION": return L("Please open your personal link again.", "Ouvre à nouveau ton lien personnel.");
    case "TOO_MANY_PHOTOS": return L("You can add up to 10 photographs.", "Tu peux ajouter jusqu’à 10 photos.");
    case "ONE_PHOTO": return L("Please add at least one more photograph, or remove the one you added.", "Ajoute au moins une autre photo, ou retire celle que tu as ajoutée.");
    case "NO_ADDRESS": return L("The postal address isn’t available yet. Please come back a little later.", "L’adresse postale n’est pas encore disponible. Reviens un peu plus tard.");
    case "UNREADABLE_PHOTO": return L("We couldn’t read this file. Try a JPG, PNG or HEIC photograph.", "Impossible de lire ce fichier. Essaie une photo JPG, PNG ou HEIC.");
    default: return L("Something went wrong. Please try again in a moment.", "Un problème est survenu. Réessaie dans un instant.");
  }
}
