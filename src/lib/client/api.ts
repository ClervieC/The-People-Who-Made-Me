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
    case "UNKNOWN_LINK": return L("We don’t recognise this link. Try opening it directly from your invitation.", "Ce lien n’est pas reconnu. Essaie de l’ouvrir directement depuis ton invitation.");
    case "REPLACED_LINK": return L("You’ve been sent a newer link. Please use the most recent one.", "Un lien plus récent t’a été envoyé. Utilise le plus récent.");
    case "NOT_ASKED": return L("This question is closed now.", "Cette question est maintenant fermée.");
    case "UNKNOWN_EMAIL": return L("We don’t know this address. Try another one, or open the link in your invitation the first time.", "On ne connaît pas cette adresse. Essaies-en une autre, ou ouvre le lien de ton invitation la première fois.");
    case "NEED_LINK": return L("Open the link in your invitation once more. After that, your email will be enough. Nothing you saved is lost.", "Ouvre encore une fois le lien de ton invitation. Ensuite, ton e-mail suffira. Rien de ce que tu as enregistré n’est perdu.");
    case "BAD_EMAIL": return L("This email doesn’t look right. Check it and try again.", "Cette adresse e-mail semble incorrecte. Vérifie-la et réessaie.");
    case "EMAIL_TAKEN": return L("This email is already used for another invitation. Open that one, or use a different address.", "Cette adresse est déjà utilisée pour une autre invitation. Ouvre celle-là, ou utilise une autre adresse.");
    case "WRONG_EMAIL": return L("That isn’t the address this invitation was sent to.", "Ce n’est pas l’adresse à laquelle l’invitation a été envoyée.");
    case "DEADLINE_PASSED": return L("The deadline has passed, so this page can no longer be changed.", "La date limite est passée : cette page ne peut plus être modifiée.");
    case "CHANGED_ELSEWHERE": return L("This page was changed in another tab or on another device. Reload to see the latest version.", "Cette page a été modifiée dans un autre onglet ou sur un autre appareil. Recharge-la pour voir la dernière version.");
    case "NO_SESSION": return L("Please enter your email again to open your page.", "Entre à nouveau ton e-mail pour ouvrir ta page.");
    case "TOO_MANY_PHOTOS": return L("You can add up to 10 photographs.", "Tu peux ajouter jusqu’à 10 photos.");
    case "ONE_PHOTO": return L("Please add at least one more photograph, or remove the one you added.", "Ajoute au moins une autre photo, ou retire celle que tu as ajoutée.");
    case "NO_ADDRESS": return L("The postal address isn’t available yet. Please come back a little later.", "L’adresse postale n’est pas encore disponible. Reviens un peu plus tard.");
    case "UNREADABLE_PHOTO": return L("We couldn’t read this file. Try a JPG, PNG or HEIC photograph.", "Impossible de lire ce fichier. Essaie une photo JPG, PNG ou HEIC.");
    case "MIC_BLOCKED": return L("The microphone is blocked. Allow it for this site in your browser, or choose an audio file instead.", "Le micro est bloqué. Autorise-le pour ce site dans ton navigateur, ou choisis plutôt un fichier audio.");
    case "NO_MIC": return L("No microphone was found. You can choose an audio file instead.", "Aucun micro trouvé. Tu peux choisir un fichier audio à la place.");
    case "UNREADABLE_AUDIO": return L("We couldn’t read this recording. Try an M4A, MP3 or WAV file.", "Impossible de lire cet enregistrement. Essaie un fichier M4A, MP3 ou WAV.");
    case "AUDIO_TOO_LONG": return L("This file is too large. Please keep it under 20 MB.", "Ce fichier est trop lourd. Il doit faire moins de 20 Mo.");
    default: return L("Something went wrong. Please try again in a moment.", "Un problème est survenu. Réessaie dans un instant.");
  }
}
