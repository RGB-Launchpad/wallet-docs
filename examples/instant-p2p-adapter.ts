import type {
  DarkhorseBuyInstantParams,
  DarkhorseBuyInstantResult,
  DarkhorseCancelInstantParams,
  DarkhorseCancelInstantResult,
  DarkhorseGetOutputsResult,
  DarkhorseListInstantParams,
  DarkhorseListInstantResult,
  DarkhorseNetwork,
  DarkhorseProviderError,
  DarkhorseWalletProvider,
} from "../types/darkhorse-wallet.d.ts";

const DARKHORSE_RDNS = "fun.dhorse.wallet";
const OUTPUTS_CACHE_MS = 5500;

export function getDarkhorseProvider(): DarkhorseWalletProvider | null {
  const dh = typeof window !== "undefined" ? window.darkhorse : undefined;
  if (!dh || typeof dh.listInstant !== "function") return null;
  return dh;
}

/**
 * Subscribe to Darkhorse provider availability, including live hot-injection
 * after a user grants site access from the extension icon without reloading.
 */
export function watchDarkhorseProvider(
  onAvailable: (provider: DarkhorseWalletProvider) => void,
): () => void {
  const check = () => {
    const dh = getDarkhorseProvider();
    if (dh) onAvailable(dh);
  };
  const onAnnounce = (ev: Event) => {
    const detail = (ev as CustomEvent<{ info?: { rdns?: string } }>).detail;
    if (detail?.info?.rdns === DARKHORSE_RDNS) check();
  };
  window.addEventListener("rgb:announceProvider", onAnnounce);
  window.addEventListener("rgb:ready", check);
  window.dispatchEvent(new CustomEvent("rgb:requestProvider"));
  check();
  return () => {
    window.removeEventListener("rgb:announceProvider", onAnnounce);
    window.removeEventListener("rgb:ready", check);
  };
}

export function isUserRejected(err: unknown): boolean {
  const e = err as Partial<DarkhorseProviderError> | null;
  return e?.code === "USER_REJECTED" || e?.legacyCode === 4001;
}

export function isMultiDeviceConflict(err: unknown): boolean {
  const e = err as Partial<DarkhorseProviderError> | null;
  return e?.code === "MULTI_DEVICE_CONFLICT";
}

export function isOutputsCooldown(err: unknown): boolean {
  const e = err as Partial<DarkhorseProviderError> | null;
  return e?.code === "INTERNAL_ERROR" && /asked too recently/i.test(String(e?.message || ""));
}

export function createInstantClient(network: DarkhorseNetwork) {
  let cached: { at: number; data: DarkhorseGetOutputsResult } | null = null;
  let inFlight: Promise<DarkhorseGetOutputsResult> | null = null;

  const requireProvider = (): DarkhorseWalletProvider => {
    const dh = getDarkhorseProvider();
    if (!dh) {
      throw new Error(
        "Darkhorse Wallet is not active on this tab. Open the extension icon to grant site access.",
      );
    }
    return dh;
  };

  return {
    connect() {
      return requireProvider().connect();
    },

    async getOutputs(force = false): Promise<DarkhorseGetOutputsResult> {
      const dh = requireProvider();
      if (!force && cached && Date.now() - cached.at < OUTPUTS_CACHE_MS) {
        return cached.data;
      }
      if (inFlight) return inFlight;
      inFlight = dh
        .getOutputs({ network })
        .then((data) => {
          cached = { at: Date.now(), data };
          return data;
        })
        .catch((err) => {
          if (isOutputsCooldown(err) && cached) return cached.data;
          throw err;
        })
        .finally(() => {
          inFlight = null;
        });
      return inFlight;
    },

    async listInstant(
      params: Omit<DarkhorseListInstantParams, "network">,
    ): Promise<DarkhorseListInstantResult> {
      const res = await requireProvider().listInstant({ ...params, network });
      cached = null;
      return res;
    },

    async buyInstant(
      params: Omit<DarkhorseBuyInstantParams, "network">,
    ): Promise<DarkhorseBuyInstantResult> {
      const res = await requireProvider().buyInstant({ ...params, network });
      cached = null;
      return res;
    },

    async cancelInstant(
      params: Omit<DarkhorseCancelInstantParams, "network">,
    ): Promise<DarkhorseCancelInstantResult> {
      const res = await requireProvider().cancelInstant({ ...params, network });
      cached = null;
      return res;
    },

    clearCache() {
      cached = null;
    },
  };
}
