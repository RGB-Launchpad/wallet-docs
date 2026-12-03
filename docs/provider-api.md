# Standard Provider API

This document specifies the general-purpose browser provider exposed by Darkhorse Wallet (`v1.4.0+`) for standard dApp authentication, RGB asset transfers, Bitcoin payments, and Lightning operations.

Standard provider methods work on **any HTTPS origin** without an allowlist once the user grants site access.

## 1. Provider Injection & Discovery

Darkhorse Wallet exposes two frozen objects on `window`:

- `window.rgb`: standard RGB provider layer (shared global name across RGB wallets).
- `window.darkhorse`: standard provider layer plus Darkhorse-specific partner methods (such as Instant P2P).

### Dynamic Injection (Optional Host Permissions)

Darkhorse Wallet uses Chrome optional host permissions rather than requesting blanket access to every website on install:

- On a user's first visit to a non-built-in HTTPS origin, `window.darkhorse` is not present until the user clicks the Darkhorse Wallet toolbar icon on that tab and enables site access.
- Immediately upon approval, Darkhorse hot-injects the provider into the open tab **without reloading the page** and dispatches `rgb:announceProvider` and `rgb:ready`.
- Subsequent visits to that origin inject automatically at `document_start`.
- Local development origins (`http://localhost`, `http://127.0.0.1`) inject when the wallet is switched to the `Local` (Regtest) network.

Frontends should always discover the provider dynamically:

```ts
function watchDarkhorse(onReady: (dh: NonNullable<Window["darkhorse"]>) => void): () => void {
  const check = () => {
    if (window.darkhorse) onReady(window.darkhorse);
  };
  const onAnnounce = (ev: Event) => {
    const detail = (ev as CustomEvent)?.detail;
    if (detail?.info?.rdns === "fun.dhorse.wallet") check();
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
```

Announcement metadata:

- `info.name`: `"Darkhorse Wallet"`
- `info.rdns`: `"fun.dhorse.wallet"`
- `info.icon`: inline PNG data URL
- `provider.version`: `"1"`

> Note: `rgb:announceProvider` passes the general `window.rgb` provider in `detail.provider`. Once `rdns === "fun.dhorse.wallet"` is detected, use `window.darkhorse` if you need Instant P2P methods.

## 2. Connection, Identity & Events

| Method | Prompt | Returns | Notes |
| --- | --- | --- | --- |
| `getInfo()` | None | `{ ready, network, protocol, engineVersion, consignmentVersion, methods, version }` | Safe before connecting; `network` is `"mainnet" \| "signet" \| "regtest" \| null` |
| `connect()` / `enable()` | Once per origin | `{ address, publicKey, network }` | Idempotent if already connected; opens unlock prompt first when locked |
| `getAccount()` | None | `{ address, publicKey, network } \| null` | Returns `null` when unauthorized or locked |
| `getAddress()` | None | `{ address }` | Rejects with `NOT_ENABLED` or `WALLET_LOCKED` |
| `signMessage(message)` | Every call | `{ signature, address }` | BIP-322 simple signature; `message` up to 16,384 characters |

Events (`on(event, cb)` / `off(event, cb)` / `removeListener(event, cb)`):

- `accountChanged`: emitted when the active wallet switches or updates.
- `networkChanged`: emitted when the active Bitcoin network changes.
- `disconnect`: emitted when the user revokes site access.
- `transferReceived`: emitted when a transfer tied to a handle issued to this origin arrives.
- `transferSettled`: emitted when a transfer tied to a handle issued to this origin settles.

## 3. RGB Transfers & Invoices

| Method | Prompt | Description |
| --- | --- | --- |
| `blindReceive(args?)` | Every call | Creates a blinded RGB invoice; requires an available colored UTXO slot |
| `witnessReceive(args?)` | Every call | Creates a witness RGB invoice |
| `createUtxos(args?)` | Every call | Creates empty colored UTXO slots for receiving RGB assets |
| `decodeRgbInvoice(invoice \| { invoice })` | None | Parses an RGB invoice without prompting |
| `sendAsset(args)` | Every call | Pays an RGB invoice after explicit user confirmation |
| `getTransferStatus(id)` | None | Checks status of a transfer handle issued to the calling origin |
| `sendBitcoin(args)` | Every call | Sends plain Bitcoin to one address after explicit user confirmation |

## 4. Lightning Methods

| Method | Prompt | Description |
| --- | --- | --- |
| `enableLightning()` | Once (when off) | Enables the wallet's RGB Lightning node and returns its public key |
| `getLnNodeId()` | None | Returns the running Lightning node public key |
| `makeLnInvoice(args)` | Every call | Creates an RGB or BTC Lightning invoice |
| `payLnInvoice(invoice \| { invoice })` | Every call | Pays a Lightning invoice after explicit user confirmation |

## 5. Intentionally Unsupported General-Layer Reads

To protect holder privacy on arbitrary websites, the following general-layer methods always reject with `METHOD_NOT_SUPPORTED`:

- `listAssets`, `getAssetBalance`, `getAssetMetadata`, `getBtcBalance`, `listTransfers`, `refresh`, `cancelReceive`, `issueAsset`.

Approved Instant P2P marketplaces use the per-network consented `window.darkhorse.getOutputs()` method documented in [Instant P2P Standard](instant-p2p.md).
