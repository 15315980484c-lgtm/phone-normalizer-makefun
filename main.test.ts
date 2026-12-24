// Tests run the real entrypoint as the grader does: lines in <id>.in under
// MAKEFUN_INPUT_DIR, answers in <id>.out under MAKEFUN_OUTPUT_DIR.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// Feed raw input text, return the output lines. The output directory is left
// nonexistent on purpose: the program must create it.
function run(input) {
  const base = mkdtempSync(join(tmpdir(), "phone-normalizer-"));
  const inDir = join(base, "in");
  const outDir = join(base, "out", "nested");
  mkdirSync(inDir);
  writeFileSync(join(inDir, "case.in"), input);
  execFileSync(process.execPath, [join(here, "main.ts")], {
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
  });
  const text = readFileSync(join(outDir, "case.out"), "utf8");
  assert.ok(text === "" || text.endsWith("\n"), "output ends with LF");
  return text === "" ? [] : text.slice(0, -1).split("\n");
}

// [input line, expected answer] pairs, checked as one batch per test.
function check(cases) {
  const input = cases.map(([line]) => line).join("\n") + "\n";
  assert.deepEqual(run(input), cases.map(([, want]) => want));
}

test("the brief's examples and every example in the rules", () => {
  check([
    ["+1 (415) 555-2671", "+14155552671"],
    ["0044 20 7946 0958", "+442079460958"],
    ["+49 (0)30 1234567", "+49301234567"],
    ["011 61 2 9374 4000", "+61293744000"],
    ["555-0199", "INVALID"],
    ["(415) 555-2671ext12", "+14155552671"],
    ["+1 415-555-2671 X 12", "+14155552671"],
    ["+1 415 555 2671 x", "INVALID"],
    ["+1 415 555 2671 x1234567", "INVALID"],
    ["+1 415 555 2671 ext: 12", "INVALID"],
    ["tel +1 415 555 2671", "INVALID"],
    ["(+44) 20 7946 0958", "+442079460958"],
    ["+44 (20 7946) 0958)", "+442079460958"],
    ["+1 415 555 2671,", "INVALID"],
    ["++44 20 7946 0958", "INVALID"],
    ["44+20 7946 0958", "INVALID"],
    ["47 22 12 34 56", "+14722123456"],
    ["+47 22 12 34 56", "+4722123456"],
    ["33 1 42 68 53 00", "+33142685300"],
    ["020 7946 0958", "INVALID"],
    ["+0044 20 7946 0958", "INVALID"],
    ["000 44 20 7946 0958", "INVALID"],
    ["0011 44 20 7946 0958", "INVALID"],
    ["001 415 555 2671", "+14155552671"],
    ["+44 (0)20 7946 0958", "+442079460958"],
    ["+44 020 7946 0958", "+442079460958"],
    ["+44 0020 7946 0958", "INVALID"],
    ["+39 06 6982 1234", "+390669821234"],
    ["+34 012 345 678", "INVALID"],
    ["+34 (0)912 345 678", "INVALID"],
    ["+234 803 123 4567", "+2348031234567"],
    ["+234 1 234 5678", "+23412345678"],
    ["+234 80 3123 456", "INVALID"],
    ["+1 123 456 7890", "INVALID"],
    ["+7 495 123 45 67", "INVALID"],
  ]);
});

test("step 1: extension markers and malformed tails", () => {
  check([
    ["+44 20 7946 0958 ext 4", "+442079460958"],
    ["+44 20 7946 0958 Ext. 123456", "+442079460958"],
    ["+44 20 7946 0958 EXTENSION 77", "+442079460958"],
    ["+44 20 7946 0958 eXt12", "+442079460958"],
    ["+44 20 7946 0958 extension12", "+442079460958"],
    ["+61 2 9374 4000#9", "+61293744000"],
    ["+61 2 9374 4000 # 9 ", "+61293744000"],
    ["+1 415 555 2671 x123456", "+14155552671"],
    ["+1 415 555 2671 ext.", "INVALID"],
    ["+1 415 555 2671 ext..12", "INVALID"],
    ["+1 415 555 2671 x.12", "INVALID"],
    ["+1 415 555 2671 extension. 12", "INVALID"],
    ["+1 415 555 2671 x12 34", "INVALID"],
    ["+1 415 555 2671 x12 x34", "INVALID"],
    ["+1 415 555 2671 x-12", "INVALID"],
    ["+1 415 555 2671 extn 12", "INVALID"],
    ["+1 415 555 2671 extensio 12", "INVALID"],
    ["+1 415 555 2671 (home)", "INVALID"],
    ["+1 415 555 2671 #", "INVALID"],
    ["+1 415 555 2671 #1234567", "INVALID"],
    ["ext 12", "INVALID"],
    ["x12", "INVALID"],
  ]);
});

test("step 2: noise characters, plus placement, no digits", () => {
  check([
    ["+1.415.555.2671", "+14155552671"],
    ["+1/415/555/2671", "+14155552671"],
    ["\t+1 (415) 555 - 2671  ", "+14155552671"],
    ["+ 44 20 7946 0958", "+442079460958"],
    ["+(44) 20 7946 0958", "+442079460958"],
    ["+1 415*555*2671", "INVALID"],
    ["+1 415 555 2671;12", "INVALID"],
    ["+1 415_555_2671", "INVALID"],
    ["+44 20 +7946 0958", "INVALID"],
    ["+", "INVALID"],
    ["( ) -", "INVALID"],
    ["", "INVALID"],
    ["   ", "INVALID"],
    ["\t", "INVALID"],
  ]);
});

test("step 3: prefixes and the ten-digit North American reading", () => {
  check([
    ["00 33 1 42 68 53 00", "+33142685300"],
    ["011 33 1 42 68 53 00", "+33142685300"],
    ["01133142685300", "+33142685300"],
    ["415 555 2671", "+14155552671"],
    ["4155552671", "+14155552671"],
    ["(212) 555-0123", "+12125550123"],
    ["65 6123 4567", "+16561234567"],
    ["1 415 555 2671", "+14155552671"],
    ["44 20 7946 0958", "+442079460958"],
    ["030 1234567", "INVALID"],
    ["010 415 555 2671", "INVALID"],
    ["011 0044 20 7946 0958", "INVALID"],
    ["0113 496 0123", "INVALID"],
    ["155 555 2671", "INVALID"],
    ["0", "INVALID"],
    ["00", "INVALID"],
    ["011", "INVALID"],
    ["6123 4567", "INVALID"],
  ]);
});

test("steps 4-6: calling codes, trunk zero, lengths, leading digits", () => {
  check([
    ["+212 522 123456", "+212522123456"],
    ["+852 9123 4567", "+85291234567"],
    ["+886 (0)912 345 678", "+886912345678"],
    ["+420 777 123 456", "+420777123456"],
    ["+36 1 234 5678", "INVALID"],
    ["+358 9 1234567", "INVALID"],
    ["+21 345 6789", "INVALID"],
    ["+44", "INVALID"],
    ["+1", "INVALID"],
    ["+33 (0)1 42 68 53 00", "+33142685300"],
    ["0044 (0) 20 7946 0958", "+442079460958"],
    ["+44 (0)(0)20 7946 0958", "INVALID"],
    ["+39 347 123 4567", "+393471234567"],
    ["+39 06 12 34", "+39061234"],
    ["+39 06 123", "INVALID"],
    ["+45 1234 5678", "+4512345678"],
    ["+45 0123 4567", "INVALID"],
    ["+30 210 123 4567", "+302101234567"],
    ["+30 0210 123 4567", "INVALID"],
    ["+49 30 1234", "+49301234"],
    ["+49 30 123", "INVALID"],
    ["+49 1512 3456789", "+4915123456789"],
    ["+49 1512 34567890", "INVALID"],
    ["+46 70 123 45", "+467012345"],
    ["+46 70 123 456", "+4670123456"],
    ["+46 70 123 4567", "+46701234567"],
    ["+46 70 123 4", "INVALID"],
    ["+353 1 234 567", "+3531234567"],
    ["+353 1 234 5678", "+35312345678"],
    ["+353 87 123 4567", "+353871234567"],
    ["+1 023 456 7890", "INVALID"],
    ["+1 415 555 267", "INVALID"],
    ["+1 415 555 26712", "INVALID"],
  ]);
});

// Every row of the table: [code, allowed national lengths]. A national number
// of each allowed length is valid; one digit below the shortest and one above
// the longest is not.
const ROWS = [
  [1, [10]], [20, [8, 9, 10]], [27, [9]], [30, [10]], [31, [9]], [32, [8, 9]],
  [33, [9]], [34, [9]], [39, [6, 7, 8, 9, 10, 11]], [40, [9]], [41, [9]],
  [44, [9, 10]], [45, [8]], [46, [7, 8, 9]], [47, [8]], [48, [9]],
  [49, [6, 7, 8, 9, 10, 11]], [51, [8, 9]], [52, [10]], [55, [10, 11]],
  [56, [9]], [60, [8, 9, 10]], [61, [9]], [64, [8, 9, 10]], [65, [8]],
  [66, [8, 9]], [81, [9, 10]], [82, [8, 9, 10]], [84, [9, 10]], [86, [10, 11]],
  [90, [10]], [91, [10]], [92, [9, 10]], [94, [9]], [212, [9]],
  [234, [8, 10]], [254, [9]], [351, [9]], [353, [7, 8, 9]], [380, [9]],
  [420, [9]], [852, [8]], [886, [8, 9]], [966, [9]], [971, [8, 9]], [972, [8, 9]],
];

test("every table row at every allowed length, and just outside", () => {
  const cases = [];
  for (const [code, lengths] of ROWS) {
    for (const n of lengths) {
      const national = "2" + "3".repeat(n - 1);
      cases.push([`+${code} ${national}`, `+${code}${national}`]);
    }
    const short = "2" + "3".repeat(Math.min(...lengths) - 2);
    const long = "2" + "3".repeat(Math.max(...lengths));
    cases.push([`+${code} ${short}`, "INVALID"]);
    cases.push([`+${code} ${long}`, "INVALID"]);
  }
  check(cases);
});

test("CRLF, mixed line ends, empty lines keep their place", () => {
  const input = "+44 20 7946 0958\r\n\r\n415 555 2671\n020 7946 0958\r\n";
  assert.deepEqual(run(input), ["+442079460958", "INVALID", "+14155552671", "INVALID"]);
});

test("empty input produces empty output", () => {
  assert.deepEqual(run(""), []);
});
