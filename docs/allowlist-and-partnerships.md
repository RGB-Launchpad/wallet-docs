# Allowlist Policy & Ecosystem Partnerships

This document explains which integrations work permissionlessly today, when a domain allowlist entry is required, and how to submit an allowlist or partnership request.

## 1. Do You Need an Allowlist?

| Integration Scope | Allowlist Needed? | How Users Connect |
| --- | --- | --- |
| Standard dApp (`connect`, `signMessage`, `blindReceive`, `witnessReceive`, `sendAsset`, `sendBitcoin`, Lightning) | **No** | Works on any HTTPS origin once the user enables site access from the Darkhorse Wallet toolbar icon |
| Local development (`http://localhost`, `http://127.0.0.1`) | **No** | Works automatically when Darkhorse Wallet is switched to `Local` (Regtest) |
| Built-in auto-injection (`document_start` discovery without manual site enable) | **Yes** | Requires an approved HTTPS partner domain listed in `manifest.json` / `config.js` |
| Instant Mode P2P (`listInstant`, `buyInstant`, `cancelInstant`, `getOutputs`) | **Yes** | Requires an approved HTTPS root domain on the Instant P2P partner list |

### Least-Privilege Injection & Third-Party Independence

Darkhorse Wallet deliberately avoids `<all_urls>` blanket host permissions and the broad `tabs` permission so ordinary browsing stays isolated from the extension. Regular dApps work permissionlessly via Chrome's `optional_host_permissions`. Built-in domains in `SITE.zones` are split into two least-privilege tiers:

- **Ecosystem compatibility sites**: Independent Bitcoin, NFT, and RGB platforms (`bitmask.app`, `gamma.io`, `kaleidoswap.com`, `magiceden.io`, `satsea.xyz`, `unisat.io`) receive built-in provider discovery and connected-tab wallet events (`accountChanged`, `networkChanged`, `disconnect`, `transferReceived`, `transferSettled`), with no official badge and no swap-partner methods.
- **Swap partner domains (`SWAP_PARTNERS` / `INSTANT_SWAP_PARTNERS`)**: Reviewed trading platforms listed under [`partners/`](../partners/) receive scoped swap method access and host access for offer verification.

Instant P2P methods expose detailed UTXO/balance inventory (`getOutputs`) and pre-sign `SIGHASH_SINGLE | ANYONECANPAY` Bitcoin commitments (`listInstant`). Restricting these methods to reviewed HTTPS partner domains protects users against phishing clones and misconfigured third-party frontends.

All non-`dhorse.fun` domains listed in `SITE.zones`, swap partner lists, and under `partners/` are independent third-party projects. Allowlist approval grants browser injection or protocol method access only and does not imply shared ownership, endorsement, or joint operation.

## 2. Domain Allowlist Requirements

Before opening a **Partner Domain Allowlist Request** issue, verify that your project meets all criteria below:

1. **Dedicated HTTPS root domain**: Provide one root domain (for example `example.trade`). Approval covers that root domain and its HTTPS subdomains (`https://*.example.trade`). Shared hosting suffixes (such as `*.github.io`, `*.vercel.app`, `*.pages.dev`, `*.ngrok-free.app`) are **not** eligible for allowlisting because unrelated parties can claim sibling subdomains.
2. **Working Signet deployment**: A live HTTPS Signet site (or staging subdomain under your own root domain) where reviewers can verify the UI flow.
3. **Strict adherence to the Instant P2P specification**:
   - Uses `window.darkhorse` directly (not `window.rgb`).
   - Implements dynamic provider discovery (`rgb:announceProvider` / `rgb:ready`) without requiring a page reload after the user enables site access.
   - Always passes `network` (`"signet"` or `"mainnet"`) on write calls.
   - Respects the 5-second `getOutputs` cooldown with client-side caching.
   - Performs server-side listing validation (PSBT signature, template txid, confirmed unspent outpoint, output payout amount, unique active outpoint).
4. **No security-boundary exceptions**: Your integration must work within [Error Codes & Security Boundaries](errors-and-security.md) (no `signPsbt`, no silent signing, no wallet-to-server HTTP posting).
5. **Domain security hygiene**: Control over DNS and HTTPS certificates on all subdomains under the requested root domain (a compromised subdomain inherits partner access).

## 3. How to Submit Requests

Use the structured forms on the repository's **Issues** tab:

1. **Instant P2P Domain Allowlist**: Open a *Partner Domain Allowlist Request* issue with your root domain, Signet URL, technical contact, and checklist confirmation.
2. **Ecosystem / Co-Marketing Partnership**: Open an *Ecosystem Partnership Proposal* issue describing your product, target RGB assets or user flows, Signet/Mainnet status, and desired collaboration scope (joint Signet testing, listing in `partners/`, cross-wallet format alignment, or co-marketing).

### Review & Rollout Lifecycle

1. Maintainers review the submitted domain and integration checklist in the issue thread.
2. Once approved, the root domain is added to the partner allowlist in the next scheduled Darkhorse Wallet release.
3. Projects may choose dynamic site access (no manifest permission change) or request built-in `document_start` injection in `manifest.json` once Signet verification is complete.
4. Once your integration passes the [Signet Testing Guide](signet-testing.md), you may open a pull request adding a concise partner folder under `partners/<your-project>/` (containing a `README.md` and optional frontend adapter).

## 4. Maintenance & Revocation

Allowlist entries may be paused or removed if:

- The domain expires, changes ownership without notice, or serves malicious/phishing content.
- A subdomain compromise exposes users to fraudulent offers.
- The site repeatedly violates protocol rules (for example, submitting tampered listings or hammering wallet APIs in tight loops).
