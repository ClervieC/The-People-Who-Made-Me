/**
 * Time-lock encryption with drand, a public randomness network run by a group
 * of independent organisations. A value locked to a future round cannot be
 * opened until the network publishes that round. Works in browser and Node.
 */
import {
  Buffer,
  HttpCachingChain,
  HttpChainClient,
  defaultChainInfo,
  roundAt,
  roundTime,
  timelockDecrypt,
  timelockEncrypt,
} from "tlock-js";

const RELAYS = ["https://api.drand.sh", "https://api2.drand.sh", "https://api3.drand.sh", "https://drand.cloudflare.com"];

const client = (relay: string) => {
  const options = {
    disableBeaconVerification: false,
    noCache: false,
    chainVerificationParams: { chainHash: defaultChainInfo.hash, publicKey: defaultChainInfo.public_key },
  };
  return new HttpChainClient(new HttpCachingChain(`${relay}/${defaultChainInfo.hash}`, options), options);
};

async function viaAnyRelay<T>(run: (c: HttpChainClient) => Promise<T>): Promise<T> {
  let last: unknown;
  for (const relay of RELAYS) {
    try {
      return await run(client(relay));
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

/** First round published at or after the given moment. */
export function roundFor(at: Date): number {
  const round = roundAt(at.getTime(), defaultChainInfo);
  return roundTime(defaultChainInfo, round) < at.getTime() ? round + 1 : round;
}

export const lockUntilRound = (secret: string, round: number) =>
  viaAnyRelay((c) => timelockEncrypt(round, Buffer.from(secret, "utf8"), c));

export const openTimeLock = (locked: string) =>
  viaAnyRelay(async (c) => (await timelockDecrypt(locked, c)).toString("utf8"));

/** Locks to a round that has already happened and opens it again. */
export async function selfTest(): Promise<void> {
  const round = roundFor(new Date(Date.now() - 60_000));
  if ((await openTimeLock(await lockUntilRound("test", round))) !== "test") throw new Error("Time lock self-test failed");
}
