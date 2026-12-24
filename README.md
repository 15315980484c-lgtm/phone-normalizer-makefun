# Fastest Phone Normalizer

[![make.fun bounty](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/15315980484c-lgtm/phone-normalizer-makefun/rank.svg)
![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/15315980484c-lgtm/phone-normalizer-makefun/reward.svg)
[![GitHub](https://img.shields.io/badge/github-15315980484c--lgtm%2Fphone--normalizer--makefun-blue)](https://github.com/15315980484c-lgtm/phone-normalizer-makefun)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Node.js 22](https://img.shields.io/badge/node-22-brightgreen.svg)](https://nodejs.org/)

A make.fun entry for the
[Fastest Phone Normalizer](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
bounty: normalize messy international phone numbers to E.164, or `INVALID`,
as fast as possible. Among entries that pass every hidden test, the fastest
wins.

## What it does

Reads one phone number per line and writes one line per input line: the
number in E.164 form (`+` followed by digits only) or `INVALID`. The reading
follows the bounty's exact seven-step rule:

1. An extension tail (`x`, `ext`, `ext.`, `extension`, `#`, then 1-6 digits)
   is recognised and dropped; any other letter/`#` tail is `INVALID`.
2. Spaces, tabs, hyphens, dots, slashes and round brackets are noise; one
   `+` may stand before any digit; anything else is `INVALID`.
3. Prefixes in order: `+`, then `00`, then `011`, then a bare trunk `0`
   (`INVALID`), then ten digits starting 2-9 read as a North American
   national number, otherwise the digits are a calling code plus national
   part.
4. The calling code must be one of the bounty's 46 table codes.
5. One trunk `0` after the calling code is dropped where the table gives one.
6. The national number must have an allowed length for its code, must not
   begin with `0` (except Italy `+39`, which keeps it), and under `+1` must
   begin with 2-9.
7. The answer is `+`, the calling code and the national number.

## How it is fast

`main.ts` makes a single pass over the input bytes: no per-line strings, no
regular expressions, no splitting. Digits of the current line collect into a
reused 64-byte array, the 46 calling codes live in precomputed lookup tables
indexed by code value (allowed lengths packed as a bitmask, trunk flag as one
bit), answers are written into one preallocated output buffer, and a line
settled as `INVALID` is skipped immediately. LF and CRLF line ends, empty
lines and blank lines are all handled in the same pass.

## Run

Node.js 22 or later, nothing to install:

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

It reads the single `<id>.in` file in the input directory (default `/input`)
and writes `<id>.out` to the output directory (default `/output`, created if
needed). `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` override the defaults,
as the local grader hands them over.

## Test

```sh
node --test main.test.ts
```

The tests run the real entrypoint against every example in the bounty rules,
edge cases for each of the seven steps, every table row at every allowed
national length (and one digit outside on both sides), CRLF/mixed line ends,
and empty input.

## License

MIT, see [LICENSE](LICENSE).

---

Built for [make.fun](https://make.fun/?ref=77waes8n) (ref=77waes8n).
