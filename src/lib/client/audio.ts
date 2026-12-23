import { ApiFailure } from "./api";

export const MAX_SECONDS = 180;
const MAX_BYTES = 20 * 1024 * 1024;

/** MP4 first: every current browser can play it back, iPhones included. */
export const recordingType = () =>
  ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));

export const canRecord = () => typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/** Works out the format from the first bytes, so nothing about it has to be stored. */
export function audioType(b: Uint8Array): { type: string; extension: string } | null {
  const text = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (text(4, 8) === "ftyp") return { type: "audio/mp4", extension: "m4a" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { type: "audio/webm", extension: "webm" };
  if (text(0, 4) === "OggS") return { type: "audio/ogg", extension: "ogg" };
  if (text(0, 4) === "RIFF") return { type: "audio/wav", extension: "wav" };
  if (text(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { type: "audio/mpeg", extension: "mp3" };
  return null;
}

export const audioBlob = (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes], { type: audioType(bytes)?.type ?? "audio/mp4" });

export async function readAudio(blob: Blob): Promise<Uint8Array<ArrayBuffer>> {
  if (blob.size > MAX_BYTES) throw new ApiFailure(0, "AUDIO_TOO_LONG", "Recording too large");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (!audioType(bytes)) throw new ApiFailure(0, "UNREADABLE_AUDIO", "Unreadable recording");
  return bytes;
}
