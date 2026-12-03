# Instant Mode P2P Protocol & Marketplace Architecture

> **Minimum Wallet Version**: Darkhorse Wallet `v1.4.0+` (Signet and Mainnet)
> **Provider Surface**: `window.darkhorse` (`listInstant`, `buyInstant`, `cancelInstant`, `getOutputs`)
> **Access Model**: Requires an approved HTTPS origin on the Instant P2P partner allowlist (see [Allowlist & Partnerships](allowlist-and-partnerships.md)).

This specification defines the complete wallet interface, wire format, and recommended platform architecture for building a non-custodial RGB Instant Mode P2P marketplace (supporting fungible RGB tokens and UDA/NFT collectibles) on top of Darkhorse Wallet.

All core marketplace workflows (seller listing, automatic exact-amount UTXO splitting, offline-verified atomic buying, on-chain/local cancellation, repricing, multi-lot splitting, sequential multi-order checkout, order expiry, and chain settlement reconciliation) are achievable with the four shipped methods below. No additional wallet APIs are needed.

---

## 1. Responsibility Boundary (Wallet vs. Marketplace)

| Responsibility | Darkhorse Wallet | Marketplace Platform (Frontend / Backend) |
| --- | --- | --- |
| Key custody & user consent | Stores keys locally; displays asset, amount, price, and fee in an approval popup for every write | Calls provider methods and handles `USER_REJECTED` |
| RGB UTXO management & splitting | Isolates colored UTXOs, auto-splits exact amounts to 330-sat outputs, freezes listed UTXOs | Does not run an RGB node or assemble PSBTs/consignments |
| Orderbook & persistence | Returns signed `{ psbt, consignment, templateTxid, sellerOutpoint }` to the page; never calls marketplace servers | Frontend submits the listing to the backend; backend validates, stores, and serves the orderbook |
| Matching, soft-locks & TTL | Does not track orderbook state or expiry timers | Backend manages visibility, short buyer contention locks (45-60s), and TTL hiding |
| Chain fill & cancel detection | Buyer broadcasts atomic fill tx; seller broadcasts self-spend cancel tx | Backend watches `sellerOutpoint` spend on Bitcoin to classify `FILLED` vs. `CANCELLED` |
| Buyer consignment delivery | Buyer wallet validates and delivers the finalized consignment to its own RGB relay **before** broadcasting BTC | Backend only stores and serves the seller's template `consignment` from `listInstant` |
| Repricing, multi-lot & multi-buy | Atomic single-order `listInstant`, `buyInstant`, `cancelInstant` | Frontend orchestrates cancel-then-relist, sequential multi-lot `offerId`s, and sequential checkout |

---

## 2. Method Reference

All methods live directly on `window.darkhorse` (not `window.darkhorse.rgb` and not `window.rgb`). Each returns a `Promise` resolving directly to the result object or rejecting with an `Error` containing `code`, `legacyCode`, and `message`.

### 2.1 Shared Parameter Rules

- `network`: `"mainnet" | "signet" | "regtest"` (case-insensitive; lowercase recommended). Required on `listInstant` and `buyInstant`; optional on `getOutputs` and `cancelInstant` (recommended on every call so network mismatches fail before any popup opens).
- `offer.assetId`: RGB contract ID matching `/^rgb:[A-Za-z0-9~_\-!$.%]{10,120}$/`.
- `offer.amount`: positive decimal integer string in base units (u64; `"1"` for UDA/NFT).
- `offer.priceSats`: positive decimal integer string in satoshis (`<= Number.MAX_SAFE_INTEGER`).
- `feeRate` (optional): integer `sat/vB` in `[1, networkMax]` (Signet max `500`). **Omitting `feeRate` is recommended** so the wallet estimates a reliable mempool-clearing rate automatically.

### 2.2 `window.darkhorse.getOutputs(params?)`

Reads settled/listed/pending RGB balances, per-UTXO states, plain BTC outputs, and pending receives.

```ts
const outputs = await window.darkhorse.getOutputs({ network: "signet" });
```

Response fields:

- `tokens[]`: `{ assetId, ticker, precision, free, listed, waiting, other }` (all amounts are base-unit decimal strings).
- `rgb[]`: `{ outpoint, sats, state, listing, tokens[] }`
  - `state`: `"free" | "listed" | "moving" | "waiting" | "other"`.
  - `listing`: `{ offerId, stage, assetId, amount, priceSats } | null`. Populated only for listings created by the calling origin (cross-site privacy isolation).
- `coins[]`: `{ outpoint, sats, confirmed, justSpent }`
  - `justSpent: true` indicates recently spent outputs or protected plain UTXOs (inscriptions/runes) excluded from purchase funding.
- `pendingReceives[]`: `{ ticker, amount, precision, at, txid }`.

**Consent and rate-limit rules**:

1. First call per origin per network displays a one-time "Share wallet outputs" approval prompt. Subsequent calls on that network execute silently.
2. Enforces a **5-second cooldown** (`5000 ms`) and single in-flight concurrency gate per origin. Overlapping or rapid calls reject with `INTERNAL_ERROR` (`Asked too recently; try again in a few seconds`).
3. Always wrap `getOutputs` in a shared frontend cache with `>= 15s` background polling and reuse cached data on cooldown errors.

### 2.3 `window.darkhorse.listInstant(params)`

Creates a seller pre-signed listing.

```ts
const res = await window.darkhorse.listInstant({
  offerId,
  offer: { assetId, amount, priceSats },
  network: "signet",
  // feeRate?: number
});
```

Two possible return shapes:

1. **Ready to publish** (wallet already held an exact-amount settled single-asset UTXO, or a previous split just confirmed):
   ```ts
   {
     offerId: string,
     stage: "ready",
     psbt: string,           // Base64, <= 20,000 chars
     consignment: string,    // Base64 (RGB v1), <= 4,000,000 chars
     templateTxid: string,   // 64-char lowercase hex
     sellerOutpoint: string, // "txid:vout"
   }
   ```
2. **Auto-split in progress** (no exact UTXO existed; wallet broadcast a self-split onto a dedicated 330-sat colored UTXO):
   ```ts
   {
     offerId: string,
     stage: "moving",
     txid: string,
   }
   ```
   Once `txid` reaches 1 confirmation, call `listInstant` again with the **same `offerId` and `offer`** to pre-sign that UTXO and receive `stage: "ready"`.

**Idempotency and safety rules**:

- Calling `listInstant` again with the same `offerId` and identical `offer` while `moving` returns `{ offerId, stage: "moving", txid }` without broadcasting a duplicate split.
- Calling `listInstant` again with the same `offerId` and identical `offer` while `ready` returns the cached `{ psbt, consignment, templateTxid, sellerOutpoint }` (safe recovery if the page crashed before posting to the marketplace backend).
- Calling `listInstant` with an active `offerId` and **modified** `assetId`, `amount`, or `priceSats` is rejected so two conflicting pre-signed PSBTs can never exist for one UTXO.
- Optional compatibility fields `market` and `token` are ignored; the wallet never calls marketplace servers.

### 2.4 `window.darkhorse.buyInstant(params)`

Atomically verifies and executes a buyer purchase without seller interaction.

```ts
const { txid } = await window.darkhorse.buyInstant({
  offerId,
  offer: { assetId, amount, priceSats, state: "OPEN" },
  listing: { psbt, consignment, templateTxid }, // sellerOutpoint is not required
  network: "signet",
  // feeRate?: number
});
```

Wallet verification and safety guarantees:

1. Verifies the template PSBT, seller signature, `templateTxid`, and exact net price (`payoutSats - sellerSats === priceSats`).
2. Checks `sellerOutpoint` on-chain: confirmed (outside Regtest/Local), unspent, exact value and `scriptPubKey` match. Rejects immediately at zero cost if already bought or cancelled.
3. Validates `consignment` off-chain from genesis to `templateTxid` and Output 2, verifying exact `assetId`, `amount`, and schema (`Uda` enforces `amount === "1"`).
4. Refuses self-buys; excludes protected/spent plain UTXOs; funds up to 4 plain BTC inputs and absorbs dust change (`< 546 sats`).
5. Opens a fresh 330-sat witness receive seal, signs buyer inputs, verifies the finalized transaction, and re-validates the patched final consignment against the final `txid`.
6. Persists state and posts the finalized consignment to the buyer's own RGB relay **before** broadcasting the Bitcoin transaction. On uncertain broadcast outcomes, retrying with the same `offerId` checks chain status or rebroadcasts safely without double-spending.

### 2.5 `window.darkhorse.cancelInstant(params)`

Cancels an active seller listing.

```ts
const res = await window.darkhorse.cancelInstant({
  offerId,
  offer: { assetId, amount, priceSats },
  network: "signet",
  sellerOutpoint, // strongly recommended fallback for restored wallets
});
// { offerId, stage: "cancelled" | "cancelling" | "sold", txid: string | null }
```

- While `moving` (never pre-signed): removes local reservation with zero on-chain fee and returns `{ offerId, stage: "cancelled", txid: null }`.
- While `ready` (pre-signed): verifies the UTXO is unspent on-chain, broadcasts a self-spend moving the tokens to a new colored UTXO to invalidate the old PSBT, and returns `{ offerId, stage: "cancelling", txid }`.
- Passing `sellerOutpoint` enables on-chain cancellation even if the seller reinstalled the extension, cleared browser data, or restored from backup on another machine.
- Already `sold`, `cancelled`, or `cancelling` listings return their current state idempotently.

---

## 3. Transaction Template & Server Verification

| Slot | Role | Format |
| --- | --- | --- |
| Input 0 | Buyer BTC funding placeholder | Replaced by 1-4 buyer plain BTC inputs in `buyInstant` |
| Input 1 | Seller RGB colored UTXO | Signed `SIGHASH_SINGLE \| ANYONECANPAY` in `tapKeySig`, `sequence = 0xfffffffd` |
| Output 0 | RGB commitment | `OP_RETURN` (0 sats, 34 bytes) |
| Output 1 | Seller BTC payout | Exact amount `priceSats + sellerInputSats` |
| Output 2 | Buyer RGB witness seal | 330-sat Taproot output |
| Output 3 (optional) | Buyer BTC change | Present when change `>= 546 sats` |

### Recommended Backend Checks on Listing Publish

1. `psbt` is valid Base64 (`<= 20,000` chars); `consignment` is valid Base64 (`<= 4,000,000` chars).
2. `templateTxid` is a 64-char hex txid matching the parsed template transaction.
3. `sellerOutpoint` (`txid:vout`) exists on-chain, is unspent, and is spent by PSBT Input 1.
4. Input 1 carries a valid `SIGHASH_SINGLE | ANYONECANPAY` signature matching the locking script of `sellerOutpoint` (P2TR or P2WPKH).
5. Output 1 pays at least `priceSats + sellerUtxoSats`.
6. Enforce uniqueness on `sellerOutpoint` among active `OPEN` listings (one UTXO maps to at most one active offer).

> Darkhorse `buyInstant` parses both Base64 and Hex PSBTs, both `tapKeySig` and `final_script_witness`, P2TR and P2WPKH seller inputs, and v0 or v1 input consignments. Platforms supporting multiple RGB wallets should still record `walletType` per listing and restrict cross-wallet fills to tested combinations.

---

## 4. End-to-End Flows

### 4.1 Seller Listing

```mermaid
sequenceDiagram
    participant S as Seller
    participant FE as Marketplace UI
    participant W as Darkhorse Wallet
    participant BE as Marketplace API
    participant BTC as Bitcoin Chain

    S->>FE: Submit asset, amount, price
    FE->>BE: POST /offers (create DRAFT, mint unique offerId)
    FE->>W: window.darkhorse.listInstant({ offerId, offer, network })
    W->>S: Approval popup
    S->>W: Approve
    alt Exact settled UTXO exists
        W-->>FE: { offerId, stage: "ready", psbt, consignment, templateTxid, sellerOutpoint }
        FE->>BE: POST /offers/:id/publish -> OPEN
    else Auto-split required
        W->>BTC: Broadcast 330-sat self-split tx
        W-->>FE: { offerId, stage: "moving", txid }
        FE->>BE: Store moveTxid -> MOVING
        BTC-->>BE: moveTxid reaches 1 confirmation
        BE-->>FE: Enable "Finish Listing"
        S->>FE: Click "Finish Listing"
        FE->>W: listInstant({ offerId, offer, network }) (same offerId)
        W->>S: Pre-sign approval popup
        S->>W: Approve
        W-->>FE: { offerId, stage: "ready", psbt, consignment, templateTxid, sellerOutpoint }
        FE->>BE: POST /offers/:id/publish -> OPEN
    end
```

### 4.2 Buyer Instant Purchase

```mermaid
sequenceDiagram
    participant B as Buyer
    participant FE as Marketplace UI
    participant BE as Marketplace API
    participant W as Darkhorse Wallet
    participant Relay as Buyer RGB Proxy
    participant BTC as Bitcoin Chain

    B->>FE: Click Buy
    FE->>BE: POST /offers/:id/lock (45-60s soft-lock) -> listing
    FE->>W: window.darkhorse.buyInstant({ offerId, offer, listing, network })
    W->>BTC: Verify sellerOutpoint confirmed & unspent
    W->>W: Validate PSBT signature, price & RGB consignment
    W->>B: Purchase approval popup
    B->>W: Approve
    W->>Relay: Upload finalized consignment first
    W->>BTC: Broadcast atomic fill transaction
    W-->>FE: { txid }
    FE->>BE: POST /offers/:id/fill -> FILLING
    BTC-->>BE: Outpoint spent with matching seller payout -> FILLED
```

### 4.3 Seller Cancellation

```mermaid
sequenceDiagram
    participant S as Seller
    participant FE as Marketplace UI
    participant W as Darkhorse Wallet
    participant BE as Marketplace API
    participant BTC as Bitcoin Chain

    S->>FE: Click Cancel
    FE->>W: window.darkhorse.cancelInstant({ offerId, offer, network, sellerOutpoint })
    alt Still MOVING
        W-->>FE: { offerId, stage: "cancelled", txid: null }
        FE->>BE: POST /offers/:id/cancel -> CANCELLED
    else OPEN
        W->>S: On-chain cancel approval popup
        S->>W: Approve
        W->>BTC: Broadcast self-spend tx
        W-->>FE: { offerId, stage: "cancelling", txid }
        FE->>BE: POST /offers/:id/cancel -> CANCELLING
        BTC-->>BE: Outpoint spent without seller payout -> CANCELLED
    end
```

---

## 5. Marketplace Architecture Blueprint

Use the patterns below to implement a complete production marketplace without needing custom wallet features.

### 5.1 Order State Machine & Data Model

```text
DRAFT ──(moving)──▶ MOVING ──(1 conf + ready)──▶ OPEN
  │                   │                           │
  └──(ready)──────────┼──────────────────────────▶│
                      └──(local cancel)──▶ CANCELLED
                                                  ├──(buyInstant)────▶ FILLING ──(1 conf)──▶ FILLED
                                                  ├──(cancelInstant)─▶ CANCELLING ──(1 conf)──▶ CANCELLED
                                                  └──(external spend)──────────────────────▶ FILLED / CANCELLED
```

Key columns for `offers`:

- `offer_id`: globally unique primary key (always create a new `offer_id` when repricing or relisting).
- `status`: `DRAFT | MOVING | OPEN | FILLING | FILLED | CANCELLING | CANCELLED | EXPIRED`.
- `network`, `asset_id`, `amount` (string), `price_sats` (bigint/string).
- `seller_address`, `seller_outpoint` (partial unique index where `status = 'OPEN'`).
- `seller_payout_script`, `seller_payout_sats` (extracted from PSBT Output 1 on publish).
- `psbt`, `consignment` (or object-storage key), `template_txid`.
- `move_txid`, `fill_txid`, `cancel_txid`.
- `soft_lock_by`, `soft_lock_until` (45-60s buyer contention lock).

### 5.2 Chain Watcher Reconciliation

Poll Esplora/Mempool for all `MOVING`, `OPEN`, `FILLING`, and `CANCELLING` offers:

1. **`MOVING`**: once `move_txid` has `>= 1` confirmation, prompt the seller to click "Finish Listing" (calls `listInstant` with the same `offerId`).
2. **`OPEN` / `FILLING` / `CANCELLING`**: inspect `/tx/{txid}/outspend/{vout}` for `seller_outpoint`:
   - **Unspent**: keep `OPEN` (revert stale `FILLING` rows if the reported tx never entered the mempool).
   - **Spent by `spendingTx`**: check `spendingTx.vout` for an output matching `scriptPubKey === seller_payout_script` and `value >= seller_payout_sats`:
     - Matched -> `FILLING` (in mempool) / `FILLED` (1 confirmation).
     - Not matched -> `CANCELLED` (1 confirmation).

### 5.3 Handling Common Marketplace Features on the Platform Side

| Feature | Recommended Platform Implementation |
| --- | --- |
| **Repricing an order** | Guide the seller through `cancelInstant` on the old offer, then mint a new `offerId` and call `listInstant` at the new price. |
| **Partial fills / multi-lot listings** | Let sellers split a large sale into multiple fixed-size lots (each with its own `offerId`), invoking `listInstant` per lot. Each lot lives on its own UTXO and can be bought or cancelled independently. |
| **Multi-order sweep checkout** | Let buyers select multiple orders and invoke `buyInstant` sequentially (`1/N`, `2/N`). Darkhorse immediately tracks spent buyer coins locally after each broadcast, preventing double-spends across back-to-back purchases when the buyer holds multiple BTC UTXOs or change. |
| **Order TTL / expiry** | Hide expired listings from the public orderbook in backend storage and remind sellers in "My Listings" to run `cancelInstant` if they want on-chain invalidation. |
| **Concurrent buyer races** | Acquire a 45-60s backend soft-lock on Buy click (released immediately on `USER_REJECTED`). On simultaneous broadcasts, Bitcoin consensus settles one tx and the losing buyer's `buyInstant` rejects with zero funds spent. |
| **UDA / NFT trading** | Use the exact same four methods with `offer.amount = "1"`. |
| **Multi-device wallet conflict** | On `error.code === "MULTI_DEVICE_CONFLICT"`, prompt the user to open Darkhorse Wallet, click "Sync latest", and retry. |
