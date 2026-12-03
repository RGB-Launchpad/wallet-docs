// Ready-to-use Darkhorse Wallet Instant P2P adapter for rgbp2p.trade.
export {
  createInstantClient,
  getDarkhorseProvider,
  isMultiDeviceConflict,
  isOutputsCooldown,
  isUserRejected,
  watchDarkhorseProvider,
} from "../../examples/instant-p2p-adapter.ts";

export type {
  DarkhorseAccount,
  DarkhorseBuyInstantParams,
  DarkhorseBuyInstantResult,
  DarkhorseCancelInstantParams,
  DarkhorseCancelInstantResult,
  DarkhorseErrorCode,
  DarkhorseGetOutputsParams,
  DarkhorseGetOutputsResult,
  DarkhorseInstantListing,
  DarkhorseInstantOffer,
  DarkhorseListInstantParams,
  DarkhorseListInstantResult,
  DarkhorseNetwork,
  DarkhorseProviderError,
  DarkhorseWalletProvider,
} from "../../types/darkhorse-wallet.d.ts";
