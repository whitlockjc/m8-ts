# Final error-contract consistency review

Reviewed 2026-11-18 at reader `0c9fd91` and canonical schema repository
`ad009fb`. The findings below record the audit baseline; implementation status follows. Existing
fixtures and tests supply the evidence; no new hardware evidence or schema
constraints are introduced.

## Scope and results

A read-only runtime sweep exercised all 69 exported concrete domain classes,
using the existing 6.5.x modulator fixtures, 6.6.x default Song/Scale/Theme and
instrument fixtures, and MIDI_ALL. It tried a Symbol as each sampled setter
input and static resolver input: 284 setters and 40 resolvers all raised
M8ValidationError. Each assigned property's value or identity remained unchanged.
The sweep deduplicated by class/property and sampled collection elements; this
is not exhaustive validation of every input, owner combination or side effect.
Existing fixture, replacement and cloning regressions remain the broader gate.

24 setter diagnostics identified the internal resolver with an empty path rather
than the assigned public property. Targeted probes also confirmed incomplete
nested paths, cause loss, and a diagnostic-constructor validation gap.
At that baseline, passing existing tests did not establish completion. All three
identified gaps are now implemented; the original reproductions below remain
historical evidence, not current defects.

## Implementation status

Replacement exception propagation is now implemented; see the
[contract](contracts.md#copying-and-replacement). Shared path rebasing
preserves nested validation causes, and other caller exceptions pass through
unchanged. The same broad-catch cleanup covers Song EQ/Scale constructor copies.
Focused regressions exercise all formerly broad replacement catches, authenticity
failures, caller exception identity, nested cause chains and atomic rejection.

Path/context consistency (item 2) is also implemented; see the
[public path contract](contracts.md#validation-paths-and-causes). Enum setter
errors identify the assigned property, nested constructors retain parent fields,
and method argument contexts are explicit rather than inferred from names.
Exact path/cause regressions use existing fixtures. Public diagnostic-constructor
validation (item 3) is now implemented as well; see the
[constructor contract](contracts.md#diagnostic-constructors-and-formatting-errors). Paths
are captured once, primitive fields/codes/options are validated, and native
TypeError is the bootstrap failure policy. Arbitrary causes and caller exceptions
retain their identity. All three concrete audit follow-ups are implemented.

## 1. Preserve causes and caller exceptions during replacement (implemented)

Some replacement methods catch any TypeError and replace it with a new
M8ValidationError without a cause. M8ValidationError itself extends TypeError,
so this loses structured inner errors as well as masking unrelated caller errors.
Affected patterns include Song bank replacements, Chain/Phrase/Table row
replacement and row FX copying; inspect each wrapper before changing it.

Reproductions:

- song.setScale(0, Object.create(Scale.prototype)) reports a validation failure
  at scales[0] without retaining the original authenticity failure as cause.
- A genuine Scale subclass whose name getter throws a caller-created TypeError
  produces a new validation error through song.setScale rather than the original
  exception. The destination Scale remains unchanged.

Use the existing authenticity checks, rebase nested validation errors with cause,
and propagate unrelated caller exceptions unchanged. Add assertions for original
exception identity, nested cause identity, structured paths and atomicity.
Do not blanket-wrap adapter or caller exceptions as malformed files.

## 2. Complete public context and path propagation (implemented)

Representative observed diagnostics and intended corrections:

| Operation | Current context/path | Proposed context/path |
| --- | --- | --- |
| Assign Song.key an invalid input | Song.resolveKey / [] | Song / ["key"] |
| Assign SamplerParameters.playMode an invalid input | SamplerParameters.resolvePlayMode / [] | SamplerParameters / ["playMode"] |
| Theme background with r = -1 | Color / ["r"] | Theme / ["background", "r"] |
| PhraseRow fx1 with value = 256 | FX / ["value"] | PhraseRow / ["fx1", "value"] |
| MIDIInputParameters track 3 channel = 17 | MIDITrackInputParameters / ["channel"] | MIDIInputParameters / ["tracks", 3, "channel"] |
| FMSynthParameters operator 1 ratio = 100 | FMSynthOperatorParameters / ["ratio"] | FMSynthParameters / ["operators", 1, "ratio"] |
| Song.setScale(-1, scale) | Song / ["scales", "index"] | Song.setScale / ["index"] |
| Groove.setStep(-1, 1) | Groove / ["steps", "index"] | Groove.setStep / ["index"] |

The setter issue also appears in shape, filter, limiter, FM operator, External
input/port, MIDI Out port and modulator destination/parameter enum assignments.
TableRow FX construction shares the missing nested prefix. Phrase.setRow and
Song.scaleNoteDisplay illustrate inconsistent method argument paths.

Pass explicit operation context and path segments rather than inferring method
names from diagnostic strings. Preserve standalone resolver context when called
directly, and rebase it only when invoked by a setter or enclosing constructor.
Paths identify public inputs relative to context; they need not refer to a value
already installed on the receiver. Tests must assert arrays and causes directly,
not only reconstruct old diagnostic strings with diagnosticLocation.

## 3. Validate public diagnostic constructors once (implemented)

M8ValidationError validates Array.from(path), then copies [...path]. A custom
array iterator can yield a valid string on its first call and an object on its
second, leaving an invalid object in the supposedly validated frozen path.
Capture once, validate that snapshot and retain it.

The public error constructors also accept runtime values outside their declared
types: M8ValidationError accepts a numeric context or object expected value, and
M8ReadError accepts an unrecognized error code. Validate these public inputs and
document the bootstrap failure policy (native TypeError is already used for an
invalid validation path). Do not recursively construct validation errors to report
invalid error-constructor inputs. Standard cause remains an arbitrary value.

## Contracts retained

- Wrong reader argument types use M8ValidationError; malformed or unrepresentable
  file content uses the documented M8ReadError categories and preserves causes.
- Kaitai schemas remain authoritative for byte layouts. Low-level parsing can
  retain IEEE non-finite values even when the domain reader cannot represent them.
- Reading and cloning preserve supported stored outliers and unknown enum codes.
  Authoring setters enforce verified options. Numeric resolver inspection of an
  unknown choice remains intentional; raw FX byte handling is unchanged.
- Read-only/fixed collection mutation follows ordinary JavaScript semantics.
- Metadata defensive copies and runtime display-width failures retain their
  completed contracts. Source bytes are provenance, not serialized edits.

## Follow-up completion criteria

All three items were addressed in priority order with existing fixtures and
focused JavaScript regressions. API comments were reconciled with context/path/
cause behavior, both repositories were verified, and lossless-copy checks remain.
No new M8 fixture or screenshot is needed. The sweep does not promise behavior
for arbitrary detached accessors, every invalid receiver or exhaustive fuzzing.

## MIDI Mapping Owner Validation Follow-up

The public MIDIMapping constructor now requires a genuine, fully constructed
Song owner. Forged prototypes, prototype descendants, proxies and other invalid
owners fail with M8ValidationError at context MIDIMapping, path ['song'], before
owner properties are accessed. Genuine Song subclasses remain supported.
Song assembly uses a private mapping factory after installing its instruments;
it shares mapping initialization and validation with the public constructor.
Reading, copying and cloning retain stored values and bind mappings to their
owning Song. Regression coverage: test/midi-mapping-owner.test.cjs.
