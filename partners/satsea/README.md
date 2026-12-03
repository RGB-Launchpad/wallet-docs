# SatSea (`satsea.xyz`) Integration Profile

Partner profile for integrating **Darkhorse Wallet** with `satsea.xyz` and its HTTPS subdomains.

> Independent third-party partner profile. Allowlist inclusion grants browser injection and standard provider access only and does not imply shared ownership or joint operation.

## 1. Authorized Domains & Injection Behavior

| Origin | Supported Interfaces | Injection Mode |
| --- | --- | --- |
| `https://*.satsea.xyz` | Standard provider (`window.rgb` / `window.darkhorse`: connection, BIP-322 `signMessage`, RGB/UDA invoices and transfers, Bitcoin payments, Lightning) | Built-in auto-injection at `document_start` |

## 2. Integration Notes

- **Provider discovery**: Detect Darkhorse Wallet via `rgb:announceProvider` / `rgb:ready` or `window.darkhorse` / `window.rgb`. See [Provider API](../../docs/provider-api.md).
- **Authentication**: Use `connect()` followed by `signMessage({ message })` for BIP-322 wallet authentication.
- **RGB & UDA asset flows**: Create invoices with `blindReceive` or `witnessReceive`, send assets with `sendAsset`, and inspect balances via `getBalance` / `getAssets` using [`../../types/darkhorse-wallet.d.ts`](../../types/darkhorse-wallet.d.ts).
- **Scope boundary**: `satsea.xyz` uses the standard provider interface only. Partner swap methods (`listInstant`, `buyInstant`, `cancelInstant`, `getOutputs`) are not enabled on this domain unless requested separately via [Allowlist Policy & Ecosystem Partnerships](../../docs/allowlist-and-partnerships.md).
- **Error handling**: Handle `USER_REJECTED` (`4001`), `NETWORK_MISMATCH`, and `MULTI_DEVICE_CONFLICT` per [Error Codes & Security Boundaries](../../docs/errors-and-security.md).

## 3. Signet Verification

- Run end-to-end connection, signing, and RGB/UDA transfer checks on Signet using [Signet Testing & Acceptance Guide](../../docs/signet-testing.md).
