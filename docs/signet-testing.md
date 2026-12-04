# Signet Testing & Acceptance Guide

Use this guide to test your Darkhorse Wallet integration end-to-end on Bitcoin Signet before enabling Mainnet.

## 1. Enabling Signet in Darkhorse Wallet

1. Install or update Darkhorse Wallet (`v1.4.0+`) from the Chrome Web Store.
2. Unlock the wallet, open **Settings -> Network**, enable **Test networks**, and switch to **Signet**.
3. Fund two separate test wallets (Seller and Buyer) with Signet BTC and a Signet RGB asset (plus a Signet UDA collectible if testing NFTs).

> Tip: Do not reuse the same wallet as both Seller and Buyer; `buyInstant` intentionally blocks self-buys.

## 2. First-Visit Site Access Check

1. Open your HTTPS Signet site (for example `https://your-domain.example`).
2. Click the Darkhorse Wallet toolbar icon on that tab and grant site access.
3. Confirm your page detects `window.darkhorse` immediately via `rgb:announceProvider` / `rgb:ready` **without refreshing the page**.

## 3. End-to-End Acceptance Checklist

Complete all 10 checks on Signet before moving to Mainnet:

1. **Connection & events**: Call `window.darkhorse.connect()` and verify `accountChanged`, `networkChanged`, and `disconnect` listeners update page state cleanly.
2. **Network mismatch guard**: Switch the wallet to Mainnet and invoke `listInstant({ ..., network: "signet" })`. Verify immediate rejection with `NETWORK_MISMATCH` and no approval popup.
3. **`getOutputs` consent & cooldown**: Switch back to Signet and call `getOutputs({ network: "signet" })`. Approve the one-time prompt, wait `> 5s`, call again, and verify silent return with `tokens`, `rgb`, `coins`, and `pendingReceives`. Verify rapid back-to-back calls fall back cleanly to cached outputs.
4. **Auto-split listing (`moving` -> `ready`)**: List an amount smaller than a held colored UTXO. Verify `{ offerId, stage: "moving", txid }`. After 1 confirmation, call `listInstant` again with the **same `offerId` and `offer`** and verify `{ offerId, stage: "ready", psbt, consignment, templateTxid, sellerOutpoint }`.
5. **Direct listing**: List an exact amount matching an existing settled single-asset UTXO. Verify single-step `stage: "ready"`.
6. **UTXO freeze & idempotency**:
   - Confirm `getOutputs` shows the listed UTXO with `state: "listed"` and same-origin `listing` metadata.
   - Re-calling `listInstant` with identical `offerId` and `offer` returns the exact same listing payload.
   - Re-calling `listInstant` with the same `offerId` and a modified price is rejected.
7. **Buyer instant purchase**: From the Buyer wallet, call `buyInstant` (with `listing: { psbt, consignment, templateTxid }`). Verify `{ txid }` returns after one approval popup, Buyer receives the RGB asset after 1 confirmation, Seller receives `priceSats + sellerUtxoSats`, and your backend records the order as filled.
8. **Self-buy refusal**: Attempt `buyInstant` from the Seller wallet on its own listing and verify rejection with zero BTC spent.
9. **Local cancel (`moving`)**: Start a split listing (`stage: "moving"`) and call `cancelInstant` before pre-signing. Verify zero-fee `{ offerId, stage: "cancelled", txid: null }`.
10. **On-chain cancel (`ready`)**: Call `cancelInstant` on an active listing (passing `sellerOutpoint`). Verify `{ offerId, stage: "cancelling", txid }`, confirm Seller's tokens return to `free` after 1 confirmation, your backend records the order as cancelled, and the old PSBT can no longer be bought.
