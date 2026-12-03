# PPRGB (`rgbp2p.trade`) Integration Profile

Partner-specific configuration and drop-in adapter for integrating **Darkhorse Wallet (`v1.4.0+`)** with `rgbp2p.trade` using the standard [Instant Mode P2P Protocol](../../docs/instant-p2p.md).

> Independent third-party partner profile. Allowlist inclusion grants browser injection and protocol method access only and does not imply shared ownership or joint operation.

## 1. Authorized Domains & Injection Behavior

| Origin | Supported Interfaces | Injection Mode |
| --- | --- | --- |
| `https://rgbp2p.trade` (and HTTPS subdomains) | Standard provider + Instant P2P (`listInstant`, `buyInstant`, `cancelInstant`, `getOutputs`) | Built-in auto-injection at `document_start` (`v1.4.2+`; `v1.4.0` to `v1.4.1` used a one-time toolbar site-access grant). |
| `https://*.pprgb.app` | Standard provider + Instant P2P + 4-step P2P swaps | Auto-injects on page load. |

## 2. Protocol Alignment Summary

- **Provider mount**: Call `window.darkhorse.listInstant`, `window.darkhorse.buyInstant`, `window.darkhorse.cancelInstant`, and `window.darkhorse.getOutputs` directly (not `window.darkhorse.rgb`).
- **Listing package**: Base64 PSBT (`<= 20,000` chars, seller Input 1 `SIGHASH_SINGLE | ANYONECANPAY` in `tapKeySig`, `sequence = 0xfffffffd`), Base64 RGB v1 consignment (`<= 4,000,000` chars), 64-hex `templateTxid`, and `"txid:vout"` `sellerOutpoint`.
- **Two-stage `listInstant`**: Returns `{ offerId, stage: "moving", txid }` when auto-splitting an exact 330-sat colored UTXO, and `{ offerId, stage: "ready", psbt, consignment, templateTxid, sellerOutpoint }` when called again with the same `offerId` after 1 confirmation. Frontend submits listings to the marketplace backend directly (`market` and `token` params are safely ignored).
- **`buyInstant` payload**: Pass `listing: { psbt, consignment, templateTxid }` (no `sellerOutpoint` required); returns `{ txid }`.
- **`cancelInstant`**: Zero-fee local cancel while `moving` (`stage: "cancelled", txid: null`); on-chain self-spend while `ready` (`stage: "cancelling", txid`). Always pass stored `sellerOutpoint` for restored-wallet fallback.
- **Error compatibility**: Rejections include both `error.code` and `error.legacyCode`. Check `error.code === "USER_REJECTED" || error.legacyCode === 4001` for user cancellations, and handle `MULTI_DEVICE_CONFLICT` per [Error Codes & Security Boundaries](../../docs/errors-and-security.md).

## 3. Drop-In Adapter & Signet Verification

- Copy [`adapter.ts`](adapter.ts) (or import [`../../examples/instant-p2p-adapter.ts`](../../examples/instant-p2p-adapter.ts) and [`../../types/darkhorse-wallet.d.ts`](../../types/darkhorse-wallet.d.ts)) directly into the `rgbp2p.trade` frontend.
- Run the 10-step Signet QA checklist in [Signet Testing & Acceptance Guide](../../docs/signet-testing.md) after updating to Darkhorse Wallet `v1.4.0+`.
