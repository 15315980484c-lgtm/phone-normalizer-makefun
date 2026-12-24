// Fastest Phone Normalizer: one pass over the input bytes, no per-line strings.
// Implements the seven steps and the 46-code table from the bounty rules exactly.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";

// [calling code, trunk-is-0 ? 1 : 0, bitmask of allowed national lengths (bit n = length n)]
const TABLE = [
  [1, 0, 1024], [20, 1, 1792], [27, 1, 512], [30, 0, 1024], [31, 1, 512],
  [32, 1, 768], [33, 1, 512], [34, 0, 512], [39, 0, 4032], [40, 1, 512],
  [41, 1, 512], [44, 1, 1536], [45, 0, 256], [46, 1, 896], [47, 0, 256],
  [48, 0, 512], [49, 1, 4032], [51, 1, 768], [52, 0, 1024], [55, 1, 3072],
  [56, 0, 512], [60, 1, 1792], [61, 1, 512], [64, 1, 1792], [65, 0, 256],
  [66, 1, 768], [81, 1, 1536], [82, 1, 1792], [84, 1, 1536], [86, 1, 3072],
  [90, 1, 1024], [91, 1, 1024], [92, 1, 1536], [94, 1, 512], [212, 1, 512],
  [234, 1, 1280], [254, 1, 512], [351, 0, 512], [353, 1, 896], [380, 1, 512],
  [420, 0, 512], [852, 0, 256], [886, 1, 768], [966, 1, 512], [971, 1, 768],
  [972, 1, 768],
];
// Packed info per code value: length mask in low bits, trunk flag at bit 12.
const INFO2 = new Int32Array(100);
const INFO3 = new Int32Array(1000);
let INFO1 = 0;
for (const [code, trunk, mask] of TABLE) {
  const info = mask | (trunk << 12);
  if (code < 10) INFO1 = info;
  else if (code < 100) INFO2[code] = info;
  else INFO3[code] = info;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const names = readdirSync(inDir);
let name = names[0];
for (const n of names) if (n.endsWith(".in")) { name = n; break; }
const input = readFileSync(inDir + "/" + name);
const len = input.length;
// Worst case expansion is an empty line (1 byte) -> "INVALID\n" (8 bytes).
const out = Buffer.allocUnsafe(len * 8 + 16);
let op = 0;
const digits = new Uint8Array(64); // digit values of the current number part

// Case-insensitive letter test against a lowercase ASCII letter code.
function isLetter(c, lower) { return c === lower || c === lower - 32; }

// Validate an extension tail starting at i (first letter or #), ending at end.
// Returns true when the tail is exactly: marker, blanks, 1-6 digits, blanks.
function validTail(i, end) {
  const c = input[i];
  if (c === 35) i++; // '#'
  else if (isLetter(c, 120)) i++; // x
  else if (isLetter(c, 101)) { // e...
    // "extension" (9 letters) or "ext" with an optional dot.
    if (i + 9 <= end &&
        isLetter(input[i + 1], 120) && isLetter(input[i + 2], 116) &&
        isLetter(input[i + 3], 101) && isLetter(input[i + 4], 110) &&
        isLetter(input[i + 5], 115) && isLetter(input[i + 6], 105) &&
        isLetter(input[i + 7], 111) && isLetter(input[i + 8], 110)) {
      i += 9;
    } else if (i + 3 <= end && isLetter(input[i + 1], 120) && isLetter(input[i + 2], 116)) {
      i += 3;
      if (i < end && input[i] === 46) i++; // the dot of "ext."
    } else return false;
  } else return false;
  while (i < end && (input[i] === 32 || input[i] === 9)) i++;
  let count = 0;
  while (i < end && input[i] >= 48 && input[i] <= 57) { i++; count++; }
  if (count < 1 || count > 6) return false;
  while (i < end && (input[i] === 32 || input[i] === 9)) i++;
  return i === end;
}

function invalid() {
  out[op++] = 73; out[op++] = 78; out[op++] = 86; out[op++] = 65;
  out[op++] = 76; out[op++] = 73; out[op++] = 68; out[op++] = 10;
}

// Write "+" then digits[from..to) then digits[from2..to2) then LF.
// Pass from2 === to2 for a single run.
function answer(from, to, from2, to2) {
  out[op++] = 43; // '+'
  for (let i = from; i < to; i++) out[op++] = digits[i] + 48;
  for (let i = from2; i < to2; i++) out[op++] = digits[i] + 48;
  out[op++] = 10;
}

let pos = 0;
while (pos < len) {
  // One line: [pos, end), LF-terminated or the final unterminated line.
  let end = pos;
  while (end < len && input[end] !== 10) end++;
  let lineEnd = end;
  if (end < len && lineEnd > pos && input[lineEnd - 1] === 13) lineEnd--; // CR of CRLF

  // Steps 1-2: scan the number part, collecting digits; an extension tail
  // (first letter or #) is validated and dropped. Any other character, a
  // second '+', or a '+' after a digit settles the line as INVALID.
  let n = 0;        // digits collected
  let plus = false;
  let bad = false;
  let i = pos;
  for (; i < lineEnd; i++) {
    const c = input[i];
    if (c >= 48 && c <= 57) digits[n++] = c - 48;
    else if (c === 43) { // '+'
      if (plus || n > 0) { bad = true; break; }
      plus = true;
    } else if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 || c === 40 || c === 41) {
      // noise: space, tab, hyphen, dot, slash, brackets
    } else if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
      if (!validTail(i, lineEnd)) bad = true;
      break; // the rest of the line is the (dropped) extension
    } else { bad = true; break; }
  }

  if (bad || n === 0) { invalid(); pos = end + 1; continue; }

  // Step 3: the international prefix, first fitting case.
  let s = 0; // index of the calling code within digits
  if (!plus) {
    if (digits[0] === 0) {
      if (n >= 2 && digits[1] === 0) s = 2;                       // 00
      else if (n >= 3 && digits[1] === 1 && digits[2] === 1) s = 3; // 011
      else { invalid(); pos = end + 1; continue; }                // trunk 0, no country
    } else if (n === 10 && digits[0] >= 2) {
      // Ten digits, first 2-9: a North American national number.
      out[op++] = 43; out[op++] = 49; // "+1"
      for (let k = 0; k < 10; k++) out[op++] = digits[k] + 48;
      out[op++] = 10;
      pos = end + 1; continue;
    }
    // Anything else: calling code + national part, as if a '+' stood in front.
  }

  // Step 4: the calling code (no code begins with another, so one lookup order).
  const rest = n - s;
  let codeLen = 0;
  let info = 0;
  let code = 0;
  if (rest >= 1 && digits[s] === 1) { codeLen = 1; info = INFO1; code = 1; }
  else if (rest >= 2 && (info = INFO2[digits[s] * 10 + digits[s + 1]]) !== 0) {
    codeLen = 2; code = digits[s] * 10 + digits[s + 1];
  } else if (rest >= 3 && (info = INFO3[digits[s] * 100 + digits[s + 1] * 10 + digits[s + 2]]) !== 0) {
    codeLen = 3; code = digits[s] * 100 + digits[s + 1] * 10 + digits[s + 2];
  } else { invalid(); pos = end + 1; continue; }

  // Step 5: drop one trunk 0 where the table gives one.
  let ns = s + codeLen; // start of the national number
  if ((info & 4096) !== 0 && ns < n && digits[ns] === 0) ns++;

  // Step 6: length, leading digit (Italy +39 keeps a leading 0; +1 needs 2-9).
  const nl = n - ns;
  if (nl > 11 || ((info >> nl) & 1) === 0 ||
      (digits[ns] === 0 && code !== 39) ||
      (code === 1 && digits[ns] < 2)) {
    invalid(); pos = end + 1; continue;
  }

  // Step 7: '+' + calling code + national number.
  answer(s, s + codeLen, ns, n);
  pos = end + 1;
}

const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
try {
  writeFileSync(outDir + "/" + outName, out.subarray(0, op));
} catch {
  mkdirSync(outDir, { recursive: true }); // create /output when it does not exist yet
  writeFileSync(outDir + "/" + outName, out.subarray(0, op));
}
