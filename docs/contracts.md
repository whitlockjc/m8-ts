---
title: Behavioral Contracts
---

# Behavioral Contracts

These rules describe validation, ownership, and context across the public API.
Class references specify individual fields and limits; the guides show complete
[Song](song-guide.md), [Instrument](instrument-guide.md), [Scale](scale-guide.md),
[Theme](theme-guide.md), [Modulator](modulator-guide.md), and
[Table/FX](table-guide.md) workflows.

## Construction and Validation

Constructors and editable properties validate at runtime for JavaScript and
TypeScript callers. Fresh authoring accepts documented M8 choices and limits,
which can be narrower than the file's storage range. Reads and genuine instance
copies preserve unknown codes and stored outliers; copying does not authorize
assigning those values through numeric setters or plain options. An unrelated
edit does not normalize preserved values.

Constructor input types use `*Options`, including `*ParametersOptions` for
parameter classes. Omitted or undefined constructor fields use the canonical,
fixture-backed M8 defaults, including independently owned child objects. Explicit
null means unset only where documented; zero and false remain explicit overrides.
Setters do not apply constructor defaults. Version-sensitive objects still require
schema context, and supplied collections must contain every entry at the fixed size.
Color requires all three RGB components; standalone EQ requires a profile or all
three bands, EQBand requires its controls, and a standalone MIDI input track requires
its channel. A MIDI mapping requires an actual Song and an explicit destination.
Undeclared own fields, including hidden and symbol keys, are rejected. Storage
records and derived display data are not authoring options.

`SongOptions.scales`, `grooves`, and `eqs` accept their respective options or
instances in fixed banks of 16, 32, and 128. Reusing an input in multiple slots
creates independent children. EQOptions likewise accepts band options or band
instances. Existing instances preserve stored values; plain options must meet
authoring limits. Sparse, missing, oversized, or wrongly typed banks are rejected.

Named controls expose an `EnumValue` getter, a numeric setter that accepts known
choices, and a resolver accepting numeric values, canonical IDs, or exact labels.
Use static resolvers for fixed catalogs and instance resolvers when owner or schema
context matters. Lookup never edits. Numeric resolution can describe an unknown
code without making it valid to author. Type discriminators and derived labels
remain read-only. FX has a separate byte-oriented contract below.

Enablement uses explicit actions such as `enable()` / `disable()`,
`enableClock()` / `disableClock()`, and `enableTranspose()` / `disableTranspose()`.
Their state getters are read-only and repeated actions retain the requested state.
Constructor enablement inputs remain validated booleans. Scale and chord interval
enablement preserves the interval value and unmodeled mask bits.

## Copying and Replacement

Use the documented copy constructor or `clone()` for independent domain objects.
Object spread, `structuredClone`, and prototype copying do not preserve domain
class behavior or private state. Copy inputs must be genuine instances whose
matching construction completed successfully. Forged prototypes, descriptor
copies, and proxies around instances are rejected with `M8ValidationError`.
Supported subclasses can be copied, but their extra fields and exact subclass
type are not promised to survive.

Replacement setters accept the documented class instance, not plain options or
null unless explicitly stated. Construct options first, then assign. Owner slot
methods such as `Song.setScale` and `Chain.setRow` install and return a copy.
Validation and copying finish before installation. Invalid inputs leave the
installed state and identities unchanged; assigning the installed instance still
creates an independent copy. A retained old child remains that old object, not a
reference redirected to its replacement. Other components retain their identity
unless a documented side effect below applies.

Copies preserve unknown choices, stored outliers, hidden sends, and exact internal
storage values under the destination's compatibility rules. Fresh editing limits
still apply. Caller exceptions propagate unchanged; atomicity does not undo side
effects deliberately performed inside caller getters.

### Fixed Collections and Addressing

Owned collections retain identity and reflect successful edits and replacements.
This includes Song banks/mappings, Chain/Phrase/Table rows, Instrument modulators,
Groove steps/swing, and FM modulation values. Array indexing, length, iteration,
map, and slice remain available. Consumers cannot resize, reorder, replace slots,
or change collection prototypes directly; use the owner APIs. Dynamic indexes
still require bounds checking.

Use `slice`, spread, or `map` to take a shallow snapshot; its objects remain shared
references. Iteration follows JavaScript array semantics, observing replacements
when their slots are visited. Clones own independent collections and children.
Frozen object shapes do not prevent documented accessors from editing private state.
Read-only assignment is rejected by TypeScript and throws TypeError in strict JavaScript.

SongRow, Mixer, and MIDI input tracks have fixed numeric keys 1–8. Use
`row.tracks[1]`, for example. Other bank, row, operator, and modulator indexes are
zero-based; Chain/Phrase/Table rows use 0–15 despite hexadecimal UI row labels.
`Mixer.inputs` is a stable container with `analog` and `usb` assignments; the
container itself cannot be replaced or extended. Tracks and their slots remain
fixed while documented track properties can be edited.

### Replacement Context and Exceptions

The common copy rules apply to Song components, Mixer/input components and sends,
Effects, EQ bands, Instrument components and parameters, modulator parameters,
CustomCCs, Theme colors, rows, and FX. The following differences are significant:

| Operation | Context or side effect |
| --- | --- |
| `Song.setInstrument` | Copies a concrete instrument into slot 0–127. Clears every instrument-group MIDI mapping targeting that index, including unknown parameters and modulator targets, without compacting mappings. Same-instance, same-type, and None replacement also clear them. |
| Active instrument installation | Shares its independently copied Table with the corresponding Song slot. Installing None retains bank contents with no default instrument context. Replaced instruments detach. Ordinary parameter edits do not trigger mapping cleanup. |
| `Song.setScale` | Slots 0–15. Key and selected index stay unchanged; replacing the selected slot immediately updates `song.scale` and note display. |
| `Song.setGroove` | Slots 0–31. Copies TIC values without PPQ conversion, including entries after unset and unknown selectors. |
| `Song.setEQ` | Slots 0–127 are instrument EQs only. Global EQs, instrument EQ references, and mappings remain unchanged. |
| `Song.setChain` / `Chain.setRow` | Song slots 0–254; Chain rows 0–15. Copies numeric Phrase references without importing or remapping Phrase definitions, including rows after unset. |
| `Song.setPhrase` / `Phrase.setRow` | Song slots 0–254; Phrase rows 0–15. FX use the destination context. Numeric instrument references are not imported or remapped. Earlier row edits may change later labels without changing FX bytes. |
| `Song.setTable` | Slots 0–255. Slots 0–127 share the installed Table with the active instrument and use its default context. None slots and slots 128–255 have no default instrument. |
| `Table.setRow` / `Instrument.table` | Rows 0–15. Copies use the destination Table or Instrument context, not the source owner. Instrument table assignment updates the corresponding shared Song bank slot when installed in a Song. |
| `Song.setRow` | Rows 0–255. Preserves numeric Chain references and bookmarks. Source and destination must agree on row-color support: null is unsupported; any code, including 00 or unknown, is supported. No color is invented or discarded. |
| `Song.effects` / `Effects.modFx` | Requires exactly matching ModFX file-schema context, even for shared type codes and Songs without metadata. No implicit conversion. Delay/Reverb have no extra restriction in supported layouts. |
| `Song.mixer` / `Song.midiSettings` | No extra schema restriction in supported layouts. MIDI settings replacement leaves all mappings and their identities unchanged. MIDI input instrument references remain numeric. |
| `Instrument.filter` | Uses the destination instrument catalog. Same-instrument-type copies preserve unknown codes; cross-type copies require a known destination code, even when catalogs match. |
| `Hypersynth.parameters` | Requires the same Instrument schema layout (6.0.1 or 6.0.2). Copies preserve all chords, reserved bits, selected index, and independently stored current-interval record, including mismatches. |
| CustomCC replacement | Same-context outliers survive; cross-context copies validate the destination policy. |
| Modulator parameter replacement | Retains the actual owning instrument, modulator type, destination, and amount. |
| None / MIDIOut | None has read-only unsupported components and rejects modulator/transpose operations. None and MIDIOut have read-only null filter, amplifier, and mixer components. |

Global EQ assignment is through `Mixer.eq`, `ModFX.eq`, `Delay.eq`, and `Reverb.eq`;
bands are assigned through `EQ.lowBand`, `midBand`, and `highBand`. These accept
instances and preserve outliers independently. Instrument parameter/component
replacement does not replace the Song's instrument slot or clear its mappings.

Instrument TYPE-change and same-type file-load mapping cleanup are observed in
MIDI_REPL_A/B/C. The broader API replacement rule, table copying, and independent
ownership are API contracts, not claims that every M8 import case was observed.

## Context-Sensitive Values

### FX Commands

`FX.command` is a numeric byte or null for unset; numeric FF normalizes to null.
`FX.value` remains an integer byte 00–FF. Numeric command assignment does not
require an instrument or recognized label. Unknown non-sentinel bytes remain valid.
`FX.commandDisplay(instrument?)` renders a command label or `---`.
`FX.resolveCommand(name, instrument?)` resolves an exact label or canonical ID;
`FX.setCommand(name, instrument?)` selects it atomically without changing the
argument. Both resolver and named setter accept null; unset names resolve to null.
Named selection rejects missing context, unknown/ambiguous names, and
invalid arguments. Instrument/modulator commands use the actual Instrument and
its current modulator slots. FX retains no owner or label cache.

`Phrase.resolveFX` and `Table.resolveFX` distinguish `resolved`,
`unset`, `requires_instrument`, and `unrecognized`. Their `fxCommandDisplay` methods render
only the command; format the argument with `display.hex(fx.value)`. Display alone
cannot distinguish an unresolved command from FF unset. Container context is
conservative and does not simulate playback or transient device label caching.
See [Table and FX Editing](table-guide.md) for Phrase inference limits.

Rows own `fx1`, `fx2`, and `fx3`. Constructor inputs accept FXOptions or instances;
replacement properties accept FX instances. FXSlot is `'fx1' | 'fx2' | 'fx3'`;
numeric slot selectors are rejected. To iterate, use `[row.fx1, row.fx2, row.fx3]`.
Replacing FX preserves both bytes and uses the destination container's context.
Instrument-owned Tables use their instrument; Song-bank Tables require explicit
per-call instrument context for instrument/modulator commands. Overrides apply
only to that call, and null is not an override.

A Phrase clone retains its instrument-bank context; a Song clone binds copied
Phrases to the copied Song. Instrument clones bind owned Tables and modulators
to the new Instrument. FX_CTX_A/B/C establish byte preservation when labels
vanish, not playback semantics.

### MIDI Mappings

Mappings resolve against their owning Song. An instrument destination refers to
the instrument at its stored index, including that instrument's play mode and
modulator types; it does not refer to the instrument selected in the M8 UI.
Assign `destination` as numeric `{group, index, parameter}` together. Resolve
names using group/target resolvers and `Song.resolveMIDIMappingParameter`.
Unknown stored destinations remain readable/copyable but cannot be newly assigned.

Destination validation and duplicate checks are atomic. Another installed mapping
with the same triple is rejected; retaining an installed mapping's own triple is
valid. Channel, control, range, and mapping identity stay unchanged. Detached
mappings and standalone clones retain their Song context and check its installed
mappings, excluding only themselves by identity. Editing one does not install it.
Song clones bind their mappings to the cloned Song. Use `setMIDIMapping` and
`clearMIDIMapping` for whole-slot operations.

Channel accepts 1–16 or 17 (AL), not zero. Control accepts CC 0–127 or touch codes
128/129. Range is an independently copied immutable pair of 0–255 endpoints;
equal and reversed ranges are permitted. Editing one field preserves unrelated
outliers and unknown destinations.

### Grooves and Chords

Groove contains sixteen step tick counts (0–254 or null for unset), not derived
swing inputs. Eight swing percentages correspond to sequential pairs 00–01,
02–03, through 0E–0F; undisplayed percentages are null. `setStep` edits only the
chosen step and recomputes swing. `ppq` is read-only and undefined for unknown
stored selectors, which survive reading, copying, and step edits.

`setPPQ` accepts 24, 48, 96, or 192 and applies successive supported transitions.
Increasing doubles counts and makes results above 254 unset; decreasing halves
with ties rounded to even. Zero and unset are preserved, all sixteen entries are
processed, and intermediate rounding/overflow is retained. Same-target calls are
no-ops; unknown source PPQ or invalid targets reject atomically. Ordinary increases
through 192, sampled 48-to-24 rounding, and sampled 24-to-48 overflow are verified
on 6.6.3C. Other resolution/firmware behavior is inferred; successive transitions
are the explicit API contract.

Hypersynth authoring takes sixteen chords and a valid currentChordIndex, deriving
the current-interval record. Reads and copies retain the bank and stored current
record independently, even when inconsistent. Chord edits and selection use the
existing synchronization rules; copied callbacks belong to the new owner.
ScaleInterval has an enabled tuning offset; ChordInterval has an enabled byte
`value`. They share API conventions, not numeric semantics.

## Units, Labels, and Visibility

Use shared `display.hex`, `display.decimal`, and boolean formatting for generic
text; use EnumValue labels for named choices. Domain-specific getters add units,
sentinels, or context, such as `Scale.tuneDisplay` and
`ScaleInterval.offsetDisplay` / `enabledDisplay`. Numeric controls need no generic
display snapshot. Compose paired Effects text from individual fields; DECAY and
SHIMMER remain separate values. No physical time-unit conversion is implied.

| Value | Authoring and presentation contract |
| --- | --- |
| `Scale.tune` | Absolute Hz, 420–460 in 0.01 increments; tuneDisplay has two decimal places. Original stored offset precision survives unrelated edits and copies; explicit tune assignment replaces it. |
| `ScaleInterval.offset` | -24 through +24 semitones in 0.01 increments. Stored hundredths remain internal. |
| EQBand | Gain -40 through 40 in hundredths; integer frequency 20–15000 Hz; integer Q 1–99. UI edit increments do not restrict gain to quarters or frequency to even integers. |
| Sampler | SLICE 0–128; sliceLabel supplies decimal text such as `(128)` and is null for unverified outliers. modeAmount is interpreted by playMode, with modeAmountLabel describing its role. |
| FM / Tracking | Operator ratio and ratioFine are decimal 0–99. Tracking lowestValue/highestValue are 0–127 with no imposed ordering rule. |
| Sequencing | Chain TSP and required Table N are 00–FF. Phrase/Table volume is 00–7F or null. Phrase notes are C-1 through G-B (00–7F), note-off (80), or null for unset (stored FF); unknown codes are read/copy only. |
| Mixer | mix is the stored MIX control; OUTPUT VOL is a separate device control. Track volume and sends use 00–FF. |
| Analog / USB | Analog volume is 00–FE; dualMonoVolume also accepts null. USB is 00–FF, never unset. Stored analog FF survives copying; dual-mono FF means null. |
| ModFX | Known type codes depend on Song schema: 0–2 for 6.5.0, 0–3 for 6.6.2. Schema context survives edits and copies. |
| MIDI settings | Input track channel 0–16 displays zero as 00; instrument is 00–7F. Recording and Song-row cue channels use 0–16; zero-as-OFF remains inferred with no added label. controlMapChannel has known codes 0–17 (OFF, 1–16, ALL). |

Numeric field limits are documented on each class. A byte's capacity alone is not
evidence of its M8 authoring limit. Preserved outliers are not normalized by edits
to other fields.

`AnalogInputParameters.dualMonoSendsVisible` derives from dualMonoVolume: null
hides the column, while zero shows it. Sends remain accessible, editable, and
replaceable while hidden; disabling dual mono never clears them.

SongRow track bookmarks belong to the individual tracks and can coexist with
unset Chain references. `bookmarkColor` is the separate row bookmark: assign a
known numeric choice or matching EnumValue, with 00 clearing it. Null denotes
unsupported layouts, which reject assignment. Use `resolveBookmarkColor` for
lookup; row bookmarks do not have enable/disable methods.

Color exposes numeric RGB channels and a frozen derived HSV snapshot.
`setHSV({h, s, v})` validates all byte channels before atomically replacing RGB.
Quantization may change the resulting HSV triple. Format individual RGB channels
with display.hex; HSVValues is a conversion/result shape, not constructor options.

## Metadata and Schema Versions

FileMetadata describes source provenance, not a write target. compatibleFirmware
lists registered compatible targets, not the firmware that necessarily created
the file. File schema version and firmware version are distinct. Readers route
by the file header without conversion or nearest-version guessing.

`findSchemaVersion(m8Version, kind)` consults the generated registry. It accepts
`major.minor.patch` or `major.minor.x` and instrument/song/scale/theme. Exact
versions resolve through the registered minor range; this does not establish
that every patch was tested. Letter suffixes, leading zeros, whitespace, major-only
ranges, `latest`, and unsupported ranges are rejected.

```js
const {findSchemaVersion} = require('./dist/src');
const instrumentSchema = findSchemaVersion('6.5.2', 'instrument'); // 6.0.1
const songSchema = findSchemaVersion('6.6.x', 'song'); // 6.6.2
```

Public constructors accept schema selection separately from authoring options, not
source metadata. See [Schema Context](schema-context-guide.md). Readers attach
provenance internally. Copies retain schema context; clone() also retains source
metadata and unknown bytes.

Metadata and its firmware lists and source records are frozen. Each
`source.bytes` access returns a fresh copy of original bytes, never serialized
edits. InstrumentMetadata contains only original schema version and record bytes,
for both standalone and embedded instruments. Those bytes exclude the standalone
header and table. New instruments have empty metadata. Internal hydration validates
metadata snapshots independently and preserves caller exceptions.

## Readers and Errors

Use readM8 or a typed reader for domain objects; parseM8 exposes schema-level
records and independent input bytes. Kaitai schemas govern binary layouts and
structural validation. Authoring limits do not silently become file constraints.
A schema-decodable value need not be representable by the domain API: for example,
f4 encodings of NaN/infinity can parse but cannot become domain tuning or tempo.
These are synthetic boundary cases, not device defaults or unset values.

All six byte entry points require a real Uint8Array, including Node Buffer,
subviews, and cross-realm byte arrays. Only the supplied view is copied. Arrays,
raw ArrayBuffers, other typed arrays, forged instances, and proxies are not
coerced. Wrap an ArrayBuffer explicitly with `new Uint8Array(buffer)`.

| Failure | Result |
| --- | --- |
| Wrong reader argument type | M8ValidationError at the function's input path. |
| Malformed/truncated or unreadable detached bytes | M8ReadError with INVALID_FILE and underlying cause. |
| Domain adaptation validation failure | M8ReadError with INVALID_FILE and the original M8ValidationError as cause; this does not imply Kaitai rejected the structure. |
| Unsupported Instrument tag | UNSUPPORTED_FORMAT. Routing retains unsupported, ambiguous, trailing-byte, and wrong-file-kind categories. |
| Unrelated native adapter/caller exception | Propagates unchanged rather than being blanket-wrapped as invalid input. |
| Detached metadata bytes | M8ValidationError with the native copy failure as cause; metadata uses reader byte identity rules but a different error boundary. |

### Validation Paths and Causes

M8ValidationError exposes context, path, code, and expected. `path` is a frozen,
independently copied `readonly (string | number)[]`. Context identifies the public
type or operation. Literal property names remain strings, numeric indices remain
numbers, and track keys keep the 1–8 convention. Empty paths identify the root.
Symbol-key failures use String(symbol) for diagnosis, not a traversable property.

Constructor paths describe supplied options; setter paths describe the receiving
object; method-argument paths describe named arguments. Invalid indices identify
the operation and `['index']`; after validating the index, invalid replacement
content identifies the destination, such as Song / `['scales', 0]`. A rejected
value need not exist on the unchanged receiver.

Nested validation rebases the child path under its public owner, preserving the
original error and subsequent levels through standard cause. Enum setters report
the assigned property; direct resolver calls report the resolver operation.
Caller getter/iterator exceptions, including non-Error values, propagate unchanged.
`message` and `expected` are human-readable guidance, not strings to parse for
machine-readable bounds. Error paths provide the structured location.

### Diagnostic Constructors and Formatting Errors

M8ValidationError requires string context/expected and an array path of strings
or nonnegative safe integers. Empty strings and empty paths are valid. It captures
the path once through its iterator, validates and freezes that independent copy;
sparse or invalid segments are rejected.

M8ReadError requires a string message and a documented code: INVALID_FILE,
UNSUPPORTED_FORMAT, AMBIGUOUS_FORMAT, TRAILING_BYTES, or WRONG_FILE_KIND. Both
error constructors accept omitted options or a non-null, non-array object.
Native Error installs cause, including inherited cause, reading its getter once.
Any cause value is retained by identity; extra options keys are ignored.
Invalid diagnostic-constructor inputs throw native TypeError to avoid recursive
validation errors. Caller getter/iterator exceptions propagate unchanged.

Generic display.hex/decimal widths are positive safe-integer minimum widths;
values are never truncated. If padding exceeds runtime string capacity, its
RangeError becomes M8ValidationError at the helper's `['width']` path with cause.
There is no portable hardcoded capacity; other exceptions are not reclassified.

## Package Access

Use the package root for CommonJS, ESM, and TypeScript imports, including display
and parseM8. Adapters, generated parsers, and package.json are not supported
subpaths. The exports map defines the supported API, not a filesystem security
boundary. NodeNext declaration resolution enforces it; legacy resolution modes
that ignore exports are not covered. Consuming a built package does not require
the sibling schema checkout or compiler used to build it.

## Schema Context

Version-sensitive constructors require an explicit schema or firmware selection.
Copies retain their context; owned options inherit it, and incompatible instances
are rejected atomically. Context is separate from source provenance. See
[Schema Context](schema-context-guide.md) for selection, composition, and extension rules.

## Scale Output

writeScale returns independent standalone file bytes from a genuine Scale using
its immutable schema context. It performs no filesystem I/O or conversion.
Private encoding preservation survives content copies even when provenance is
omitted. Public source bytes remain original input. See [Scale Output](scale-guide.md#encode-a-scale-file)
for defaults, name padding, stored outliers, and validation.

## Theme Output

writeTheme returns independent standalone file bytes using the Theme's immutable
schema context. It shares the Scale writer's validation, no-I/O, no-conversion,
and provenance rules. It serializes RGB directly, without reapplying HSV or
normalizing colors. Private encoding survives copies that omit metadata.
See [Theme Output](theme-guide.md#encode-a-theme-file) for construction and evidence.

## Instrument Output

writeInstrument currently supports Sampler, Wavsynth, Macrosynth, FMSynth, Hypersynth, External, MIDI Out and None in schemas 6.0.1 and 6.0.2. It uses
the object's schema context, returns independent bytes and leaves the object,
Song ownership, and provenance unchanged. There is no target-version override or conversion.

Private original record/header encodings survive constructors and clones
independently of metadata. Unchanged name padding and sample-path trailing bytes
are preserved. Edited text uses ASCII and zero padding. Sample-path encoding
belongs to SamplerParameters; unused modulator payload bytes follow the copied
parameter object. Fresh modulation payloads use fixture-observed FF for unused
bytes. Stored outliers are preserved; this does not relax authoring validation.

New records use reviewed schema/type-specific SAM_DEFAULT, WAV_DEFAULT, MAC_DEFAULT, FM_DEFAULT, HYP_DEFAULT, EXT_DEFAULT, MID_DEFAULT or NONE_DEFAULT hidden bytes. Fresh
constructors and setters reproduce default, parameter, Table and modulation
fixtures byte-for-byte. Programmatic tests cover embedded export, copying,
unknown bytes and isolated edits; no new on-device reload is claimed.

Hypersynth output preserves the private current-chord record and chord bank
separately, including mismatches, unrecognized selected indices and unused mask
bits. The writer does not synchronize them. Existing chord-edit APIs perform
only their documented synchronization. SHAPE is written only for schema 6.0.2;
the corresponding unknown byte remains untouched in 6.0.1.

None output preserves hidden general fields and the unknown body. A loaded
standalone None also retains its Table bytes privately through copies and
clones, although `table` remains null. New None objects use reviewed default
bytes; embedded None exports use a default standalone Table without associating
any Song Table. The historical NONE_TABLE artifact tests preservation only,
not device editability.

Song construction uses its Table bank as the source of shared contents, including
when instrument inputs contain different Tables. Song copying/cloning preserves
this internal alias while independently copying the entire owned graph.

## Song Directory

New Songs default to `/Songs/`; an explicitly empty path stays empty. Directory
assignment accepts ASCII without embedded nulls up to the schema field capacity
minus one terminator byte (127 bytes in supported layouts). No slash normalization
or filesystem operation occurs. Loaded directory encodings survive copies and
clones independently of metadata, including post-terminator bytes. `writeSong` accepts loaded and newly constructed Songs, including copies/clones. Fresh or changed directory output uses ASCII,
null termination and zero-filled remaining capacity; unchanged original values
retain exact original bytes. Zero-filled capacity is an authoring policy, not a
verified device-save pattern.

## Nullable Enum Choices

PhraseRow.note, FMSynthOperatorParameters.modA/modB and
TriggerEnvelopeParameters.source return an EnumValue or null. Their numeric
setters/constructor inputs accept null, and their resolvers additionally accept
canonical IDs and exact labels. The stored unset codes (FF for notes/TRIG source,
00 for FM modulation) and their catalog unset names normalize to null. Resolvers
retain unknown non-sentinel numeric codes for inspection; authoring rejects them.
Reading and copying preserve unknown codes without converting them to unset.

Note-off 80 remains a named value. TRIG ENV source 00 still means instrument 00.
Use `resolveNote(name)?.value ?? null` (and the corresponding source/modulation
resolver) when assigning a resolved choice. Undefined is not an explicit clear.
Constructor defaults supply omitted controls; null remains the explicit unset value.

JSON/YAML uses these same validation and copying rules; see
[JSON and YAML Files](file-format-guide.md) for preservation and text errors.
