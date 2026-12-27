# KGEN — Local Password Generator

**Your Keys. Your Device. Your Privacy.**

KGEN generates strong passwords, passphrases, PINs and BIP-39 wallet mnemonics **entirely in your browser**. Nothing is sent anywhere, nothing is stored, no account, no tracking — and it works offline.

👉 **Use it:** [kgen.dev](https://kgen.dev) · [Help & User Guide](https://kgen.dev/help/)

This repository is public so you can **verify** those claims yourself instead of taking them on trust. It is source-available (view-only) — see [License](#license).

## Verify it yourself

| Claim | Where to look in the code | How to check in your browser |
|---|---|---|
| Passwords are generated locally with a cryptographically secure RNG | `randIndex()` in [`generator.js`](generator.js) — `crypto.getRandomValues()` with rejection sampling (no modulo bias); no `Math.random()` fallback | Load the page, switch off Wi-Fi, keep generating |
| The page cannot send data anywhere | The `Content-Security-Policy` meta tag in [`index.html`](index.html): `connect-src 'none'`, `form-action 'none'`, scripts only from the site itself | DevTools → Network: no requests when generating |
| Nothing is stored | History is a plain in-memory array (`passwordHistory` in `generator.js`); no cookies, `localStorage` or `IndexedDB` anywhere | Reload — History is empty |
| No tracking | No analytics or third-party scripts in any HTML file | DevTools → Network: no third-party requests |
| BIP-39 mnemonics follow the standard | `entropyToMnemonic()` in `generator.js` (`generateCryptoMnemonic()` redraws the whole phrase if a word repeats); official word list in [`bip39-wordlist.js`](bip39-wordlist.js) — its 2048 words, one per line, hash to the official `english.txt` SHA-256 `2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda` | Compare with the official BIP-39 test vectors |
| Strength numbers are honest | `exactEntropy()` in `generator.js` computes the generator's real outcome space, assuming the attacker knows KGEN's format | See the table in the [Help guide](https://kgen.dev/help/#strength) |

There is no build step: the files in this repository are exactly the files the website serves.

## Features

- **Random** passwords (default) — upper and lower case, digits and at least two symbols in no fixed position
- **Grouped** passwords (`K5m-G8r-F4z`) — no look-alike characters, easy to read and copy; no repeated characters
- **Passphrases** — Random words or memorable Story sentences
- **PIN** codes — 4 to 24 digits
- **BIP-39** recovery phrases (12/18/24 words) — never saved to History, Batch disabled
- Exact entropy in bits and a crack-time estimate for every password
- Session-only History, Copy All, keyboard shortcuts (G / C / B)
- Installable PWA, works fully offline

## Project structure

```
index.html                      Main tool (all formats)
passphrase-generator/index.html Passphrase page
pin-generator/index.html        PIN page
bip39-generator/index.html      BIP-39 page
404.html                        Not-found page
help/index.html                 Help & User Guide
generator.js                    All generation, entropy and History logic
words.js                        Word lists for Random / Story passphrases
bip39-wordlist.js               Official BIP-39 English word list (2048 words)
main.js                         Service-worker registration (offline support)
sw.js                           Offline cache (service worker)
styles.css                      Styles
_headers                        Hosting headers: tells the CDN not to alter the files
```

## Run locally

Any static file server works, for example:

```bash
python3 -m http.server 8092
# open http://localhost:8092
```

## Security

Found a vulnerability? Please see [SECURITY.md](SECURITY.md) — don't open a public issue.

## License

Copyright © 2026 KGEN.DEV. **Source-available, view-only.** You may read, run and verify the code; you may not copy, modify, redistribute, host or sell it. The KGEN website itself is free for personal and professional use. Full terms in [LICENSE](LICENSE).
