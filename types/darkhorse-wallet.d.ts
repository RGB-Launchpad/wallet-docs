// TypeScript declarations for the Darkhorse Wallet browser provider (v1.4.0+).

export type DarkhorseNetwork = "mainnet" | "signet" | "regtest";

export type DarkhorseErrorCode =
  | "USER_REJECTED"
  | "NOT_ENABLED"
  | "WALLET_LOCKED"
  | "BACKUP_REQUIRED"
  | "ACCOUNT_CHANGED"
  | "METHOD_NOT_SUPPORTED"
  | "INVALID_PARAMS"
  | "ASSET_NOT_FOUND"
  | "NO_AVAILABLE_UTXOS"
  | "NETWORK_MISMATCH"
  | "INSUFFICIENT_BALANCE"
  | "LIGHTNING_OFF"
  | "INDEXER_BUSY"
  | "MULTI_DEVICE_CONFLICT"
  | "INTERNAL_ERROR";

export interface DarkhorseProviderError extends Error {
  code: DarkhorseErrorCode;
  legacyCode: number;
  data?: Record<string, unknown>;
}

export interface DarkhorseProviderInfo {
  ready: boolean;
  network: DarkhorseNetwork | null;
  protocol: "RGB_L1" | "RGB_LN" | null;
  engineVersion: string;
  consignmentVersion: "v0" | "v1";
  methods: string[];
  version: string;
}

export interface DarkhorseAccount {
  address: string;
  publicKey: string;
  network: DarkhorseNetwork;
}

export interface DarkhorseSignMessageResult {
  signature: string;
  address: string;
}

export interface DarkhorseReceiveParams {
  assetId?: string;
  amount?: string | number;
  minutes?: number;
  minConfirmations?: number;
}

export interface DarkhorseSendAssetParams {
  invoice: string;
  amount?: string | number;
  feeRate?: number;
  minConfirmations?: number;
}

export interface DarkhorseSendBitcoinParams {
  address: string;
  amountSats: string | number;
  feeRate?: number;
}

export interface DarkhorseInstantOffer {
  offerId?: string;
  assetId: string;
  amount: string;
  priceSats: string;
  state?: "OPEN" | string;
}

export interface DarkhorseInstantListing {
  psbt: string;
  consignment: string;
  templateTxid: string;
}

export interface DarkhorseGetOutputsParams {
  network?: DarkhorseNetwork;
}

export interface DarkhorseOutputTokenSummary {
  assetId: string;
  ticker: string;
  precision: number;
  free: string;
  listed: string;
  waiting: string;
  other: string;
}

export interface DarkhorseOutputListingMeta {
  offerId: string;
  stage: "ready" | "moving" | "cancelling";
  assetId: string;
  amount: string;
  priceSats: string;
}

export interface DarkhorseRgbOutput {
  outpoint: string;
  sats: string;
  state: "free" | "listed" | "moving" | "waiting" | "other";
  listing: DarkhorseOutputListingMeta | null;
  tokens: Array<{
    assetId: string;
    ticker: string;
    amount: string;
    precision: number;
  }>;
}

export interface DarkhorsePlainCoin {
  outpoint: string;
  sats: string;
  confirmed: boolean;
  justSpent: boolean;
}

export interface DarkhorsePendingReceive {
  ticker: string;
  amount: string;
  precision: number;
  at: number;
  txid: string;
}

export interface DarkhorseGetOutputsResult {
  tokens: DarkhorseOutputTokenSummary[];
  rgb: DarkhorseRgbOutput[];
  coins: DarkhorsePlainCoin[];
  pendingReceives: DarkhorsePendingReceive[];
}

export interface DarkhorseListInstantParams {
  offerId: string;
  offer: DarkhorseInstantOffer;
  network: DarkhorseNetwork;
  feeRate?: number;
  market?: string;
  token?: string;
}

export type DarkhorseListInstantResult =
  | {
      offerId: string;
      stage: "moving";
      txid: string;
    }
  | {
      offerId: string;
      stage: "ready";
      psbt: string;
      consignment: string;
      templateTxid: string;
      sellerOutpoint: string;
    };

export interface DarkhorseBuyInstantParams {
  offerId: string;
  offer: DarkhorseInstantOffer;
  listing: DarkhorseInstantListing;
  network: DarkhorseNetwork;
  feeRate?: number;
}

export interface DarkhorseBuyInstantResult {
  txid: string;
}

export interface DarkhorseCancelInstantParams {
  offerId: string;
  offer: DarkhorseInstantOffer;
  network?: DarkhorseNetwork;
  feeRate?: number;
  sellerOutpoint?: string;
}

export interface DarkhorseCancelInstantResult {
  offerId: string;
  stage: "cancelled" | "cancelling" | "sold";
  txid: string | null;
}

export type DarkhorseEventName =
  | "accountChanged"
  | "networkChanged"
  | "disconnect"
  | "transferReceived"
  | "transferSettled";

export interface RgbStandardProvider {
  readonly isRgbWallet: true;
  readonly version: string;
  readonly enabled: boolean;
  getInfo(): Promise<DarkhorseProviderInfo>;
  enable(): Promise<DarkhorseAccount>;
  connect(): Promise<DarkhorseAccount>;
  getAccount(): Promise<DarkhorseAccount | null>;
  getAddress(): Promise<{ address: string }>;
  signMessage(message: string): Promise<DarkhorseSignMessageResult>;
  blindReceive(args?: DarkhorseReceiveParams): Promise<Record<string, unknown>>;
  witnessReceive(args?: DarkhorseReceiveParams): Promise<Record<string, unknown>>;
  createUtxos(args?: Record<string, unknown>): Promise<Record<string, unknown>>;
  decodeRgbInvoice(invoice: string | { invoice: string }): Promise<Record<string, unknown>>;
  sendAsset(args: DarkhorseSendAssetParams): Promise<Record<string, unknown>>;
  getTransferStatus(id: string): Promise<Record<string, unknown>>;
  sendBitcoin(args: DarkhorseSendBitcoinParams): Promise<Record<string, unknown>>;
  makeLnInvoice(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  payLnInvoice(invoice: string | { invoice: string }): Promise<Record<string, unknown>>;
  getLnNodeId(): Promise<{ nodeId: string } | string>;
  enableLightning(): Promise<{ nodeId: string } | string>;
  on(event: DarkhorseEventName, cb: (payload: unknown) => void): void;
  off(event: DarkhorseEventName, cb: (payload: unknown) => void): void;
  removeListener(event: DarkhorseEventName, cb: (payload: unknown) => void): void;
}

export interface DarkhorseWalletProvider extends RgbStandardProvider {
  listInstant(params: DarkhorseListInstantParams): Promise<DarkhorseListInstantResult>;
  buyInstant(params: DarkhorseBuyInstantParams): Promise<DarkhorseBuyInstantResult>;
  cancelInstant(params: DarkhorseCancelInstantParams): Promise<DarkhorseCancelInstantResult>;
  getOutputs(params?: DarkhorseGetOutputsParams): Promise<DarkhorseGetOutputsResult>;
}

export interface RgbAnnounceProviderDetail {
  info: {
    uuid: string;
    name: string;
    rdns: string;
    icon: string;
  };
  provider: RgbStandardProvider;
}

declare global {
  interface Window {
    rgb?: RgbStandardProvider;
    darkhorse?: DarkhorseWalletProvider;
  }
}
