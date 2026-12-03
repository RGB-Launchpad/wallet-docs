# Security Policy

## Reporting a Vulnerability

Please do not report security vulnerabilities through public GitHub issues, pull requests, or discussions.

If you discover a security issue affecting Darkhorse Wallet, the provider interface, transaction signing, consignment validation, or cloud backup handling:

1. Submit a private report via GitHub Security Advisories on this repository (Security tab -> Report a vulnerability), or contact the maintainers directly through established private partner channels.
2. Include:
   - Affected wallet version and network (`mainnet` / `signet` / `regtest`)
   - Clear reproduction steps or proof of concept
   - Expected impact and any suggested mitigation

## Disclosure Guidelines

- Give maintainers reasonable time to investigate, patch, and ship a store update before public disclosure.
- Do not test exploits against mainnet user funds or live production infrastructure. Use Signet or local Regtest environments for reproduction.
