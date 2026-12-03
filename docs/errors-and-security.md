# Error Codes & Security Boundaries

## 1. Error Shape

Every rejected provider call throws an `Error` instance with three properties:

- `error.code`: canonical string error code (primary programmatic branch key).
- `error.legacyCode`: numeric compatibility code (`4001`, `4100`, `4101`, `4900`).
- `error.message`: English diagnostic message.

Always branch on `error.code`. For user cancellations, check both fields for compatibility:

```ts
const isRejected = err?.code === "USER_REJECTED" || err?.legacyCode === 4001;
```

## 2. Error Code Reference

| `code` | `legacyCode` | Meaning | Recommended Frontend Action |
| --- | --- | --- | --- |
| `USER_REJECTED` | `4001` | User declined or closed an unlock or approval window | Reset UI button state; release any buyer soft-lock immediately |
| `NOT_ENABLED` | `4100` | Site is not connected yet | Call `window.darkhorse.connect()` and retry |
| `WALLET_LOCKED` | `4101` | No wallet exists or user cancelled unlock | Prompt user to create or unlock Darkhorse Wallet |
| `BACKUP_REQUIRED` | `4101` | Newly created recovery phrase has not been backed up | Prompt user to finish seed backup inside the wallet |
| `ACCOUNT_CHANGED` | `4100` | Active wallet changed mid-request | Refresh connected account state and ask user to retry |
| `NETWORK_MISMATCH` | `4900` | Active wallet network differs from `params.network` | Prompt user to switch network in Darkhorse Wallet settings |
| `INVALID_PARAMS` | `4900` | Missing or malformed fields, invalid `feeRate`, oversized PSBT/consignment | Fix client payload validation |
| `NO_AVAILABLE_UTXOS` | `4900` | Buyer lacks plain BTC or seller lacks settled colorable RGB UTXOs | Prompt user to fund BTC or wait for pending confirmations |
| `INSUFFICIENT_BALANCE` | `4900` | Asset or BTC balance too low for the requested operation | Refresh balances (`getOutputs`) and inform user |
| `ASSET_NOT_FOUND` | `4900` | Asset ID not known to the active wallet | Verify contract ID and active wallet account |
| `LIGHTNING_OFF` | `4900` | Lightning node is disabled | Call `enableLightning()` or guide user to the Lightning screen |
| `INDEXER_BUSY` | `4900` | Chain indexer rate-limited or unreachable (nothing broadcast) | Inform user no funds moved and suggest retrying shortly |
| `MULTI_DEVICE_CONFLICT` | `4900` | Wallet was updated on another device and needs cloud sync | Prompt user to open Darkhorse Wallet, click "Sync latest", and retry |
| `METHOD_NOT_SUPPORTED` | `4900` | Method unavailable or origin not on the partner allowlist | Check origin allowlist status and method name |
| `INTERNAL_ERROR` | `4900` | Operational refusal (see patterns below) | Handle actionable message patterns below |

### Actionable `INTERNAL_ERROR` Message Patterns

| Pattern | Meaning | Recommended Handling |
| --- | --- | --- |
| `/asked too recently/i` | `getOutputs` 5-second cooldown triggered | Reuse cached outputs silently; do not show an error toast |
| `/already waiting for approval/i` | Another approval popup from this origin is still open | Ask user to complete or close the existing wallet popup |
| `/someone just bought this listing\|already filled or spent/i` | Listing UTXO was already spent on-chain | Refresh orderbook state and notify user the offer is gone |
| `/broadcast status could not be confirmed/i` | Network timeout after consignment upload / broadcast attempt | Do **not** mint a new `offerId` to double-buy; ask user to check wallet activity or retry with the same `offerId` |

---

## 3. Hard Security Boundaries (Intentional Non-Features)

To protect self-custodial RGB assets and comply with browser extension store policies, Darkhorse Wallet enforces the following boundaries by design. Feature requests that ask to bypass these boundaries will be declined.

1. **No raw `signPsbt` or arbitrary `SIGHASH` signing**
   - RGB asset state lives on Bitcoin UTXOs. Blindly signing dApp-supplied PSBTs can permanently burn unrelated RGB assets held by the user. All P2P swaps use structured, wallet-verified methods (`listInstant`, `buyInstant`, `cancelInstant`).
2. **No popup-free silent signing or dApp session keys**
   - Every operation that moves funds, splits UTXOs, signs trade commitments, or spends BTC requires explicit user approval showing exact asset, amount, price, and fee. Only `getOutputs` executes silently after a one-time per-network grant.
3. **No wallet-to-marketplace HTTP submissions**
   - The wallet does not hold site login cookies or post listings to third-party APIs. The frontend receives `{ psbt, consignment, templateTxid, sellerOutpoint }` from `listInstant` and submits it to its own backend.
4. **No in-place repricing of an active `offerId`**
   - A `SIGHASH_SINGLE | ANYONECANPAY` PSBT remains valid on-chain until its UTXO is spent. Signing a new price for the same UTXO without cancelling on-chain first would allow buyers to fill at the old price. Always call `cancelInstant` and create a new `offerId`.
5. **No unconfirmed seller UTXOs or self-buys in `buyInstant`**
   - Unconfirmed parent transactions can be replaced or dropped after buyer BTC is spent; self-buys corrupt local spend/receive accounting. Both are refused automatically.
6. **Mandatory `getOutputs` consent and 5-second cooldown**
   - Prevents unauthorized balance scraping on first visit and protects public Bitcoin indexers from frontend polling loops.
7. **Multi-device write gating**
   - When the same recovery phrase is used across multiple devices, stale devices block RGB writes with `MULTI_DEVICE_CONFLICT` until synced to prevent accidental state divergence or asset burns.
