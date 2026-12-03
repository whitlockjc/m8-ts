# JSON/YAML Representation Sanity Review

## Current Status — 2026-12-02

The representation review and all four proposed follow-ups are complete:

| Review item | Outcome |
| --- | --- |
| Variant validation paths | Implemented with regression coverage |
| Enum-format documentation | Reconciled with value/label exports and shorthand inputs |
| Compact YAML | Optional `compact: true`, YAML writers only |
| Contextual comments | Optional `comments: true`, including conservative FX resolution |

Latest completed slice: m8-lib `9ae307a`, m8-ts-poc `01191ef` (FX comments).
Both full verification suites passed, including 2,235 downstream runtime tests.
[Refreshed fixture examples](interchange-examples.md) show all four file kinds
and both Instrument/Song schemas. The approved scope has no remaining
implementation item. Conversion, additional firmware support, sparse output and
label-based FX input were not added or made prerequisites for this review.

## Historical Review Baseline

Date: 2026-12-02. Reviewed m8-lib `5c55bf2` and m8-ts-poc `4007c67`.
At this baseline, the recommendations below were proposals, not approved
format/API changes, and no implementation changes had been made. The sections
below preserve that sequence: references to pending, deferred or uncommitted work
are checkpoint history, superseded by Current Status above and later follow-ups.
This is downstream representation evidence, not new device evidence.

## Scope and Method

The [companion inventory](interchange-representation-inventory.csv) lists 93 existing binary fixtures, their SHA-256 hashes,
actual file-schema versions, output sizes and first semantic-only export error.
It covers every standalone Instrument, Scale and Theme fixture in the two firmware
folders, plus 27 selected Songs. Firmware folders identify the fixture collection;
they do not prove the original release that created every file. Existing fixture
provenance remains authoritative. Scale and Theme each have one supported layout,
not two different layouts merely because both firmware folders contain them.

| Kind | Fixtures | Actual schema contexts |
| --- | ---: | --- |
| Instrument | 55 | 39 at 6.0.1; 16 at 6.0.2; all eight types in each context |
| Scale | 5 | 4.0.1 |
| Theme | 6 | 1.0.2 |
| Song | 27 | 14 at 6.5.0; 13 at 6.6.2 |

For each fixture, the current public binary reader produced an object. The public
writer exported JSON and YAML with default byte preservation. Parsed YAML was
compared deeply with parsed JSON: all 93 pairs matched. This check establishes
cross-format value equality, not a new binary round-trip claim. The prior full
interchange regressions remain the byte-preservation evidence. A separate JSON
export attempt with `preserveBytes: false` recorded acceptance or the first error;
61 succeeded and 32 rejected. These errors are observations, not an exhaustive
list of every stored outlier. Presentation inspection sampled the relevant fields
and contrasting variants; it was not a line-by-line reading of millions of rows.

The selected Songs cover settings, MIDI settings/mappings, effects/global EQs,
instrument banks, scales, sequencing, grooves, bookmarks and the fresh-writer
integration fixture. Specific observations below identify their source fixtures.
The inventory is a dated review artifact, not a maintained fixture registry.

Reproduce a dump with the current built downstream package:

```js
const fs = require('node:fs');
const m8 = require('./dist/src');
const bytes = fs.readFileSync('../m8-lib/fixtures/6.5.x/instruments/SAM_PARAMS.m8i');
const instrument = m8.readInstrument(bytes);
const json = m8.writeInstrument(instrument, { format: 'json' });
const yaml = m8.writeInstrument(instrument, { format: 'yaml' });
```

Use the corresponding reader/writer for the other three kinds. Imports/exports
are in-memory operations; callers choose whether and where to save the strings.

## Representation to Retain

| Area | Observed examples | Assessment |
| --- | --- | --- |
| Envelope | All 93 exports carry formatVersion 1, kind, schemaVersion, data and a separate preservation snapshot. | Keep document version separate from exact M8 layout. No nested firmware selectors are needed. |
| Enums | SAM_PARAMS playMode is value 08 / OSC PP; FM_PARAMS algorithm is 0B / A+B+C+D. | Keep value/label objects, numeric or label shorthand input, and agreement validation. IDs and known flags are absent. |
| Numeric units | MID_PARAMS channel 16, bank 127 and CC 125 are decimal; its CC value is 0x7C. FM ratio/fine are decimal; EQ gain is -40 or 1.25, frequency 1870, Q 63. | Shared field annotations match the reviewed API units. JSON numbers remain decimal; YAML hex remains numeric, not a string. |
| Scale | MODIFIED has enabled/offset records, including -20.19 and 23.99. | Keep interval offsets and tune in API units, not packed integer/fraction fields. No key is fabricated for a standalone Scale. |
| Theme | MODIFIED and THEME_HSV_A/B/C have 13 named colors with r/g/b hex values. | Keep RGB as stored semantic data. Do not add HSV, CSS hex, display strings or a colors wrapper. |
| Instrument variants | None has only type/name; MIDI Out has named cca–ccj and omits unsupported audio components; External has cca–ccd. | Keep capability-specific shapes. Omission of unsupported components is distinct from an unset field. |
| Hypersynth | HYP_PARAMS has no shape at 6.0.1; HYP_CHORD_C has SAW at 6.0.2. | Keep schema-aware shape. Chords have six enabled/value intervals, not masks or duplicate current-chord records; currentChordIndex selects the bank. |
| Ownership | Embedded instruments omit table; Song has one Table bank. | Keep the established shared-table contract; no duplicated mutable resources or owner links in text. |
| Sequencing | PHRASES emits note value 0 / C-1; NOTE_OFF emits 0x80 / OFF; empty notes/references/FX commands are null. | Keep note-off distinct from unset. Keep rows and arrays as reviewed; no index-to-object-key migration. |
| Groove | SWING_96 has ppq 96 and steps 0x05/0x12/null… | PPQ is decimal; steps are tick counts. Do not serialize computed swing. |
| MIDI mappings | MIDI_SAM_C resolves parameter 02 to BPM; MIDI_WAV_MDA/MDB resolve modulator labels; MIDI_EQ_0A keeps index 0x0A and MID Q. | Labels use the referenced instrument/modulator context. Keep numeric references and separate group/index/parameter data. Live V is absent. |
| Tracks/bookmarks | Track keys are strings 1–8. Older BOOKMARKS has bookmarkColor null; newer has labeled colors, including value 0 / unselected. | Keep schema-specific support and track-cell bookmarks distinct. Do not infer new UI labels from this review. |
| Unknown values | PROJECT key is {value: 15}, with no label. | Keep unknown values explicit and snapshot-backed; never invent labels or turn unknown into unset. |

Sampler modeAmount remains a number: SAM_PARAMS has playMode OSC PP with
modeAmount 0xFC, while MIDI_SAM_C has REP.BPM with modeAmount 0x80. Derived
modeValueLabel/modeAmountLabel-style fields are not required serialized inputs.
FX commands and arguments remain numeric/null under the separately reviewed FX
contract. An absent command can still have an argument byte; do not drop it.

## Findings and Prioritized Proposals

### 1. Correct Misleading Variant Validation Paths

**Observed defect:** semantic-only export of `6.6.x/songs/MIDI_SAM_C.m8s`
rejects at `data.instruments[0].type` with “must be equal to constant”. Its type
is the recognized Sampler value 2; its stored name is uninterpreted (`null`).
A controlled in-memory import probe removed preservation from the exported JSON:
the same type-path error occurred. Changing only the null instrument names to
empty strings made the semantic-only document import successfully. No fixture
was edited, and this probe is not a byte-preserving normalization recommendation.

**Propose first:** select the matching discriminator branch when reporting
validation failures, so a recognized Instrument/modulator type does not mask an
invalid child field behind another variant's type error. Test typed/generic JSON
and YAML parity, unknown discriminator failures, nested fields, cause/context
preservation and atomic rejection. Do not relax validation or normalize names.
This is a diagnostic change; it needs no object-format version change.

### 2. Reconcile Current Documentation with Implemented Enum Output

`docs/OBJECT_FORMAT.md` retains an older “Next Review: Enum Representation”
section saying no enum alternative is approved. Earlier paragraphs say labels
are absent/numeric-only, despite the later implemented value/label contract.
It also describes YAML as a runtime dependency for Scale interchange alone.

**Propose:** make the current format description unambiguous for all four kinds,
and explicitly mark older numeric-only descriptions as historical or move them
into the review history. Do not remove evidence. Add short examples of null name
preservation, exact tune precision, known/unknown enums, and semantic-only export
rejection. The downstream guide is already largely current; align its caveats.

### 3. Consider Compact YAML Presentation, Not Sparse Song Data

Actual default-preservation output sizes:

| Fixture | JSON bytes | YAML bytes | YAML line count including final empty line | Base64 snapshot characters |
| --- | ---: | ---: | ---: | ---: |
| 6.5.x SAM_PARAMS.m8i | 8,176 | 5,757 | 274 | 476 |
| 6.5.x MODIFIED.m8n | 1,114 | 722 | 35 | 80 |
| 6.5.x MODIFIED.m8t | 1,152 | 810 | 60 | 72 |
| 6.5.x DEFAULT.m8s | 3,903,215 | 2,689,115 | 115,367 | 149,768 |
| 6.6.x DEFAULT.m8s | 3,919,175 | 2,699,955 | 115,879 | 150,112 |

The large Song is predominantly complete resource banks, not the snapshot.
Removing preservation neither solves that size nor guarantees exportability:
all 27 sampled loaded Songs rejected semantic-only export at a first stored
outlier. FF-filled uninterpreted names are a frequent blocker; the preservation
contract deliberately allows null names where fresh authoring requires strings.
That is not the same as an unset control or unused mapping slot.

**Propose for separate visual review:** show small before/after YAML excerpts
using flow maps for enum values, for example
`playMode: { value: 0x08, label: OSC PP }`, and optional schema-aware bank/row
index comments. Preserve parsed types, full banks, ordering, numeric annotations,
quoted ambiguous labels and existing import rules. JSON can retain its current
pretty-print structure. Validate exact parsed equality and existing round-trips
before adopting any emitter change. Do not automatically add aliases, default
elision, sparse objects or new implicit defaults; those are separate contracts
and alias budgets/ownership require independent consideration.

### 4. Consider Contextual Comments Where Labels Are Deliberately Absent

FX numeric codes, Song bank indices and Sampler modeAmount still require context
to inspect. MIDI mapping global EQ index 0x80 in MIDI_MAPPING is valid numeric
data but is less obvious than the M8 combined target display. Numeric ordinary
MIDI control labels such as 004 are intentionally present under the approved
uniform enum representation; they need not be removed as duplication.

**Optional proposal:** schema/context-derived YAML comments for modeAmount's
current meaning and fixed bank/row positions, leaving JSON/YAML data unchanged.
Use existing evidence, not inferred playback state. Keep ambiguous Phrase FX
context unresolved; do not silently add guessed FX labels or introduce FX label
authoring in a presentation slice. No additional required label fields, combined
display fields, or changes to numeric reference setters are proposed.

## Precision and Preservation Are Not Formatting Defects

`6.5.x/scales/MODIFIED.m8n` exports tune `439.97000002861023`, while its M8 display
rounds to 439.97. It fails semantic-only export at tune because the loaded value
is not an authored hundredth-Hz value. This matches the earlier tuning arithmetic
research and lossless-preservation contract. Do not round this number merely to
shorten text: preserving the exact projected value is how unchanged stored
encoding is distinguished from a requested edit. A descriptive guide example
is preferable to another serialized display field.

HYP_PARAMS and HYP_CHORD_A/B/C retain scaleIndex 0xFF, outside the authoring range,
with preservation. PROJECT retains unknown key 0x0F without a label. Null names
and unknown values do not make these outputs authoring templates when the
snapshot is removed. A consumer should use constructors or deliberately valid
edits rather than treating preserveBytes:false as a lossy cleanup switch.

## Boundaries and Next Step

No new M8 fixture or screenshot is needed for these proposals. This review did
not establish new firmware behavior, review every combination of owner context,
or re-test hostile input limits. Existing regression coverage supplies those
bounded contracts. No format version increment is proposed for comments/layout
or better diagnostics; a future semantic shape change needs explicit review.

Recommended next slice is the variant diagnostic fix, followed by current-contract
documentation reconciliation. Compact YAML is a presentation decision to review
with examples afterward, not a prerequisite for declaring current interchange
functional. The representation review is complete; proposed changes remain open.

## Verification

All 93 JSON/YAML parsed-value comparisons passed. All 93 inventory hashes are
recorded for reproduction. Source fixtures remained unchanged. Canonical `npm run verify` passed. Downstream `npm run docs:render` passed
(198 exports, 154 detailed contracts, 244 HTML pages and 18,019 local links).
The two review/inventory copies agree, and all 93 fixture hashes were rechecked.
No new runtime implementation or tests were added; the previous 2,033-test full pass is
historical evidence and is not claimed as a new run for this documentation slice.

## Variant Diagnostic Follow-Up

The downstream implementation now keeps canonical schema validation unchanged for
acceptance, and uses a cached diagnostic schema only after rejection. Recognized
required constant discriminators select their own branch for error reporting;
unknown or missing choices still reject. The diagnostic schema is derived from
the shared schema, including normalized enum discriminators, rather than a second
hand-maintained list of Instrument or modulator types. Conditional-wrapper errors
are excluded so a child field supplies the path and underlying AJV cause.

This addresses proposal 1 above; the original observation remains historical
evidence. Proposed documentation reconciliation and YAML presentation changes
remain separate. New tests cover all eight Instrument types and six modulator
parameter types in both schema contexts, typed/generic JSON/YAML readers,
required/extra fields, unknown/missing types, liveQuantize choices, semantic-only
writer errors, and preserved Song fixture imports. Rejections do not mutate the
source object; snapshot-backed valid imports retain their bytes. Validation
categories, caller contexts, numeric path indices, and structured causes remain.
No accepted data shape, authoring limit, parser budget or format version changes.

Implementation verification passed: all 34 new regressions and 152 existing
file-format/rejection tests passed, followed by full `npm run verify` in both
repositories. Downstream passed 2,067 runtime tests (none skipped), the installed
package check, and API documentation verification (198 public exports, 154 detailed
contracts, 244 HTML pages and 18,019 local links). No fixture or schema changes
were required. The review itself was committed before this follow-up; the
implementation remains uncommitted for review.

## Enum Documentation Reconciliation

The variant diagnostic follow-up above was subsequently committed as m8-lib
`eeaf50a` and m8-ts-poc `ed144ad`. Proposal 2 is now addressed in documentation:
current enum exports are value/label objects, unknown enum codes are value-only,
and canonical numeric defaults remain shorthand inputs. Mapping enum fields are
distinguished from numeric indices/ranges and derived combined displays. YAML
support is documented for all four file kinds.

The original numeric-only decision and pending-review text are retained with
explicit historical/superseded labels. The canonical format and downstream guide
now explain exact tune precision, uninterpreted null names, note-off versus unset,
and why removing preservation can reject a loaded document. The representation,
API, generated schemas/default data and fixtures are unchanged. Compact YAML and
contextual comments remain unimplemented proposals. Canonical `npm run verify`,
the downstream build/source-pin checks, and API documentation generation/checks
passed (198 exports, 154 detailed contracts, 244 HTML pages, 18,023 local links).
The runtime suite was not repeated for this documentation-only slice; its prior
2,067-test pass belongs to the committed diagnostic fix. This reconciliation
remains uncommitted.


## Configurable Compact YAML Follow-Up

The enum documentation reconciliation was subsequently committed in both repos.
The compact formatting proposal is now implemented as optional YAML writer
`compact: true`, default false. Small scalar-only objects (one to three fields)
use flow maps only when the annotated rendered line, including its prefix, fits
within 120 characters. Larger/nested, multiline and commented objects stay
expanded. Collections and preservation data remain complete; JSON is unchanged.

The shared formatter supplies this behavior to the downstream writers. Tests
cover exact width boundaries and quoted keys, all byte values, hex/decimal and
special scalar preservation, all standalone fixture files in both firmware
folders, selected Songs, semantic-only writing, and runtime/TypeScript option
validation. No sparse data, new comments or automatic aliases are introduced.
Verification passed in both repositories. Canonical verification includes three
new formatter regressions (15 object-format tests total), unchanged generated
defaults, schemas and fixtures. Downstream passed all 2,142 runtime tests (75 new
compact-output tests, none skipped), TypeScript option checks, the installed
package check and regenerated API documentation checks (198 exports, 154 detailed
contracts, 244 HTML pages and 17,994 local links). The 92-test focused compact/Scale
format run also passed. This implementation remains uncommitted.


## Contextual YAML Comments Follow-Up

The compact YAML slice was subsequently committed in both repositories. Optional
`comments: true` is now implemented for YAML writers, defaulting to false and
composing with compact formatting and byte preservation. Shared schema metadata
identifies collection positions, Sampler mode-amount meanings and known global
EQ mapping targets. Unknown values are not guessed; enum labels are not repeated.
FX comments remain deferred. Comments are ignored on import and regenerated from
current semantic values on export. JSON/binary writers and readers reject the
option; no document values or binary layout changed.

Regression coverage includes all 66 standalone fixtures and eight selected Songs,
both compact styles, byte-exact round-trips and clones, semantic-only documents,
option validation and caller exceptions, edited mode context and ignored stale
comments. Canonical checks also cover annotation isolation, unknown contexts and
all known mode/target labels. The focused downstream run passed all 80 tests.
Full `npm run verify` passed in both repositories: canonical checks include all
18 object-format tests; downstream passed 2,222 runtime tests with none skipped,
the installed-tarball check and TypeScript option checks. Regenerated API docs
passed with 198 public exports, 154 detailed contracts, 244 HTML pages and 17,997
local links. This slice remains uncommitted.


## FX YAML Comments Follow-Up

Contextual comments were committed before this follow-up. FX comments now reuse
existing Table/Phrase resolution when `comments: true`: canonical labels only for
resolved commands, explicit missing-context/unknown-command descriptions, and no
comment for unset FX. Numeric commands and arguments remain unchanged. Comments
precede FX keys to preserve compact leaf formatting. Table owner context and
conservative Phrase history remain editing context, never playback simulation.
Actual modulator types determine modulator labels; imports ignore comments and
exports regenerate them. No new public options or FX label inputs are introduced.

Regression checks exercise existing Instrument Table fixtures in both firmware
folders, FX_CTX_A/B/C, shared/unknown/unset commands, Song Tables without owners,
Phrase carry and invalidation, modulator edits, stale comments, compact/expanded
formatting and exact binary round-trips. Full `npm run verify` passed in both
repositories. Canonical verification includes 19 object-format tests; downstream
passed 2,235 runtime tests (13 new FX-comment cases), none skipped, the installed
package check, and regenerated API documentation checks: 198 exports, 154 detailed
contracts, 244 HTML pages and 17,998 local links. This slice remains uncommitted.


## Documentation Close-Out

Current status now distinguishes completed follow-ups from historical proposals.
Fixture-derived excerpts cover all four kinds and both Instrument/Song schemas.
The downstream `examples/interchange.cjs` verifies complete JSON and YAML
round-trips for six fixtures before extracting exact writer output, with source
hashes and explicit excerpt boundaries. Both repositories carry identical examples.
No API, format, schema or fixture bytes changed.

Both full `npm run verify` suites passed for this close-out, including 2,235
runtime tests with none skipped, the installed-package check, and API docs:
198 exports, 154 detailed contracts, 244 HTML pages and 18,002 local links.
The example generator also passed its separate byte-equality and parsed-value
checks. This documentation close-out is uncommitted for review.


## Decimal Precision Follow-Up

User review of the refreshed examples identified floating-point artifacts in
Scale tune. The prior exact-decimal export recommendation is superseded: shared
annotations now select two-decimal output for tune, interval offsets, EQ gain
and Song tempo in both text formats. Integer decimal controls are unchanged.
Out-of-range stored values are not clamped or rounded into valid bounds.

Snapshot-backed import recognizes either the exact decoded value or its rounded
export projection as unchanged, preserving each fixture's original encoding.
Different submitted values still use existing validation without input rounding.
Semantic-only export represents display precision and therefore deliberately
cannot preserve hidden fractions. Public getters and binary writing are unchanged.
The existing MODIFIED and TUNE_A/B evidence supplies the precision regressions;
no new fixtures or firmware observations are claimed.

Full `npm run verify` passed in both repositories: 20 canonical object-format
regressions and 2,243 downstream runtime tests, none skipped, plus installed
package verification. API docs passed with 198 exports, 154 detailed contracts,
244 HTML pages and 18,006 local links. All 25 focused Scale/precision tests and
six regenerated fixture examples passed. Existing whole-file fixture coverage
was retained. This follow-up and the preceding documentation close-out remain
uncommitted for review.


### Fractional-Value Coverage Audit

All registered schema files were checked for f4/f8 fields, and all fractional
numeric fields in the generated object format were checked for precision metadata.
The only stored floating-point fields are Scale tuning offset and Song tempo;
shared definitions cover standalone/embedded Scales and both supported Song
schemas. Scale interval offsets and EQ gains are signed integer hundredths and
already use the same two-decimal export policy. EQ coverage includes all 128
instrument banks and four global EQs through the shared definition.

Integer decimal controls (channels, program/bank/CC numbers, PPQ, EQ frequency/Q
and FM ratio/fine) require no fractional formatting. Derived Groove swing already
uses its verified one-decimal truncation, not the two-decimal rounding rule. HSV
channels are byte-scaled integers. Neither swing nor HSV is stored as a fractional
field in JSON/YAML. No further runtime fixes were identified. A regression guard
now detects newly added stored floats or fractional interchange fields without a
reviewed precision policy. This audit does not extend device evidence.


Audit verification: full canonical `npm run verify` passed, including the new
coverage guard. The downstream build, 49 targeted decimal/Scale/Groove/HSV tests
and regenerated API docs passed. No runtime implementation changed in this audit;
the preceding full downstream run of 2,243 tests remains its runtime baseline.
