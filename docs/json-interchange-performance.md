# JSON Parsing Performance Review

Date: 2026-12-02. Baseline: m8-lib `bb9be83`, m8-ts-poc `dddef87`, after the
Song construction optimization. This is downstream implementation evidence, not
new firmware/schema evidence. This JSON parsing slice is complete.

## Implementation and Contracts

JSON input previously ran through native JSON.parse and then the YAML parser,
which built another syntax tree and decoded another value to detect duplicate
keys. JSON now retains the native parsed value and scans the validated original
text solely for decoded property-name duplicates. A private object-scope stack
and per-object Sets avoid rebuilding a syntax tree or writing an alternative
JSON grammar. String tokens honor escaping; escaped key names use JSON.parse
for decoding. Object names are compared exactly, without Unicode normalization.
For example, `"a"` and `"\u0061"` conflict, while the same name in two different
objects is valid. Prototype-sensitive keys are handled as names, not properties
on a bookkeeping object. Numbers, strings, booleans, null and negative zero retain
native JSON semantics; overflow and rounded numeric values still face the normal
document and domain validation rules.

The shared visited-node check remains unchanged: 10,000 nodes for Scale, Theme
and Instrument, 2,000,000 for Song. Typed readers choose by their requested kind;
readM8 chooses from the parsed document's own kind property. Missing/invalid
kind does not enable the larger budget. Root and field validation paths, caller
contexts, schema checks, enum handling and preservation behavior are unchanged.
The YAML branch, alias expansion limits, cycle/key/tag checks and causes are
unchanged. No new dependency or public API is introduced.

Native JSON syntax failures retain their SyntaxError cause, including syntax
precedence when malformed text also contains duplicate keys. Duplicate keys
produce M8ReadError with INVALID_FILE and a SyntaxError cause naming the decoded
key and its zero-based UTF-16 position. This replaces the former YAMLParseError
cause for JSON duplicates; the dependency-specific cause class/code is not
preserved. Budget excess remains M8ReadError/INVALID_FILE with an explanatory
cause. Document/field failures remain M8ValidationError with structured paths.
Caller argument and option validation remains outside text parsing.

## Regression Coverage

Twenty new tests cover all four typed readers and generic readM8:

- Decoded duplicate names, identical values, escaped quotes/backslashes, Unicode
  escapes, surrogate pairs, empty names, __proto__, constructor and duplicate kind.
- Native syntax failures (including comments, trailing commas, BOM, malformed
  numbers/strings) and syntax-before-duplicate precedence.
- Exact and exceeded JSON node budgets, including the full Song limit and generic
  routing when kind is the last property. At-budget incomplete documents reach
  formatVersion validation; they are not successful domain imports.
- Independent key scopes, non-normalized Unicode names, root error paths, native
  numeric/string/boolean/null behavior and safe prototype-sensitive properties.
- Deep array nesting for the iterative key scan. This does not remove the existing
  shared document traversal's recursion behavior or establish a public depth limit.

All existing fixture, text rejection, YAML budget, owner/context, error and
round-trip checks are retained. No fixtures or schema definitions changed.

## Profiling Method and Results

The comparison uses the same local Apple M1 / macOS arm64 and Node 22.17.1 as the
preceding Song optimization. The same stage probe runs one cold iteration and
three warm iterations for 6.6.x DEFAULT, 6.6.x MIDI_REPL_A and 6.5.x DEFAULT.
Each iteration verifies binary equality after both JSON and YAML round-trips;
that is 24 measured text round-trips. Stage/whole-workflow medians are computed
independently. CPU sampling checks the eliminated parsing work separately.
The downstream `node scripts/profile-song.cjs [firmware/songs/file.m8s]` command
remains the reproducible public benchmark after `npm run build`.

Warm median timings in milliseconds, before/after this JSON-only change:

| Fixture | JSON import before | JSON import after | Workflow before | Workflow after |
| --- | ---: | ---: | ---: | ---: |
| 6.6.x DEFAULT | 1,920 | 907 | 4,936 | 3,819 |
| 6.6.x MIDI_REPL_A | 1,985 | 972 | 5,259 | 4,045 |
| 6.5.x DEFAULT | 2,016 | 891 | 5,031 | 3,781 |

JSON import improved by 51.0–55.8%, and the workflow by 22.6–24.8%. All 24
instrumented after-change text round-trips reproduced their original bytes.
The uninstrumented public benchmark corroborated the default result at 909 ms
for JSON import and 3,847 ms for the workflow, with all eight round-trips exact.

CPU sampling found no YAML parser frames during JSON import. The sampled JSON
parse path (native parse, duplicate scan and common node traversal) took about
33 ms, versus about 813 ms in the previous profile. Domain construction/editing
now dominates JSON import. YAML import medians remained approximately
1,656–1,738 ms; small changes outside JSON parsing are observational variability,
not evidence of changes to those paths. These small samples are not latency
guarantees. No benchmark threshold replaces correctness verification or reduces
coverage.

## Verification

Build and all 172 targeted tests passed, including 20 new JSON tests and the
existing file-format/text-rejection tests. Full `npm run verify` passed in both
repositories. Downstream verification passed all 2,033 runtime tests (none
skipped), the installed-tarball check, and generated documentation checks for
198 public exports, 154 detailed contracts, 244 HTML pages and 18,019 local links.
The runtime suite took 775,528 ms (about 12.9 minutes); this whole-suite timing
is observational, not an isolated parser benchmark. All 169 audited fixture
hashes remained unchanged.
