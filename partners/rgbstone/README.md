# RGBStone (`rgbstone.com`) Integration Profile

Partner profile for integrating **Darkhorse Wallet** with `rgbstone.com` and its HTTPS subdomains.

> Independent third-party partner profile. Allowlist inclusion grants browser injection and protocol method access only and does not imply shared ownership or joint operation.

## 1. Authorized Domains & Injection Behavior

| Origin | Supported Interfaces | Injection Mode |
| --- | --- | --- |
| `https://*.rgbstone.com` | Standard provider (`window.rgb` / `window.darkhorse`), Instant P2P (`listInstant`, `buyInstant`, `cancelInstant`, `getOutputs`), and 4-step P2P swaps | Built-in auto-injection at `document_start` |

## 2. Integration Notes

- **Provider discovery**: Listen for `rgb:announceProvider` and `rgb:ready` or read `window.darkhorse` / `window.rgb` directly after page load. See [Provider API](../../docs/provider-api.md).
- **Account connection & authentication**: Call `connect()` before reading addresses or requesting transfers, and use `signMessage({ message })` for BIP-322 session authentication.
- **Instant P2P support**: If enabling pre-signed atomic listings on `rgbstone.com`, call `window.darkhorse.listInstant`, `buyInstant`, `cancelInstant`, and `getOutputs` per [Instant Mode P2P Protocol](../../docs/instant-p2p.md) and reuse [`../../types/darkhorse-wallet.d.ts`](../../types/darkhorse-wallet.d.ts) and [`../../examples/instant-p2p-adapter.ts`](../../examples/instant-p2p-adapter.ts).
- **Error handling**: Check `error.code === "USER_REJECTED" || error.legacyCode === 4001` for user cancellations and handle `MULTI_DEVICE_CONFLICT` per [Error Codes & Security Boundaries](../../docs/errors-and-security.md).

## 3. Signet Verification

- Verify connection, signing, RGB transfers, and any swap flows against Darkhorse Wallet on Signet following [Signet Testing & Acceptance Guide](../../docs/signet-testing.md).
