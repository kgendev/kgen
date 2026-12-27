// ====== KGEN generator.js · v1.25.2 · 2026-12-27 ======
// Original algorithm by the KGEN author (password.html, ~2005).
// Rewritten for KGEN with modern crypto APIs and grouped A9b format.
//
// Core design principles:
//   1. No character repeats in Grouped — same letter or digit never appears twice
//   2. Case-insensitive uniqueness — K and k count as the same letter
//   3. Exclude ambiguous chars: 0, 1, I, L, O, i, l, o
//   4. Random (default) for maximum strength; Grouped A9b (e.g. K5m-G8r-F4z)
//      for human readability
//   5. All generation happens client-side — nothing sent to any server

// ── Current password (used by click-to-copy on password box) ──
let currentPassword = "";
let currentParts    = null; // raw parts array for separator-only re-render
let currentTypeKey  = "";   // type at time of last generation
let currentModeKey  = "";   // sub-mode (random/story/crypto) at time of last generation
let currentLengthKey = "";  // length at time of last generation

// ── Character pools ─────────────────────────────────────────────
const UPPER_POOL       = "ABCDEFGHJKMNPQRSTUVWXYZ"; // excludes I, L, O
const LOWER_POOL       = "abcdefghjkmnpqrstuvwxyz"; // excludes i, l, o
const DIGIT_POOL       = "23456789";                 // excludes 0, 1
const SYMBOL_POOL      = "-@_$#%&*!";                // same nine symbols as the Separator list

// ── Group counts per length setting ─────────────────────────────
// Each A9b group = 3 chars (e.g. K5m). Total chars = groups × 3.
const GROUP_UNIT_COUNT = {
  length1: 2, // 2 groups =  6 chars: A9b-X8r
  length2: 4, // 4 groups = 12 chars
  length3: 6, // 6 groups = 18 chars
  length4: 8, // 8 groups = 24 chars
};

// ── Random format: characters per length, and the minimum of each kind ──
const RANDOM_LENGTHS = { length1: 6, length2: 12, length3: 18, length4: 24 };
const RANDOM_CLASSES = [
  { pool: UPPER_POOL,  min: 1 },
  { pool: LOWER_POOL,  min: 1 },
  { pool: DIGIT_POOL,  min: 1 },
  { pool: SYMBOL_POOL, min: 2 },
];

// ── PIN digits per length setting (length0 exists for PIN only) ──
const PIN_LENGTHS = { length0: 4, length1: 6, length2: 12, length3: 18, length4: 24 };

// ── Cryptographically secure random integer [0, max) ────────────
function randIndex(max) {
  if (!Number.isFinite(max) || max <= 0) return 0;
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    // Rejection sampling to avoid modulo bias
    const limit = Math.floor(0x100000000 / max) * max;
    do { window.crypto.getRandomValues(arr); } while (arr[0] >= limit);
    return arr[0] % max;
  }
  // Never fall back to Math.random() — it is not cryptographically secure.
  throw new Error("Secure random generator (crypto.getRandomValues) is not available in this browser.");
}

// ── Fisher-Yates shuffle using secure RNG ───────────────────────
function shuffleArray(input) {
  const a = input.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randIndex(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Pick `length` unique integers from [min, max] ───────────────
function getUnrepeatableRandomNumberArray(min, max, length) {
  const rangeSize = max - min + 1;
  if (length > rangeSize) {
    throw new Error(`Need ${length} unique values, but only ${rangeSize} available.`);
  }
  const result = [];
  while (result.length < length) {
    const n = randIndex(rangeSize) + min;
    if (!result.includes(n)) result.push(n);
  }
  return result;
}

// ── Pick `count` unique characters from a pool string ───────────
function uniqueCharsFromPool(pool, count) {
  const chars = Array.from(new Set([...pool]));
  if (count > chars.length) {
    throw new Error(`Need ${count} unique chars, but only ${chars.length} available.`);
  }
  const indexes = getUnrepeatableRandomNumberArray(0, chars.length - 1, count);
  return indexes.map(i => chars[i]);
}

// ── Pick unique letter bases (case-insensitive) ──────────────────
// K and k are treated as the same letter — both are excluded once
// one of them is used. This prevents visually confusing passwords
// like K5k or B3b where the same letter appears in both cases.
function uniqueLetterBases(count) {
  const bases = LOWER_POOL.split("");
  if (count > bases.length) {
    throw new Error(`Need ${count} unique letter bases, but only ${bases.length} available.`);
  }
  const indexes = getUnrepeatableRandomNumberArray(0, bases.length - 1, count);
  return indexes.map(i => bases[i]);
}

// ── Check for case-insensitive duplicate letters/digits ──────────
function hasCaseInsensitiveDuplicates(text) {
  const seen = new Set();
  for (const ch of String(text)) {
    if (/^[A-Za-z0-9]$/.test(ch)) {
      const key = ch.toLowerCase();
      if (seen.has(key)) return true;
      seen.add(key);
    }
  }
  return false;
}

// ── Pick `count` unique items from a list, shuffled ─────────────
function uniqueItems(list, count) {
  const clean = Array.from(new Set((Array.isArray(list) ? list : []).filter(Boolean)));
  if (clean.length === 0) return [];
  return shuffleArray(clean).slice(0, Math.min(count, clean.length));
}

// ── Read selected radio button value ────────────────────────────
function getSelected(name, fallback) {
  const nodes = document.getElementsByName(name);
  for (const n of nodes) if (n && n.checked) return n.value;
  return fallback;
}

// ── Selected format and its sub-mode ────────────────────────────
// BIP-39 is its own choice in the Format row. Internally it is a word
// list too, so it is handled as type "words" with mode "crypto".
function getTypeKey() {
  const v = getSelected("selecttype", "mixed");
  return v === "bip39" ? "words" : v;
}

// Passphrase → random / story. BIP-39 → crypto. Random, Grouped and PIN → "".
function getModeKey(typeKey) {
  if (getSelected("selecttype", "mixed") === "bip39") return "crypto";
  if (typeKey === "words") return getSelected("passphrasemode", "random");
  return "";
}

// ── Read selected separator (handles Custom input) ───────────────
function getSelectedSymbol() {
  const selected = getSelected("symbol", "-");
  if (selected === "custom") {
    const input = document.getElementById("symbol_custom");
    return input && input.value ? input.value[0] : "";
  }
  return selected || "";
}

// ── Generate PIN (numbers only, repetition allowed) ──────────────
// Uses full 0-9 digit range. Length matches grouped password length
// for consistency across all three password types.
function generatePin(lengthKey) {
  const len = PIN_LENGTHS[lengthKey] || 12;
  const digits = "23456789"; // excludes 0 and 1 (ambiguous)
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(b => digits[b % 8]).join("");
}

// ── Generate grouped A9b password ───────────────────────────────
// Format: [Upper][Digit][lower] repeated per group, joined by separator.
// Example (Long, dash): K5m-G8r-F4z-P9b-R4p-T7n
// Rules:
//   - Each group uses 2 unique letter bases (uppercase + lowercase)
//   - No letter base is reused across groups (case-insensitively)
//   - Digits are unique across all groups
//   - Separator is placed between every group; empty string = no separator
function generateGroupedPassword(lengthKey) {
  const groupCount = GROUP_UNIT_COUNT[lengthKey] || GROUP_UNIT_COUNT.length3;

  const letterBases = uniqueLetterBases(groupCount * 2);
  const upperBases  = letterBases.slice(0, groupCount);
  const lowerBases  = letterBases.slice(groupCount);
  const uppers      = upperBases.map(ch => ch.toUpperCase());
  const lowers      = lowerBases.map(ch => ch.toLowerCase());
  const digits      = uniqueCharsFromPool(DIGIT_POOL, groupCount);

  const groups = [];
  for (let i = 0; i < groupCount; i++) {
    groups.push(`${uppers[i]}${digits[i]}${lowers[i]}`);
  }
  return groups; // returns array
}

// ── Generate Random password (default format) ────────────────────
// Every position is drawn independently from all 63 characters, so nothing
// has a fixed place. If a kind is missing, there are fewer than two symbols
// or the first character is not a letter, the whole password is redrawn; no character is ever patched in,
// so every valid password stays equally likely.
function generateRandomPassword(lengthKey) {
  const count = RANDOM_LENGTHS[lengthKey] || 18;
  const pool  = RANDOM_CLASSES.map(c => c.pool).join("");
  const LETTERS = UPPER_POOL + LOWER_POOL;
  for (;;) {
    const chars = Array.from({ length: count }, () => pool[randIndex(pool.length)]);
    const ok = LETTERS.includes(chars[0]) && RANDOM_CLASSES.every(c => chars.filter(ch => c.pool.includes(ch)).length >= c.min);
    if (ok) return chars; // returns array
  }
}

// ── Generate Story passphrase (vivid scene) ──────────────────────
// Template: [adj] [noun] [verb] [adj] [noun] (+ more for longer lengths)
// Creates a memorable visual scene like "tiny elephant forgot purple umbrella"
function generateStoryPassword(lengthKey) {
  const adj  = typeof STORY_ADJECTIVES !== "undefined" ? STORY_ADJECTIVES : [];
  const noun = typeof STORY_NOUNS      !== "undefined" ? STORY_NOUNS      : [];
  const verb = typeof STORY_VERBS      !== "undefined" ? STORY_VERBS      : [];

  const pick = (arr) => arr[randIndex(arr.length)];

  const unit = ['adj','noun','verb','adj','noun'];
  const repeatMap = { length1: 1, length2: 2, length3: 3, length4: 5 };
  const repeat = repeatMap[lengthKey] || 1;
  const pattern = [];
  for (let i = 0; i < repeat; i++) pattern.push(...unit);

  return pattern.map(type => {
    if (type === 'adj')  return pick(adj);
    if (type === 'noun') return pick(noun);
    if (type === 'verb') return pick(verb);
  }); // returns array
}

// ── Generate word-based passphrase ───────────────────────────────
// Picks unique words from the word list, joined by separator.
// Word counts: Short=3, Medium=6, Long=9, Ultra=12
function generateWordPassword(wordList, lengthKey) {
  const countMap = { length1: 4, length2: 8, length3: 12, length4: 24 };
  return uniqueItems(wordList, countMap[lengthKey] || 8); // returns array
}

// ── Generate BIP-39 compliant crypto wallet mnemonic ─────────────
// Strictly follows the BIP-39 spec so the result is compatible with
// hardware wallets (Ledger, Trezor, etc) and software wallets.
//
// DO NOT alter this logic without re-validating against official
// BIP-39 test vectors — any deviation breaks wallet compatibility
// and can cause real loss of funds.
//
// lengthKey -> entropy bits -> word count:
//   length1 (Short)  = 128 bits = 12 words
//   length2 (Medium) = 192 bits = 18 words
//   length3 (Long)   = 256 bits = 24 words
//   length4 (Ultra)  is not used in Crypto mode (BIP-39 has no 25-word form)
const BIP39_STRENGTH_MAP = { length1: 128, length2: 192, length3: 256 };

function bytesToBits(bytes) {
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  return bits;
}

// Turns entropy into words exactly as the BIP-39 spec defines.
async function entropyToMnemonic(entropyBytes) {
  const strengthBits = entropyBytes.length * 8;
  const wordlist = typeof BIP39_WORDLIST !== "undefined" ? BIP39_WORDLIST : null;
  if (!wordlist || wordlist.length !== 2048) {
    throw new Error("BIP-39 wordlist not loaded correctly.");
  }

  // 1. Checksum = first (strengthBits/32) bits of SHA-256(entropy)
  const hashBuffer = await crypto.subtle.digest("SHA-256", entropyBytes);
  const hashBytes = new Uint8Array(hashBuffer);
  const checksumBitLen = strengthBits / 32;

  // 2. entropy bits + checksum bits (length always divisible by 11)
  const allBits = bytesToBits(entropyBytes) + bytesToBits(hashBytes).slice(0, checksumBitLen);

  // 3. Split into 11-bit groups -> word indices -> words
  const words = [];
  for (let i = 0; i < allBits.length; i += 11) {
    const index = parseInt(allBits.slice(i, i + 11), 2);
    words.push(wordlist[index]);
  }
  return words; // array of 12 / 18 / 24 words
}

// KGEN only shows phrases in which every word is different. A phrase with a
// repeated word is discarded whole and drawn again from fresh entropy; words
// are never swapped, because that would break the checksum. Every result is
// a standard BIP-39 phrase, and all repeat-free phrases stay equally likely.
async function generateCryptoMnemonic(lengthKey) {
  const strengthBits = BIP39_STRENGTH_MAP[lengthKey] || 128;
  const entropyBytes = new Uint8Array(strengthBits / 8);
  for (;;) {
    crypto.getRandomValues(entropyBytes);
    const words = await entropyToMnemonic(entropyBytes);
    if (new Set(words).size === words.length) return words;
  }
}

// ── Exact entropy of the generator ─────────────────────────────
// Entropy is computed from HOW the password was built (the number of
// equally likely outcomes of the generator), not from the characters
// that happen to appear. This is the honest number: an attacker who
// knows KGEN's format only has to search this space.
//
//   Mixed (the Random format): every string of n characters from the 63
//             allowed ones that has the required minimum of each kind and
//             starts with a letter
//             → log2(number of such strings), counted exactly
//   Grouped (n groups): 2n distinct letter bases out of 23, ordered
//                       (case is fixed by position) × n distinct digits
//                       out of 8, ordered  → log2(P(23,2n) · P(8,n))
//   PIN:      8 digits (2-9), repetition allowed  → len × log2(8)
//   Random:   k distinct words from COMMON_WORDS  → log2(P(N,k))
//   Story:    [adj noun verb adj noun] per unit   → Σ log2(list size)
//   Crypto:   BIP-39 entropy (128 / 192 / 256 bits) minus the phrases with
//             a repeated word, which are never shown: k distinct words out
//             of 2048 → bits + log2(P(2048,k) / 2048^k)
//             (about 0.05 / 0.1 / 0.2 bits less)
// Separators are fixed per password, so they add no entropy.
function log2Perm(n, k) {
  let bits = 0;
  for (let i = 0; i < k; i++) bits += Math.log2(n - i);
  return bits;
}

// Random passwords of n characters: a first letter (capital or small) × every
// rest of n-1 characters that still meets the minimums, one fewer of that kind.
function countRandomPasswords(n) {
  return [UPPER_POOL, LOWER_POOL].reduce((sum, first) => {
    const rest = RANDOM_CLASSES.map(c => c.pool === first ? { pool: c.pool, min: c.min - 1 } : c);
    return sum + first.length * countStrings(n - 1, rest);
  }, 0);
}

// How many strings of n characters have the minimum of each kind in classes.
// ways[i] = arrangements of i characters using the kinds handled so far;
// adding k characters of the next kind: choose their places × pick them.
function countStrings(n, classes) {
  let ways = [1];
  for (let i = 1; i <= n; i++) ways[i] = 0;
  for (const { pool, min } of classes) {
    const next = new Array(n + 1).fill(0);
    for (let i = 0; i <= n; i++) {
      let places = 1; // C(i, k)
      for (let k = 0; k <= i; k++) {
        if (k >= min) next[i] += ways[i - k] * places * Math.pow(pool.length, k);
        places = places * (i - k) / (k + 1);
      }
    }
    ways = next;
  }
  return ways[n];
}

function exactEntropy(typeKey, lengthKey, modeKey) {
  if (typeKey === "numeric") {
    return (PIN_LENGTHS[lengthKey] || 12) * Math.log2(DIGIT_POOL.length);
  }
  if (typeKey === "words") {
    if (modeKey === "crypto") {
      const bits = BIP39_STRENGTH_MAP[lengthKey] || 128;
      const k = (bits + bits / 32) / 11; // 12 / 18 / 24 words
      return bits + log2Perm(2048, k) - 11 * k;
    }
    if (modeKey === "story") {
      const a = (typeof STORY_ADJECTIVES !== "undefined") ? STORY_ADJECTIVES.length : 1;
      const n = (typeof STORY_NOUNS      !== "undefined") ? STORY_NOUNS.length      : 1;
      const v = (typeof STORY_VERBS      !== "undefined") ? STORY_VERBS.length      : 1;
      const repeatMap = { length1: 1, length2: 2, length3: 3, length4: 5 };
      const unitBits = 2 * Math.log2(a) + 2 * Math.log2(n) + Math.log2(v);
      return unitBits * (repeatMap[lengthKey] || 1);
    }
    const countMap = { length1: 4, length2: 8, length3: 12, length4: 24 };
    const N = (typeof COMMON_WORDS !== "undefined") ? new Set(COMMON_WORDS).size : 468;
    return log2Perm(N, Math.min(countMap[lengthKey] || 8, N));
  }
  if (typeKey === "mixed") {
    return Math.log2(countRandomPasswords(RANDOM_LENGTHS[lengthKey] || 18));
  }
  // Grouped
  const g = GROUP_UNIT_COUNT[lengthKey] || GROUP_UNIT_COUNT.length3;
  return log2Perm(LOWER_POOL.length, 2 * g) + log2Perm(DIGIT_POOL.length, g);
}

// Thresholds: <28=Very Weak, 28-35=Weak, 36-59=Good, 60-127=Strong, ≥128=Very Strong
function estimateStrength(password, typeKey, lengthKey, modeKey) {
  if (!password || password === "generation_error") return { score: 0, label: "Very Weak", entropy: 0 };
  // Rounded first, so the label always agrees with the number on screen
  const entropy = Math.round(exactEntropy(typeKey, lengthKey, modeKey) * 10) / 10;

  let label = "Very Weak";
  if (entropy >= 128) label = "Very Strong";
  else if (entropy >= 60)  label = "Strong";
  else if (entropy >= 36)  label = "Good";
  else if (entropy >= 28)  label = "Weak";

  const score = Math.max(0, Math.min(100, (entropy / 128) * 100));
  return { score: Math.round(score * 10) / 10, label, entropy };
}

// ── Map strength label to color ──────────────────────────────────
function strengthColor(label) {
  if (label === "Very Weak") return "#ef4444"; // red
  if (label === "Weak")      return "#f97316"; // orange
  if (label === "Good")      return "#22c55e"; // green
  if (label === "Strong")    return "#10b981"; // teal
  return "#22c55e";                            // Very Strong = green
}

// ── Map entropy to human-readable crack time ─────────────────────
// Average time = half the search space / guess rate.
// Assumes 1e10 guesses/second: a GPU rig attacking a fast, unsalted
// hash offline. Sites using bcrypt/Argon2 are many orders slower.
const GUESSES_PER_SECOND = 1e10;
function estimateCrackTime(entropy) {
  if (!entropy) return "—";
  const log10Seconds = (entropy - 1) * Math.LOG10E * Math.LN2 - Math.log10(GUESSES_PER_SECOND);
  if (log10Seconds < 0) return "Instantly";
  const seconds = Math.pow(10, log10Seconds);
  const YEAR = 31557600;
  const unit = (n, word) => n + " " + word + (n === 1 ? "" : "s");
  if (seconds < 60)        return unit(Math.max(1, Math.round(seconds)), "second");
  if (seconds < 3600)      return unit(Math.round(seconds / 60), "minute");
  if (seconds < 86400)     return unit(Math.round(seconds / 3600), "hour");
  if (seconds < YEAR)      return unit(Math.round(seconds / 86400), "day");
  const years = seconds / YEAR;
  if (years < 1e3)  return unit(Math.round(years), "year");
  if (years < 1e6)  return Math.round(years / 1e3) + " thousand years";
  if (years < 1e9)  return Math.round(years / 1e6) + " million years";
  if (years < 1.38e10) return Math.round(years / 1e9) + " billion years";
  return "Longer than the age of the universe";
}

function formatBits(entropy) {
  return (Math.round(entropy * 10) / 10).toFixed(1).replace(/\.0$/, "") + " bits";
}

// ── Render strength meta line (label, bits, crack time, bar) ─────
function renderStrength(password, typeKey, lengthKey, modeKey) {
  const strength = estimateStrength(password, typeKey, lengthKey, modeKey);
  const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
  setText("complexity_text", strength.label);
  setText("entropy_text",    formatBits(strength.entropy));
  setText("crack_time_text", estimateCrackTime(strength.entropy));
  const barInner = document.getElementById("strength_bar_inner");
  const dotEl    = document.getElementById("label_dot");
  const color    = strengthColor(strength.label);
  if (barInner) {
    barInner.style.width      = Math.max(4, Math.min(100, strength.score)) + "%";
    barInner.style.background = color;
  }
  if (dotEl) dotEl.style.background = color;
}

// ── Show "Tap to copy" hint after 5 seconds ──────────────────────
// Only shows once per session. Disappears after user copies.
let tapHintShown = false;
let tapHintTimer = null;

function showTapHint() {
  if (tapHintShown) return;
  tapHintShown = true;
  const pwdText = document.getElementById('password_text');
  if (!pwdText) return;
  setTimeout(() => {
    if (!currentPassword) return; // nothing generated yet
    pwdText.textContent = 'Tap to copy';
    pwdText.style.color = 'rgba(255,255,255,0.4)';
    setTimeout(() => {
      pwdText.textContent = currentPassword; // restore the password
      pwdText.style.color = '';
    }, 2000);
  }, 2000);
}

function hideTapHint() {
  tapHintShown = true; // already copied once; stop showing the hint
}

// ── Generate and display a single password ───────────────────────
// ── Join parts with separator ─────────────────────────────────────
// Crypto mnemonic always joins with a single space — this matches
// wallet-software convention (Ledger, Trezor, MetaMask, etc) and
// must not be overridden by the user's chosen separator.
function joinParts(parts, separator, typeKey, modeKey) {
  if (typeKey === "words" && modeKey === "crypto") {
    return parts.join(" ");
  }
  if (typeKey === "numeric") {
    // PIN: insert separator every 3 digits if dash, else plain.
    // A 4-digit PIN is never split, whatever separator is selected.
    if (!separator || parts.length === 4) return parts.join("");
    return parts.join("").match(/.{1,3}/g).join(separator);
  }
  if (typeKey === "mixed") return parts.join(""); // never uses a separator
  const sep = (separator === undefined || separator === null) ? "-" : separator;
  return parts.join(sep);
}

// ── Render current parts with (possibly new) separator ────────────
function rerenderWithSeparator() {
  if (!currentParts) return;
  const separator = getSelectedSymbol();
  const password  = joinParts(currentParts, separator, currentTypeKey, currentModeKey);
  currentPassword = password;

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText("password_text", password);
  renderStrength(password, currentTypeKey, currentLengthKey, currentModeKey);
}

async function displayResult() {
  const lengthKey  = getSelected("selectlength", "length3");
  const typeKey    = getTypeKey();
  const separator  = getSelectedSymbol();

  const modeKey    = getModeKey(typeKey);

  let parts = [];
  try {
    if (typeKey === "numeric") {
      // PIN: generate as single string, split into chars as parts
      const pin = generatePin(lengthKey);
      parts = pin.split("");
    } else if (typeKey === "words") {
      const mode = modeKey;
      if (mode === "story") parts = generateStoryPassword(lengthKey);
      else if (mode === "crypto") parts = await generateCryptoMnemonic(lengthKey);
      else parts = generateWordPassword(typeof COMMON_WORDS !== "undefined" ? COMMON_WORDS : [], lengthKey);
    } else if (typeKey === "mixed") {
      parts = generateRandomPassword(lengthKey);
    } else {
      parts = generateGroupedPassword(lengthKey);
    }
  } catch (err) {
    console.error(err);
    parts = ["generation_error"];
  }

  currentParts   = parts;
  currentTypeKey = typeKey;
  currentModeKey = modeKey;
  currentLengthKey = lengthKey;
  const password = joinParts(parts, separator, typeKey, modeKey);
  currentPassword = password;

  // Crypto (BIP-39) mnemonics are NEVER added to History — a wallet
  // recovery phrase is a key to real funds and has no reason to sit in
  // a list on screen. (v1.14: the manual "+ Add to List" was removed.)
  const isCrypto = (typeKey === "words" && modeKey === "crypto");
  if (!isCrypto && historyAutosaveEnabled()) addToHistory(password);

  showTapHint();
  const pwdTextEl = document.getElementById("password_text");
  if (pwdTextEl) { pwdTextEl.textContent = password; pwdTextEl.style.color = ""; }
  if (pwdTextEl) pwdTextEl.classList.toggle("is-random", typeKey === "mixed");
  renderStrength(password, typeKey, lengthKey, modeKey);
  const copyBtnEl = document.getElementById("copy_btn");
  if (copyBtnEl) copyBtnEl.textContent = "Copy";

  const copyBtn = document.getElementById("copy_btn");
  if (copyBtn) copyBtn.disabled = !password || password === "generation_error";

  const pwdBox = document.getElementById("password_box");
  if (pwdBox) pwdBox.style.cursor = (!password || password === "generation_error") ? "default" : "pointer";
}

// ── Generate 10 passwords and add all to history ─────────────────
// NOTE: Crypto (BIP-39) mode is intentionally excluded from batch
// generation. Dumping 10 real wallet mnemonics into plaintext
// history at once is a meaningfully different risk than 10 throwaway
// passwords — each one is a live key to real funds. If batch is
// triggered while in Crypto mode, it no-ops rather than silently
// generating sensitive material into history.
async function displayBatch() {
  const lengthKey = getSelected("selectlength", "length3");
  const typeKey   = getTypeKey();
  const separator = getSelectedSymbol();
  const modeKey   = getModeKey(typeKey);

  if (typeKey === "words" && modeKey === "crypto") {
    return; // batch generation disabled for crypto mnemonics — see note above
  }

  for (let i = 0; i < 10; i++) {
    let p;
    try {
      let parts;
      if (typeKey === "numeric") {
        p = joinParts(generatePin(lengthKey).split(""), separator, typeKey, modeKey);
      } else if (typeKey === "words") {
        parts = (modeKey === "story")
          ? generateStoryPassword(lengthKey)
          : generateWordPassword(typeof COMMON_WORDS !== "undefined" ? COMMON_WORDS : [], lengthKey);
        p = joinParts(parts, separator, typeKey, modeKey);
      } else if (typeKey === "mixed") {
        p = generateRandomPassword(lengthKey).join("");
      } else {
        parts = generateGroupedPassword(lengthKey);
        p = joinParts(parts, separator, typeKey, modeKey);
      }
    } catch (e) { p = "generation_error"; }
    if (p && p !== "generation_error") addToHistory(p);
  }
}

// ── Copy password from batch result row ──────────────────────────
function copyBatchItem(el, pwd) {
  const span     = el.querySelector('.batch-pwd');
  const original = span.textContent;
  el.style.background   = 'rgba(34,197,94,0.15)';
  el.style.borderColor  = '#22c55e';
  span.textContent      = 'Copied';
  span.style.color      = '#4ade80';
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(pwd).catch(() => {});
  }
  setTimeout(() => {
    el.style.background  = 'rgba(255,255,255,0.06)';
    el.style.borderColor = 'rgba(255,255,255,0.1)';
    span.textContent     = original;
    span.style.color     = 'rgba(255,255,255,0.92)';
  }, 2000);
}

// ── Copy current password (password box, Copy button, or "C") ────
function copyPassword() {
  const pwd = currentPassword;
  if (!pwd || pwd === "generation_error") return;
  flashCopyBox(pwd);
  hideTapHint();
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(pwd).catch(() => fallbackCopy(pwd));
  } else {
    fallbackCopy(pwd);
  }
}

// Screen-reader announcement (aria-live region)
function announce(msg) {
  const el = document.getElementById("copy_status");
  if (!el) return;
  el.textContent = "";
  setTimeout(() => { el.textContent = msg; }, 30);
}

// ── Clipboard fallback for non-HTTPS contexts ────────────────────
function fallbackCopy(pwd) {
  const textarea = document.createElement("textarea");
  textarea.value = pwd;
  textarea.style.cssText = "position:fixed;left:-9999px;top:-9999px";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try { document.execCommand("copy"); } catch (e) {}
  document.body.removeChild(textarea);
}

// ── Flash "Copied" on password box for 2 seconds ────────────────
let copyFlashTimer = null;
function flashCopyBox(pwd) {
  const pwdText = document.getElementById("password_text");
  const btn     = document.getElementById("copy_btn");
  if (!pwdText) return;
  pwdText.textContent = "Copied!";
  pwdText.style.color = "#4ade80";
  if (btn) { btn.textContent = "Copied ✓"; btn.classList.add("is-copied"); }
  announce("Password copied to clipboard");
  clearTimeout(copyFlashTimer);
  copyFlashTimer = setTimeout(() => {
    // Only restore if a new password hasn't replaced it meanwhile
    if (currentPassword === pwd) pwdText.textContent = pwd;
    pwdText.style.color = "";
    if (btn) { btn.textContent = "Copy"; btn.classList.remove("is-copied"); }
  }, 1600);
}

// ── Dynamic length labels based on format ────────────────────────
function updateLengthLabels() {
  const typeKey = getTypeKey();
  const modeKey = getModeKey(typeKey);
  const labels = {
    mixed:   ["Short", "Medium", "Long", "Ultra"],
    group:   ["Short", "Medium", "Long", "Ultra"],
    words:   ["Short", "Medium", "Long", "Ultra"],
    numeric: ["6 digits", "12 digits", "18 digits", "24 digits"],
    crypto:  ["Short — 12 words", "Medium — 18 words", "Long — 24 words", "Ultra"],
  };
  const set = (modeKey === "crypto") ? labels.crypto : (labels[typeKey] || labels.group);
  ["len-label1","len-label2","len-label3","len-label4"].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.textContent = set[i];
  });

  // 4 digits is offered for PIN only; leaving PIN falls back to Short.
  const pinRow = document.getElementById("len-label0-row");
  if (pinRow) {
    pinRow.style.display = (typeKey === "numeric") ? "" : "none";
    if (typeKey !== "numeric" && getSelected("selectlength", "length3") === "length0") {
      const shortInput = document.querySelector('input[name="selectlength"][value="length1"]');
      if (shortInput) shortInput.checked = true;
    }
  }

  // Crypto mode: BIP-39 has no 25-word form, so hide Ultra and force
  // selection off it if it was previously checked in another mode.
  const ultraRow = document.getElementById("len-label4-row");
  if (ultraRow) {
    ultraRow.style.display = (modeKey === "crypto") ? "none" : "";
  }
  if (modeKey === "crypto") {
    const current = getSelected("selectlength", "length3");
    if (current === "length4") {
      const longInput = document.querySelector('input[name="selectlength"][value="length3"]');
      if (longInput) longInput.checked = true;
    }
  }
}

// ── Dynamic separator options based on password type ─────────────
// Grouped: all options available
// Passphrase: only - and Space
// Numeric PIN: only - and None
function updateSeparatorOptions() {
  const typeKey = getTypeKey();

  // All separator labels
  const allLabels = document.querySelectorAll('input[name="symbol"]');
  const extendedRow = document.querySelector('.extended-row');
  const customRow = document.querySelector('.symbol-row:last-of-type');

  if (typeKey === "words") {
    // Passphrase: -, Space, None
    allLabels.forEach(input => {
      const label = input.closest('label');
      if (!label) return;
      const val = input.value;
      label.style.display = (val === '-' || val === ' ' || val === '') ? '' : 'none';
    });
    if (extendedRow) extendedRow.style.display = 'none';
    if (customRow) customRow.style.display = 'none';
    // Only reset if current selection is not valid for this mode
    const current = getSelected("symbol", "");
    if (current !== '-' && current !== ' ' && current !== '') {
      const dashInput = document.querySelector('input[name="symbol"][value="-"]');
      if (dashInput) dashInput.checked = true;
    }

  } else if (typeKey === "numeric") {
    // PIN: None and - only; None first
    allLabels.forEach(input => {
      const label = input.closest('label');
      if (!label) return;
      label.style.display = (input.value === '' || input.value === '-') ? '' : 'none';
    });
    if (extendedRow) extendedRow.style.display = 'none';
    if (customRow) customRow.style.display = 'none';
    // Move None label before dash label in DOM
    const symbolRow = document.querySelector('.symbol-row');
    const noneLabel = document.querySelector('input[name="symbol"][value=""]')?.closest('label');
    const dashLabel = document.querySelector('input[name="symbol"][value="-"]')?.closest('label');
    if (symbolRow && noneLabel && dashLabel && dashLabel.previousElementSibling !== noneLabel) {
      symbolRow.insertBefore(noneLabel, dashLabel);
    }
    // Default to None when switching to PIN, allow - if user picks it
    const currentPin = getSelected("symbol", "");
    if (currentPin !== '' && currentPin !== '-') {
      const noneInput = document.querySelector('input[name="symbol"][value=""]');
      if (noneInput) noneInput.checked = true;
    }

  } else {
    // Grouped: show all except Space
    allLabels.forEach(input => {
      const label = input.closest('label');
      if (!label) return;
      label.style.display = (input.value === ' ') ? 'none' : '';
    });
    if (extendedRow) extendedRow.style.display = '';
    if (customRow) customRow.style.display = '';
    // Move None label back to end of symbol row
    const symbolRow = document.querySelector('.symbol-row');
    const noneLabel = document.querySelector('input[name="symbol"][value=""]')?.closest('label');
    if (symbolRow && noneLabel) symbolRow.appendChild(noneLabel);
    // If Space was selected, reset to dash
    const current = getSelected("symbol", "");
    if (current === ' ') {
      const dashInput = document.querySelector('input[name="symbol"][value="-"]');
      if (dashInput) dashInput.checked = true;
    }
  }
}

// ── Toggle Crypto-mode-specific UI (warning banner, separator panel) ──
// Crypto mnemonics always use a single space separator (wallet
// convention) so the Separator panel is hidden entirely — it has
// no effect in this mode and showing it would be misleading.
// The Random format has no separator either, so it is hidden there too.
function updateCryptoModeUI() {
  const typeKey = getTypeKey();
  const modeKey = getModeKey(typeKey);
  const isCrypto = modeKey === "crypto";

  const banner = document.getElementById("crypto_warning_banner");
  if (banner) banner.style.display = isCrypto ? "block" : "none";

  const separatorPanel = document.getElementById("separator_panel");
  if (separatorPanel) separatorPanel.style.display = (isCrypto || typeKey === "mixed") ? "none" : "";

  // History toggle has no meaning in Crypto mode (never saved): hide it
  // and say so plainly instead, so nobody thinks the phrase was kept.
  const histToggle = document.getElementById("history_autosave");
  if (histToggle) histToggle.closest("label").style.display = isCrypto ? "none" : "";
  const histCryptoNote = document.getElementById("history_crypto_note");
  if (histCryptoNote) histCryptoNote.style.display = isCrypto ? "" : "none";

  // Batch is off for recovery phrases: grey it out and explain why.
  const batchBtn = document.getElementById("generate_batch_btn");
  if (batchBtn) {
    batchBtn.disabled = isCrypto;
    batchBtn.title = isCrypto ? "Batch is turned off for wallet recovery phrases — generate one at a time." : "Shortcut: B";
  }
  const batchNote = document.getElementById("batch_off_note");
  if (batchNote) batchNote.style.display = isCrypto ? "" : "none";

  // One-line explanation of the selected passphrase mode
  const hint = document.getElementById("passphrase_mode_hint");
  if (hint) {
    const hints = {
      random: "Random unrelated common English words. No word repeats.",
      story:  "Words that read like a short sentence: adjective · noun · verb · adjective · noun (example: tiny elephant forgot purple umbrella).",
    };
    hint.textContent = (typeKey === "words" && hints[modeKey]) ? hints[modeKey] : "";
    hint.style.display = hint.textContent ? "" : "none";
  }
}

// ── Init: bind all button events on page load ────────────────────
document.addEventListener("DOMContentLoaded", () => {
  const genBtn   = document.getElementById("generate_btn");
  const batchBtn = document.getElementById("generate_batch_btn");
  const pwdBox   = document.getElementById("password_box");
  if (genBtn)   genBtn.addEventListener("click", displayResult);
  if (batchBtn) batchBtn.addEventListener("click", displayBatch);
  if (pwdBox)   pwdBox.addEventListener("click", copyPassword);
  if (pwdBox)   pwdBox.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); copyPassword(); }
  });
  const copyBtn = document.getElementById("copy_btn");
  if (copyBtn)  copyBtn.addEventListener("click", copyPassword);

  // Keyboard shortcuts: G = generate, C = copy, B = batch.
  // Ignored while typing in a field or when a modifier key is held
  // (so Cmd/Ctrl+C keeps working normally).
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" && t.type === "text" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (k === "g") { e.preventDefault(); displayResult(); }
    else if (k === "c") { e.preventDefault(); copyPassword(); }
    else if (k === "b") { e.preventDefault(); displayBatch(); }
  });

  // Update separator options when type changes
  document.querySelectorAll('input[name="selecttype"]').forEach(input => {
    input.addEventListener('change', () => {
      const modeRow = document.getElementById('passphrase_mode_row');
      if (modeRow) modeRow.style.display = input.value === 'words' ? 'block' : 'none';
      // Set separator defaults on format switch
      if (input.value === 'numeric') {
        const noneInput = document.querySelector('input[name="symbol"][value=""]');
        if (noneInput) noneInput.checked = true;
      } else if (input.value === 'words') {
        const dashInput = document.querySelector('input[name="symbol"][value="-"]');
        if (dashInput) dashInput.checked = true;
      } else {
        const dashInput = document.querySelector('input[name="symbol"][value="-"]');
        if (dashInput) dashInput.checked = true;
      }
      updateLengthLabels();
      updateSeparatorOptions();
      updateCryptoModeUI();
      displayResult();
    });
  });

  // Update UI when passphrase sub-mode changes (Random / Story)
  document.querySelectorAll('input[name="passphrasemode"]').forEach(input => {
    input.addEventListener('change', () => {
      updateLengthLabels();
      updateSeparatorOptions();
      updateCryptoModeUI();
      displayResult();
    });
  });

  const modeRowInit = document.getElementById('passphrase_mode_row');
  if (modeRowInit) modeRowInit.style.display = getSelected("selecttype", "mixed") === "words" ? "block" : "none";
  updateLengthLabels();
  updateSeparatorOptions();
  updateCryptoModeUI();
  displayResult(); // auto-generate on load
});

// ── History ─────────────────────────────────────
// Session-only: stored in JS memory only.
// Automatically cleared on F5 refresh, tab close, or browser close.
// Never written to localStorage, sessionStorage, or any server.
// Max entries: HISTORY_MAX (currently 30).
// Order: newest at top, oldest at bottom. Numbering: oldest = 1.

let passwordHistory = [];
const HISTORY_MAX   = 30;

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Escaped HTML in which a line may only break after a separator, so words
// stay whole. The <wbr> tags are display-only and are never copied.
function breakAtSeparators(pwd) {
  return pwd.match(/[A-Za-z0-9]+[^A-Za-z0-9]*|[^A-Za-z0-9]+/g).map(escapeHtml).join("<wbr>");
}

function historyAutosaveEnabled() {
  const el = document.getElementById("history_autosave");
  return !el || el.checked;
}

// Rebuild the history list UI
function updateHistoryUI() {
  const list  = document.getElementById('history_list');
  const count = document.getElementById('history_count');
  if (!list || !count) return;

  count.textContent = passwordHistory.length;
  const copyAll = document.getElementById('copy_all_btn');
  if (copyAll) copyAll.disabled = passwordHistory.length === 0;

  if (passwordHistory.length === 0) {
    list.innerHTML = '<div class="hist-empty">No recent passwords</div>';
    return;
  }

  const total = passwordHistory.length;
  list.innerHTML = passwordHistory.map((p, i) => {
    const num = total - i;
    const safe = breakAtSeparators(p);
    return `<div class="hist-item" role="button" tabindex="0" data-idx="${i}" aria-label="Copy password ${num}">
      <span class="hist-index" style="font-size:12px;color:rgba(255,255,255,0.4);min-width:20px;flex-shrink:0;">${num}</span>
      <span class="hist-pwd" style="font-family:'Courier New',monospace;font-size:clamp(11px,2.8vw,15px);font-weight:600;color:rgba(255,255,255,0.92);flex:1;min-width:0;overflow-wrap:anywhere;">${safe}</span>
      <button type="button" class="hist-del" data-idx="${i}" aria-label="Remove password ${num} from history" title="Remove"><span aria-hidden="true">🗑</span></button>
    </div>`;
  }).join('');

  list.querySelectorAll('.hist-item').forEach(el => {
    el.addEventListener('click', () => copyHistoryItem(el));
    el.addEventListener('keydown', (e) => {
      if (e.target !== el) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copyHistoryItem(el); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteHistoryItem(el); }
    });
  });
  list.querySelectorAll('.hist-del').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); deleteHistoryItem(btn); });
  });
}

// Delete a single history entry by its index
function deleteHistoryItem(el) {
  const idx = Number(el.dataset.idx);
  if (!Number.isInteger(idx)) return;
  passwordHistory.splice(idx, 1);
  updateHistoryUI();
  announce("Removed from History");
  // Keep keyboard focus in the list
  const items = document.querySelectorAll('#history_list .hist-item');
  if (items.length) items[Math.min(idx, items.length - 1)].focus();
}

// Copy every history entry (oldest first), numbered as on screen, with a
// blank line between entries so wrapped passphrases are easy to tell apart
function copyAllHistory() {
  if (!passwordHistory.length) return;
  const text = passwordHistory.slice().reverse().map((p, i) => `${i + 1}. ${p}`).join("\n\n");
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch(() => fallbackCopyRaw(text));
  } else {
    fallbackCopyRaw(text);
  }
  const btn = document.getElementById('copy_all_btn');
  if (btn) {
    btn.textContent = `Copied ${passwordHistory.length} ✓`;
    setTimeout(() => { btn.textContent = "Copy All"; }, 1600);
  }
  announce(`Copied ${passwordHistory.length} passwords`);
}

// Copy a history item on click, flash green for 2 seconds
function copyHistoryItem(el) {
  const pwd = passwordHistory[Number(el.dataset.idx)];
  if (!pwd) return;
  announce("Password copied to clipboard");

  const pwdSpan  = el.querySelector('.hist-pwd');

  // Show feedback immediately — don't wait for clipboard API promise
  el.style.background  = 'rgba(34,197,94,0.15)';
  el.style.borderColor = '#22c55e';
  pwdSpan.textContent  = 'Copied';
  pwdSpan.style.color  = '#4ade80';
  setTimeout(() => {
    el.style.background  = 'rgba(255,255,255,0.06)';
    el.style.borderColor = 'rgba(255,255,255,0.11)';
    pwdSpan.innerHTML    = breakAtSeparators(pwd);
    pwdSpan.style.color  = 'rgba(255,255,255,0.92)';
  }, 2000);

  // Attempt clipboard write (with fallback for non-HTTPS)
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(pwd).catch(() => fallbackCopyRaw(pwd));
  } else {
    fallbackCopyRaw(pwd);
  }
}

// Raw clipboard fallback (no UI side effects)
function fallbackCopyRaw(pwd) {
  const ta = document.createElement('textarea');
  ta.value = pwd;
  ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}

// Add a password to history (dedup + trim to HISTORY_MAX)
function addToHistory(p) {
  if (!p || p === 'generation_error') return;
  passwordHistory = passwordHistory.filter(x => x !== p); // remove duplicate
  passwordHistory.unshift(p);                              // add to front
  if (passwordHistory.length > HISTORY_MAX) {
    passwordHistory = passwordHistory.slice(0, HISTORY_MAX);
  }
  updateHistoryUI();
}

// Clear all history entries
function clearHistory() {
  passwordHistory = [];
  updateHistoryUI();
  announce("History cleared");
}

// ── History button bindings + Custom separator auto-focus ────────
document.addEventListener('DOMContentLoaded', () => {
  const clearBtn    = document.getElementById('clear_history_btn');
  if (clearBtn)    clearBtn.addEventListener('click', clearHistory);
  const copyAllBtn  = document.getElementById('copy_all_btn');
  if (copyAllBtn)  copyAllBtn.addEventListener('click', copyAllHistory);

  // Separator change: re-render same password with new separator (no new generation)
  document.querySelectorAll('input[name="symbol"]').forEach(input => {
    input.addEventListener('change', () => {
      updateSeparatorOptions();
      rerenderWithSeparator();
    });
  });
  const customInput2 = document.getElementById('symbol_custom');
  if (customInput2) {
    customInput2.addEventListener('input', () => rerenderWithSeparator());
  }

  // Clicking the Custom radio focuses the text input automatically
  const customRadio = document.querySelector('input[name="symbol"][value="custom"]');
  const customInput = document.getElementById('symbol_custom');
  if (customRadio && customInput) {
    customRadio.addEventListener('change', () => { if (customRadio.checked) customInput.focus(); });
    customInput.addEventListener('focus',  () => { customRadio.checked = true; });
  }

  updateHistoryUI();
});
