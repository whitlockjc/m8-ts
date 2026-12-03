# Interchange Coverage Audit

Audit date: 2026-12-01. Scope: existing binary, JSON, and YAML interchange
coverage, edited documents, and rejection contracts. The initial audit changed no
API, fixtures, or implementation. The subsequent Song round-trip and edited-document slices add regression tests
only. The context-sensitive follow-up fixes the import-order defect described
below. The text-rejection follow-up fixes non-object root error-path parity.
Conversion and additional firmware support are not implied.

Initial audit baseline: m8-lib `7b161c3` and m8-ts-poc `ca7f30a`.
The initial audit was committed as m8-lib `e5fd9ad` and m8-ts-poc `5f32834`.
Song coverage was subsequently committed as m8-lib `f1baa28` and m8-ts-poc
`07b8ec9`. The edited-document follow-up was committed as m8-lib `9b0fa77` and
m8-ts-poc `1e34c70`. The context-sensitive follow-up was committed as m8-lib `e7f2aea` and
m8-ts-poc `1b58136`. The text-rejection follow-up is complete.
Test paths below refer to
m8-ts-poc unless prefixed with `m8-lib/`. The companion repository carries the
same audit and fixture matrix. Future changes should refresh these snapshots.

## Current Close-Out — 2026-12-02

The prioritized interchange coverage gaps and subsequent representation review
are complete. See the [representation review](interchange-representation-review.md)
for current status and [fixture examples](interchange-examples.md) for refreshed
JSON/YAML excerpts. The original matrix and measurements below remain dated
historical evidence; their counts are not rewritten as new device observations.
Latest full verification passed 2,235 downstream runtime tests plus package and
documentation checks. No new fixtures or firmware claims were needed.

## Fixture Map and Counting Rules

[Per-fixture matrix](interchange-fixture-matrix.csv) records all 169 binary
artifacts, their SHA-256, actual header schema, direct regression source, and
additional audit observations. Firmware directory names describe evidence
provenance, not header versions or proof of every firmware patch.

| Firmware folder | Instruments | Scales | Songs | Themes | Portable total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6.5.x | 39 | 2 | 23 | 2 | 66 |
| 6.6.x | 16 | 3 | 76 | 4 | 99 |
| Total | 55 | 5 | 99 | 6 | 165 |

Four `.bin` artifacts are counted separately: `DIR_EMPTY_SYNTHETIC`,
`WRITE_NEW_SYNTHETIC`, and superseded `PPQ_DOWN_A/B_SUPERSEDED`. Superseded evidence
remains retained; it must not silently become a current firmware claim.

| Portable fixture kind | Binary exact round-trip | JSON exact round-trip | YAML exact round-trip |
| --- | ---: | ---: | ---: |
| Instrument | 55/55 | 55/55 | 55/55 |
| Scale | 5/5 | 5/5 | 5/5 |
| Theme | 6/6 | 6/6 | 6/6 |
| Song | 99/99 | 99/99 | 99/99 |
| Total | 165/165 | 165/165 | 165/165 |

These are **direct, unchanged whole-file regression assertions in the current
working tree**, not all assertions that happen to use a fixture. Text round-trip means binary input
→ domain object → text with preservation → imported object → binary output,
compared byte-for-byte with the original. It does not mean equivalent text
spelling or that semantic-only export preserves unknown bytes.

Binary Instrument coverage comes from the eight `test/write-*.test.cjs`
instrument suites; Scale/Theme from `write-scale`/`write-theme`; Songs from
`write-song`. Text Instrument/Theme coverage enumerates fixtures in
`test/file-format.test.cjs`; Scale coverage enumerates them in
`test/scale-format.test.cjs`. Song coverage in `test/song-format.test.cjs` now
discovers every `.m8s` and
`.bin` in both firmware Song directories and checks JSON and YAML against the
original bytes. One read supplies both format checks per fixture. An inventory
guard checks the existing portable counts as minimums (23 and 76) and the four
retained artifacts; additions are included automatically. The matrix identifies
every file.

Historical audit finding: the previous optional filename list covered only 17
Songs in JSON (15 from 6.5.x, DEFAULT and BOOKMARKS from 6.6.x), and no whole
loaded Song fixture in YAML. The previous portable totals were 165 binary,
83 JSON, and 66 YAML. This gap is addressed by the follow-up tests.

`DIR_EMPTY_SYNTHETIC.bin` has a direct binary round-trip regression.
`WRITE_NEW_SYNTHETIC.bin` supplies a fresh-construction comparison after explicit
empty-slot name normalization in `test/write-song-fresh.test.cjs`; that is not an
unchanged-file round-trip. All four retained artifacts now have direct JSON and
YAML round-trip
regressions against their unchanged original bytes, including the superseded
pair. This adds eight text comparisons beyond the 198 portable Song comparisons.
Their historical status is unchanged; these assertions test byte preservation,
not the correctness of the original PPQ experiment.

## Additional Audit Observations

A bounded observational check passed all three formats for 73 artifacts:
all 66 non-Song portable fixtures; 6.5.x Songs `BOOKMARKS`, `CHAINS`, `DEFAULT`,
`DELAY_EQ`, `EFFECTS`; 6.6.x `DEFAULT`; and `DIR_EMPTY_SYNTHETIC.bin`.
That is 219 byte-equality comparisons, with no failure observed. The matrix
marks the other files `not run`; this was not an exhaustive Song text sweep.
These historical observations are separate from the subsequent regression
expansion; the matrix retains their original `pass`/`not run` values.

The check used the compiled downstream public API, each typed reader/writer,
explicit formats `m8`, `json`, and `yaml`, default preservation, and compared the
final binary output to the original Buffer. To reproduce a matrix observation:

```js
const value = api[`read${kind}`](bytes); // kind: Song, Instrument, Scale, Theme
const serialized = api[`write${kind}`](value, {format});
const imported = api[`read${kind}`](serialized, {format});
assert.deepEqual(Buffer.from(api[`write${kind}`](imported)), bytes);
```

This establishes unchanged interchange only. Preservation snapshots can conceal
a missing semantic edit if only unchanged output is checked; edited-document
checks must compare against separately constructed or edited expected objects.
No new device behavior was inferred or tested by this audit.

## Edited Documents and Semantic-Only Construction

| Area | Existing direct coverage | Remaining gap |
| --- | --- | --- |
| Scale | Both formats: fresh semantic-only construction, edited name/tune/interval enablement and offsets; all fixtures preserved; float/mask/name outliers; embedded TUNE_A/B Scale precision | Broader rejection parity, not more default fixtures |
| Theme | Both formats: MODIFIED cursor edit and semantic-only reconstruction; all RGB/HSV-derived binary fixtures preserved | Explicit edited HSV-to-RGB document workflow would supplement binary HSV tests; interchange itself stores RGB |
| Instrument | All eight types and both schemas: fresh semantic-only JSON/YAML reconstruction; parameter edits in both formats; both-schema Hypersynth chord/modulator/filter/Table edits; None name edits and root variant rejection in both formats | Additional per-control combinations; these representative edits do not cover every setter |
| Enum authoring | Both formats: Sampler values, exact labels, value-only, label-only and matching pairs; both formats cover instrument-specific destinations, unknown codes and FM unset modulation | More schema-dependent controls and final owner changes |
| Song | Both schemas and formats: fresh preserved/semantic-only reconstruction; both formats exercise shared Tables, FX bytes, references, bookmarks, hidden sends, MIDI ownership, variant replacement and destination swaps; loaded DEFAULT edits cover both schemas | Additional per-control combinations; representative bank/component replacements now cover both schemas and formats |
| MIDI labels | JSON/YAML MIDI_SAM_A resolves STEPS against final play mode and rejects stale DETUNE; MIDI_WAV_A destination swaps/duplicates/outlier channel checks in both formats | Both-schema/type/slot replacement cases are now covered in both formats; other combinations remain non-exhaustive |
| YAML representation | Mixed Song numbers/booleans/null, MIDI decimal channel/program/CC, FM decimal ratio/fine, hex controls; canonical defaults with aliases | Representative human review of full Song and remaining instrument variants; this is separate from byte equality |

`test/write-song-edits.test.cjs` and the per-instrument binary writer suites
already exercise many edits, opaque bytes, and fixture reconstructions. They
support the binary layer but are not substitutes for text import/edit tests.
Similarly, embedded Scale text tests do not establish whole-Song interchange.

The installed-tarball check exercises all file kinds with fresh JSON/YAML
objects, alongside binary fixtures and package/declaration boundaries. It does
not run the complete fixture text matrix through the installed package.

## Edited-Document Follow-Up

`test/edited-file-format.test.cjs` adds 36 scenarios: eight Instrument types ×
two schemas × two formats, plus loaded DEFAULT Song edits in both schemas and
formats. None name edits use public constructors because its name is not an
editable setter; the seven active types use existing DEFAULT instrument fixtures.
Each case compares full binary output with an independently edited public API
object, then rejects an invalid edit and checks source/imported-object isolation.

Representative Instrument edits cover Wavsynth/Macrosynth shapes, Sampler play
mode and amount, FM algorithm/operator ratios, Hypersynth chord intervals and
schema-specific shape availability, and External/MIDIOut channel/CustomCC values.
Song edits cover name/tempo, Scale tuning, EQ gain, Groove steps, row/Chain/Phrase
references, numeric Phrase FX, Table volume, hidden input sends, and MIDI clock.
No FX interpretation or playback-context contract changes are introduced.

Existing `file-format`, `song-format`, and `enum-format` tests now run the
previous JSON-only edit scenarios through YAML too. Hypersynth multi-component
edits also run under both schemas. Unknown shape preservation, mapping range
edits with an unknown stored channel, and final-play-mode MIDI labels now have
full-byte comparisons against equivalent public API edits. Fresh semantic-only
construction covers all eight Instrument types in both schemas and formats.

These checks use serialized documents with preservation except for the explicitly
semantic-only construction tests. They do not claim that every loaded outlier can
be recreated without its preservation snapshot. No new fixture or firmware
observation was needed.

## Context-Sensitive Follow-Up (2026-12-02)

`test/context-file-format.test.cjs` adds 12 cases: three workflows × two Song
schemas × JSON/YAML. Inputs derive from existing DEFAULT Song and Wavsynth
fixtures, with deliberate public API edits; they are synthetic API tests, not new
firmware observations.

- At instrument slot 07, replace Wavsynth with Sampler and explicitly author a
  final MIDI destination (`SIZE`, code 04, becomes `LOOP ST`, code 06). Compare
  complete output against `setInstrument` followed by `setMIDIMapping`; retain
  the Song Table bank and unrelated global EQ mapping. Reject the stale SIZE
  label, and separately verify an explicit null clears the mapping with the
  same inactive-byte preservation as the public API sequence.
- Change modulator slots 1/2 from AHD/LFO to LFO/AHD. Resolve MOD1 FREQ and MOD2
  DECAY using the final types and slots. Retain unchanged code 32 as unknown
  when MOD1 ATTACK becomes unsupported, and reject stale labels for all three
  mappings. Verify modulator ownership and source/import isolation.
- Replace Scale, EQ, Groove, SongRow, Chain, Phrase, Table, Effects, Mixer, and
  MIDISettings values from a donor Song. Compare against public replacement
  APIs. Phrase/Table FX byte 83 displays OSC for the destination Wavsynth and
  PLY for the donor Sampler. Verify shared Table ownership and independent
  clones without changing numeric FX semantics.

The tests exposed a concrete import-order defect: the context preparation pass
reinstalled old MIDI mappings after an instrument type replacement had cleared
them. Old Wavsynth code 04 is unsupported by Sampler, so valid documents failed
before their final code 06 mapping could be applied. The importer now defers
MIDI mapping edits during context preparation. It installs final owners, resolves
labels, then applies the complete document's mappings using the existing staged
validation and duplicate checks. There is no public API or format change.

A complete interchange document describes final state: a supplied mapping is an
explicit request to author/retain it under the final context; null requests an
unused slot. This does not change `Song.setInstrument`'s mapping-clearing side
effect. Expected cleared bytes are computed by reading the same serialized preservation
snapshot, then performing the public replacement sequence. This retains inactive
bytes from the saved state, rather than comparing against a never-reloaded mapping
or one that was temporarily re-authored first.

Initial targeted failures also identified incorrect constants in the new test
setup (modulation code versus MIDI parameter code, and VOL versus OSC/PLY FX).
Those test inputs were corrected against existing catalogs/tests; they were not
runtime defects or new firmware findings.

## Rejection Coverage

| Contract | Existing evidence | Follow-up coverage and remaining scope |
| --- | --- | --- |
| Text syntax and shape | Scale tests reject malformed JSON, duplicate JSON/YAML keys, YAML tags/cycles; JSON rejects missing/extra fields, wrong kinds/versions/types | Weighted alias-expansion and visited-node boundaries now covered for typed/generic readers; arbitrary malformed text remains non-exhaustive |
| Preservation | Invalid/noncanonical Base64, wrong encoding, wrong snapshot kind; stored outlier retention and changed-outlier rejection | Both supported snapshot-schema mismatch directions now covered for Instrument/Song in both formats; additional corrupted/truncated snapshot combinations remain possible |
| Enums | Both formats reject mismatched pairs, wrong case, IDs, numeric strings, extra fields and empty objects; both formats preserve unchanged unknown codes but reject newly authored unknowns | End-to-end ambiguity where a real catalog has duplicate labels; canonical helper already tests synthetic ambiguity |
| Ownership | Wrong instrument destination label, stale final-play-mode MIDI label, duplicate final MIDI destination, preserved standalone Instrument type change | Representative final-owner/type/slot changes now covered in both schemas/formats; arbitrary combinations remain non-exhaustive |
| Unknown PPQ | JSON Song export rejects an unknown selector while binary output remains exact; canonical format rejects unknownSelector objects | Both formats cover preserved import/export rejection in both schemas and fresh semantic-only import rejection in 6.6.2; binary preservation remains exact |
| Error/API boundary | Scale tests check wrong input/options, forged objects, structured paths/causes and caller getter exceptions; changed modulator errors retain nested paths | All four kinds now cover typed/generic root, field, version and malformed-text failures in both formats |

Shared implementation reduces duplication, but code inspection is not evidence
that an untested public path has the same error behavior. Existing canonical
`tools/object-format.test.js` validates schema/helper semantics (including
synthetic ambiguous labels); it does not exercise downstream object ownership or
binary writers.

## Prioritized Follow-Ups

1. **Whole-Song fixture regressions implemented.** All 99 portable Songs and
   four retained binary artifacts are discovered and checked in both JSON and
   YAML, with an inventory guard. No fixture was modified or promoted to new
   firmware evidence. See verification below.
2. **Edited-document parity expanded.** Existing Instrument/Song edit scenarios
   now run in both formats, along with both-schema Instrument parameter edits,
   loaded Song resource edits, and semantic-only Instrument construction.
   Independent public API edits supply expected binary output; invalid-edit
   checks preserve source and successful-import bytes. The context follow-up adds
   bank/component replacements and final instrument/modulator type/slot changes
   in both schemas and formats. This is representative coverage, not an exhaustive
   Cartesian product of every setter and owner configuration.
3. **Text rejection boundary coverage implemented.** Existing fixtures supply
   snapshot schema mismatches, unknown PPQ preservation and nested invalid-field
   cases. Compact synthetic YAML exercises weighted alias and visited-node
   limits, including the larger Song budgets. Typed/generic reader error paths
   agree for matching-kind documents; caller context remains reader-specific.
4. **Representation sanity review completed (2026-12-02).** The
   [review](interchange-representation-review.md) covers 93 existing fixtures across
   all kinds, both schema contexts and every Instrument variant. It records a
   misleading variant-validation path, stale contract prose and optional YAML
   presentation improvements. These proposals remain unimplemented and require
   review; parsed-value comparisons are distinct from binary round-trip coverage.

The remaining gaps do not by themselves establish implementation defects. The
context-sensitive tests found and fixed the import-order defect described above;
no failure was found in the original bounded unchanged round-trip checks. Existing evidence is enough
to continue the remaining follow-ups without user-created fixtures.

## Verification and Scope

Initial audit verification: both `npm run verify` suites passed after the audit
documentation was added.
Downstream: 1,801 runtime tests and the installed-tarball check passed; generated
API documentation verified 198 public exports, 154 detailed contracts, 244 HTML
pages, and 18,019 local links. Matrix counts and the companion CSV copy were
also checked. The 73-artifact observational checks are separate from these suites.
The initial audit added no implementation or regression tests. Its documentation
was subsequently committed in both repositories. The Song follow-up adds tests
and updates this audit/matrix only; that slice was subsequently committed.
The edited-document follow-up was subsequently committed. Historical evidence
and fixture bytes remain unchanged.

Song follow-up verification: both `npm run verify` suites passed. Downstream
passed 1,888 runtime tests (including all 103 Song fixture tests and 206 text
round-trip comparisons), the installed-package check, and generated API docs
checks (198 exports, 154 detailed contracts, 244 HTML pages, 18,019 links).
All 169 fixture hashes still match the original audit matrix. No runtime fix or
fixture change was required. The full downstream runtime suite took about
17.5 minutes with the expanded coverage; package/docs checks also passed.

Edited-document follow-up verification: both `npm run verify` suites passed.
Downstream passed 1,953 runtime tests, the installed-package check, and generated
API documentation checks (198 exports, 154 detailed contracts, 244 HTML pages,
18,019 links). Before the full run, all 36 new scenarios and 56 selected
format-parity checks passed. All 169 fixture hashes remained unchanged; both
matrix copies agree. No runtime fix was required in that slice; it was subsequently committed.

Context-sensitive follow-up verification: all 12 targeted scenarios passed after
the import-order fix and snapshot-aligned byte comparison. Both `npm run verify`
suites passed. Downstream passed 1,965 runtime tests, the installed-package check,
and generated API documentation checks (198 public exports, 154 detailed
contracts, 244 HTML pages, 18,019 local links). No new fixtures or schema changes
were required. This context-sensitive slice was subsequently committed.


## Text Rejection Follow-Up (2026-12-02)

`test/text-rejection.test.cjs` adds 44 cases using existing fixtures and synthetic
text documents. It covers all four file kinds and both text formats for wrong
input types, non-object roots, nested invalid fields, unsupported format versions,
and malformed syntax. Duplicate keys, YAML tags, cycles and non-string map keys
retain `M8ReadError` with `INVALID_FILE` and an underlying cause.

Instrument and Song snapshots are tested in both supported schema mismatch
directions; Scale and Theme each have only one supported schema. Mismatches fail
at `preservation.bytes`. Unknown Groove PPQ selectors are rejected on JSON/YAML
export even with preservation enabled, and on import when a snapshot cannot
supply a known PPQ context. Invalid numeric, null and unknown-selector-object
forms are rejected in preserved and semantic-only documents. Binary writing and
cloning still preserve the original selector byte. Semantic-only rejection tests
use fresh Songs so unrelated stored outliers cannot mask the intended PPQ error.

YAML alias limits measure weighted expansion, including anchors and nested
references, rather than a literal alias count. Small-file and Song boundaries
are exercised with compact documents; visited-node limits are 10,000 and
2,000,000 respectively. At-budget parser acceptance proceeds to intentional
missing-formatVersion validation; it is not a successful domain import.
Over-budget input produces `M8ReadError` with its parser cause.

The tests exposed a root-path inconsistency: generic `readM8` reported `kind`
for a non-object root while typed readers reported the document root. A shared
root check now reports `[]` for both. Missing/invalid kind on an object still
reports `['kind']`; matching-kind nested paths preserve numeric array indices
and string track keys. Caller contexts deliberately identify the invoked reader.
A valid different-kind document can dispatch through `readM8` while a typed
reader rejects it; that routing difference is intentional.

Verification: all 44 targeted tests and both `npm run verify` suites passed.
Downstream passed 2,009 runtime tests, the installed-package check, and generated
API documentation checks (198 public exports, 154 detailed contracts, 244 HTML
pages, 18,019 local links). All 169 fixture hashes still match the audit matrix,
and both matrix copies agree. No fixture bytes, schemas, format version or
public APIs changed. This text-rejection slice is complete.


## Song Construction Performance Follow-Up

The [performance review](song-interchange-performance.md) records the removal of
redundant private Song resource copies and the second whole-Song construction
during preserved text import. Existing coverage is retained, with additional
ownership and provenance checks. Parser behavior, schema validation and public
copying contracts remain unchanged. See the review for before/after measurements
and verification status.


## JSON Parsing Follow-Up

The [JSON parsing review](json-interchange-performance.md) records native JSON parsing
plus decoded-key duplicate detection, replacing JSON's YAML syntax-tree pass.
Twenty added regressions exercise duplicates, native value/syntax behavior, reader
error parity and JSON node boundaries. Existing YAML behavior and all coverage
remain intact. See the review for profiling and verification results.
