# Security Policy

KGEN is a password and wallet-mnemonic generator, so security reports are taken seriously.

## Reporting a vulnerability

Please report privately — **do not open a public issue**:

- Use GitHub's **"Report a vulnerability"** button on the [Security tab](../../security/advisories/new) of this repository.

Please include the affected page or file, steps to reproduce, and the impact you expect. You will receive an acknowledgement as soon as possible, and a fix will be prioritised over all other work.

## In scope

- Anything that could leak a generated password or mnemonic off the device (network requests, storage, clipboard misuse, third-party code)
- Weak or biased randomness, or BIP-39 output that does not match the standard
- Strength / entropy figures that overstate real security
- Bypasses of the Content-Security-Policy
- Cross-site scripting or HTML injection

## Out of scope

- Attacks that require a compromised device or browser
- Missing security headers that cannot be set on a static host and have no practical impact
