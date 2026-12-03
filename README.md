# Darkhorse Wallet Integration Docs

Public integration specifications, TypeScript definitions, reference examples, and partner onboarding templates for integrating web applications and RGB trading platforms with Darkhorse Wallet (`v1.4.0+`).

## Choose Your Integration Path

| Mode | Provider Surface | Allowlist Required? | Typical Use Cases | Documentation |
| --- | --- | --- | --- | --- |
| **Standard dApp** | `window.rgb` or `window.darkhorse` | No (works on any HTTPS origin once the user enables site access) | Sign-in (`signMessage`), RGB invoices, RGB sends, Bitcoin payments, Lightning | [Provider API](docs/provider-api.md) |
| **Instant P2P Marketplace** | `window.darkhorse` (`listInstant`, `buyInstant`, `cancelInstant`, `getOutputs`) | Yes (HTTPS domain allowlist) | Non-custodial RGB token and UDA/NFT orderbooks, OTC desks, atomic pre-signed listings | [Instant P2P Standard](docs/instant-p2p.md) |

## Repository Structure

```text
.
├── docs/
│   ├── provider-api.md               # Standard provider discovery, auth, transfers, and Lightning
│   ├── instant-p2p.md                # Instant Mode P2P protocol and marketplace architecture blueprint
│   ├── errors-and-security.md        # Error codes, multi-device conflict handling, and security boundaries
│   ├── allowlist-and-partnerships.md # Domain allowlist criteria and ecosystem partnership process
│   └── signet-testing.md             # Signet setup and end-to-end acceptance checklist
├── types/
│   └── darkhorse-wallet.d.ts         # Zero-dependency TypeScript declarations (copy directly into your project)
├── examples/
│   ├── basic-connect.html            # Standalone browser smoke-test page (no build step)
│   └── instant-p2p-adapter.ts        # Reference TypeScript adapter for Instant P2P frontends
├── partners/
│   ├── pprgb/                        # PPRGB (rgbp2p.trade / pprgb.app) profile and drop-in adapter
│   ├── rgbstone/                     # RGBStone (rgbstone.com) partner integration profile
│   ├── satsea/                       # SatSea (satsea.xyz) partner integration profile
│   └── unseen/                       # UNSEEN (unseen.am) partner integration profile
└── .github/ISSUE_TEMPLATE/           # Structured GitHub Issue forms for allowlisting, partnerships, and bugs
```

## Partner Integrations & Ecosystem Compatibility

Darkhorse Wallet intentionally does not request `<all_urls>` blanket host permissions or the broad `tabs` permission. Any HTTPS website can connect via on-demand browser site access (`optional_host_permissions`). Built-in domains in `manifest.json` and `config.js` fall into two distinct, least-privilege categories:

1. **Swap Partner Domains (`SWAP_PARTNERS` / `INSTANT_SWAP_PARTNERS`)**: Reviewed third-party trading platforms (`pprgb.app`, `rgbp2p.trade`, `rgbstone.com`, `unseen.am`) granted built-in site access plus scoped swap method access for offer verification.
2. **Ecosystem Compatibility Sites**: Independent Bitcoin, NFT, and RGB web platforms (`bitmask.app`, `gamma.io`, `kaleidoswap.com`, `magiceden.io`, `satsea.xyz`, `unisat.io`) granted built-in site access solely for automatic provider discovery and connected-tab event delivery (`accountChanged`, `networkChanged`, `disconnect`, `transferReceived`, `transferSettled`) without requesting the broad `tabs` permission — no official badge and no swap-partner methods.

All non-`dhorse.fun` domains in `SITE.zones` and under `partners/` are independent third-party applications. Inclusion grants provider injection or protocol method access only and does not imply shared ownership, affiliation, or joint operation. Any project with a dedicated HTTPS domain and Signet deployment may apply using the [Partner Domain Allowlist Request](.github/ISSUE_TEMPLATE/allowlist-request.yml) form.

| Partner | Authorized Domain(s) | Supported Surface | Profile |
| --- | --- | --- | --- |
| **PPRGB** | `https://*.rgbp2p.trade`, `https://*.pprgb.app` | Standard provider, Instant P2P (`rgbp2p.trade` / `pprgb.app`), 4-step P2P swaps (`pprgb.app`) | [`partners/pprgb/`](partners/pprgb/README.md) |
| **RGBStone** | `https://*.rgbstone.com` | Standard provider, Instant P2P, 4-step P2P swaps | [`partners/rgbstone/`](partners/rgbstone/README.md) |
| **SatSea** | `https://*.satsea.xyz` | Standard provider (RGB/UDA assets, BIP-322 auth, Bitcoin, Lightning) | [`partners/satsea/`](partners/satsea/README.md) |
| **UNSEEN** | `https://*.unseen.am` | Standard provider, Instant P2P, 4-step P2P swaps | [`partners/unseen/`](partners/unseen/README.md) |

## Quick Start

1. Read [Provider API](docs/provider-api.md) for dynamic provider discovery (`rgb:announceProvider` / `rgb:ready`) and site connection.
2. Copy [`types/darkhorse-wallet.d.ts`](types/darkhorse-wallet.d.ts) into your frontend project for exact method signatures, payload shapes, and error codes.
3. If building an Instant P2P marketplace, read [Instant P2P Standard](docs/instant-p2p.md) and review [Allowlist & Partnerships](docs/allowlist-and-partnerships.md) before opening a domain allowlist request.
4. Test end-to-end on Signet using the [Signet Testing Guide](docs/signet-testing.md).

## Opening an Issue

Blank issues are disabled so every request contains the information needed for fast review:

- **Domain Allowlist Request** (for Instant P2P partner methods): use the *Partner Domain Allowlist Request* form.
- **Ecosystem Partnership**: use the *Ecosystem Partnership Proposal* form.
- **Integration Bug Report**: use the *Integration Bug Report* form (include wallet version, network, method, and exact `error.code`).
- **Protocol Feature Proposal**: review [Security Boundaries](docs/errors-and-security.md) first, then use the *Protocol Feature Proposal* form.

For security vulnerabilities, do not open a public issue. Follow [`SECURITY.md`](SECURITY.md).
