# Historical reader README — archived 2026-11-19

This is the complete README before the current usage-guide reconciliation.
It preserves fixture findings, former APIs and the development sequence. Examples
below are historical and may use removed exports; do not use them as current API
instructions. See the [current README](../../README.md) and [guides](../README.md).
Relative links were adjusted for this archive location; observations are unchanged.

---

# M8 TypeScript reader proof of concept

Current status (2026-11-19): see the [Song editing coverage audit](../../docs/song-editing-audit.md).
The reviewed in-memory editing API, constructor/replacement conventions and
error-contract follow-ups are complete. Documentation status reconciliation is
active; a later pass will reconcile historical examples and guide prose, then
review generated API organization. Earlier chronological notes are history, not
an outstanding-work list. Writing and device save/reload validation remain deferred.

A private reader and editable in-memory domain API prototype for a future
language-specific M8 library. This is an implementation experiment, not the final
replacement API for m8-js.
Canonical schemas and fixture evidence remain in m8-lib.

## Run

Requires Node.js 22+, Kaitai Struct compiler **0.11**, and a sibling `m8-lib`
checkout at the revision recorded in `scripts/source.cjs` with its dependencies
installed. Set `M8_SCHEMA_ROOT` to use a different checkout location.

```sh
npm ci
npm run verify
```

Generation verifies the base revision and the exact reviewed schemas, tools, and binary-fixture snapshot in `scripts/source-snapshot.json`. Screenshot and research metadata
additions do not affect that check.
It generates JavaScript readers using Kaitai and TypeScript interfaces from the
same schemas. `generated/` and `dist/` are disposable; never edit them by hand.
The declaration generator supports the pinned schema subset, not arbitrary
Kaitai schemas. It uses the pinned repository's schema-resolution tooling.

## Read a file

```ts
import { readSong, readInstrument, readScale, readTheme, readM8,
  Song, Sampler, Scale } from './src';

const song = readSong(songBytes);
const instrument = song.instruments[0];
if (instrument instanceof Sampler) console.log(instrument.parameters.samplePath);

const file = readM8(bytes); // Uint8Array, including Node Buffer
if (file instanceof Scale) console.log(file.tune);
if (file instanceof Song) console.log(file.tempo);
console.log(file.metadata.schemaVersion); // Instrument record version or other file-header version
const originalBytes = file.metadata.source?.bytes; // Fresh defensive copy
```

The readers return class instances. `readInstrument` returns `AnyInstrument`,
the union of the eight concrete instrument classes, all extending `Instrument`.
`readM8` returns `M8File`, the union of Song, those instrument classes, Scale and
Theme. JavaScript `instanceof` checks also narrow TypeScript types. Instrument
`type` remains useful for switching across its variants. Song, Scale and Theme file `kind` belongs
only to their metadata; InstrumentMetadata omits the redundant kind. Typed readers reject other file kinds with
`M8ReadError.code === 'WRONG_FILE_KIND'`.

Nested domain objects are classes too: modulators, tables, rows, FX slots,
phrases, chains, grooves, MIDI settings and mappings, Mixer, Effects,
EQs, scale intervals and Theme colors. Song-wide settings such as name, tempo,
transpose, scale selection and MIDI settings live directly on Song. There is no
Project class or song.project wrapper in the domain API.

`song.eqs` is the readonly array of 128 instrument EQs (indices 00–7F).
Global EQs belong to their owners: `song.mixer.eq`, `song.effects.modFx.eq`,
`song.effects.delay.eq`, and `song.effects.reverb.eq`. All are `EQ` instances;
there is no EQBank wrapper. Instrument eqIndex continues to reference song.eqs. Each `ScaleInterval` in scale.intervals contains its enabled state
and tuning offset; it is not a sequencer note event. Class names capitalize
acronyms (FMSynth, MIDIOut, LFO, FX, EQ, AHDEnvelope and ADSREnvelope). Small named values, settings and display
records remain immutable records; collections remain readonly arrays.

Public properties are readonly except the validated Scale and ScaleInterval setters below.
Object shapes and collections remain frozen at runtime.
Constructor inputs are copied. Every byte-array property returns a fresh mutable
Uint8Array copy; editing its contents, buffer or subarray cannot change the
object. Parser objects do not escape through the public domain graph.

`FileMetadata` on Song, Scale and Theme records the original file-header version,
matching registered firmware targets and original complete file bytes.
`InstrumentMetadata` instead contains only the instrument record's schema version
and original record bytes, for both standalone and embedded instruments. It has
no kind or compatibleFirmware fields. Source bytes are defensive copies and
never serialized edits. Standalone headers and the separately stored table are
not part of an instrument record; use `parseM8` for complete original Instrument
file bytes. Embedded Scales still have no standalone file source.

New instruments have empty metadata. Readers attach it internally, and clone()
preserves it independently. Constructing from values does not infer provenance.
No firmware selection or conversion occurs.

## Constructing an object

```ts
const loaded = readSong(bytes);
const created = new Song(loaded);
created.metadata.source; // undefined: readable content does not imply provenance
created.metadata.schemaVersion; // undefined
created.metadata.compatibleFirmware; // []
```

Scale and ScaleInterval constructors accept editable options with defaults. Other
constructors currently accept complete readable values. Instrument constructors
do not accept source metadata; readers attach it internally. Other file constructors
retain their existing optional metadata arguments. Concrete instrument/modulator constructors set their own type.
Constructors enforce schema-backed collection lengths and numeric storage
limits, and validate element/variant shapes in JavaScript too. Wrong sizes,
sparse arrays, incompatible values, fractions in integer fields, overflows,
NaN and infinity throw `M8ValidationError` with `code`, `path` and `expected`.
For example, `new Song({...loaded, eqs: []})` fails at `Song.eqs` rather than
creating an invalid frozen Song. Plain child records are accepted when valid.

Bounds come from generated Kaitai constraints, with explicit bindings for renamed
and converted public fields. Runtime shape checks are generated from constructor
types; generated files are disposable. Unknown enum codes remain representable
where the model preserves them and their stored widths allow them. UI-only
restrictions are not guessed. Core derived values such as gain/hundredths are
checked for consistency; this is not a complete musical-validity or playback check.

New objects have no source bytes unless explicitly supplied. Scale/ScaleInterval authoring and editing are implemented; broader object creation and
editing remain future capabilities.
Future setters and replacements should reuse validation, enforce fixed sizes,
and apply changes atomically while recomputing derived values. Current freezing
is a reader-stage constraint. Default-file construction, editing beyond Scale/ScaleInterval, and serialization
remain future work, including preservation of unknown bytes during writes.

`M8ReadError.code` also distinguishes malformed/truncated files, unsupported
formats, ambiguous layouts, and trailing bytes. Parser errors retain their
`cause`. Header-based parsing and rejection behavior are unchanged.

## Explicit low-level API and migration

The old parsing behavior is now `parseM8(bytes): ParsedM8File`. It returns the
schema wrapper with `kind`, `schemaVersion`, `compatibleFirmware`, `data`, and
`bytes`. It is a low-level research API: its parser objects and arrays are
mutable at runtime, include Kaitai internals, and have no deep-immutability
promise. Original bytes are separately preserved. It does not perform editing
or serialization.

The `*View(parsed)` snapshot adapters and specialized snapshot types are now
internal. The historical adapter examples below document regression behavior,
not supported package-root imports. Ordinary callers use domain readers/classes;
low-level callers use `parseM8`. `M8File` is the domain union and `ParsedM8File` is
the schema wrapper. Adapters retain raw records internally.

See [the completed export audit](../../docs/public-export-audit.md) for removed exports
and [the prioritized API cleanup backlog](../../docs/api-cleanup-backlog.md) for pending
hydration, EQ-index, package-boundary and documentation work.

## Verification and next steps

Checks cover every committed fixture in both firmware ranges, input buffer views
and ownership, embedded Hypersynth/Scale values, malformed headers, unsupported
instrument types, truncation, trailing bytes, and TypeScript narrowing.
The m8-lib verification suite remains the detailed schema regression suite.

Future work should refine an intuitive API around real usage: useful names,
discoverable collections, contextual enum values, and straightforward access to
instrument-specific parameters. Generated details should stay behind that API.
Writing is a later slice: first unchanged byte-for-byte round trips, then edits
that preserve unknown bytes, then creating files once defaults are understood.
No compatibility with the historical m8-js API is promised by this prototype.

## Hypersynth view

```ts
import {parseM8} from './src';
import {hypersynthView} from './src/hypersynth'; // Internal regression adapter.
const file = parseM8(bytes);
const instrument = hypersynthView(file);
instrument.name;                 // HYP_EMB_B
instrument.parameters.shape?.id;   // sine_organ
instrument.parameters.shape?.label; // SINE ORGAN
instrument.parameters.shape?.value; // 11
instrument.parameters.shift;       // 128
instrument.filter.type.id;       // off
for (const mod of instrument.modulators) {
  if (mod.type === 'lfo') {
    console.log(mod.parameters.oscillator.label, mod.parameters.frequency);
  }
}
```

Try both screenshot-backed fixtures:

```sh
npm run example:hypersynth
```

This first view accepts standalone Hypersynth Instruments in formats 6.0.1 and
6.0.2. The Sampler view below supports those same formats. The remaining instrument views and initial Song instrument collection are
described below. Shared internal modulation construction already handles
all seven instrument contexts.
The older format exposes `parameters.shape` as undefined because it has no stored
Shape field. The current chord and persistent chord collection remain separate.
Shared controls appear under `filter`, `amplifier`, `mixer`, and `modulators`.
Each modulator has common `type`, `destination`, and `amount` fields plus its
own typed `parameters`. All six schema modulation variants are handled; the new
screenshots specifically corroborate AHD and LFO baseline values.

Enum-valued settings are immutable plain objects with read-only properties:

```ts
const shape = instrument.parameters.shape;
if (shape?.known) {
  console.log(shape.id, shape.label, shape.value);
  // "sine_organ", "SINE ORGAN", 11
} else if (shape) {
  console.log(shape.value); // Original unknown code; id and label are undefined
}
```

Identifiers, labels, and numeric codes come from the pinned schemas. Known
values have `known: true`; unknown values have `known: false`, preserve their
numeric code, and have undefined `id` and `label`. Each object is frozen at
runtime as well as readonly in TypeScript. Code and label literal types are
correlated with the identifier. Older formats still have undefined Shape.

The pattern covers Shape, filter type, limiter, modulation destination, LFO
oscillator/trigger, and tracking source in the Hypersynth view. Context is
resolved internally, including excluding Wavsynth-only filters. There is no
public catalog-selection or label-lookup helper to use. Structural discriminators
`instrument.type` and `modulator.type` remain string literals for narrowing;
ordinary numeric controls remain numbers. The raw parser still exposes numeric
codes. Readable Instrument tables are described below.

Transpose remains boolean for its known values, with an explicit
`{ kind: 'unknown', value: number }` for unrecognized codes. EQ uses numeric
indices, null for its sentinel, and the same unknown representation for
unrecognized codes. These are not schema enum fields. Numeric controls have no
invented time, frequency, percentage, or gain conversions.

Names are interpreted as ASCII up to the first null byte. A non-ASCII byte before
that terminator produces a null display name; raw name bytes remain available.
This is a deliberately bounded text policy, not a claim that all M8 names are
ASCII. Scale names, loaded slots, and tempo are not fabricated from Instruments.

`instrument.raw` exposes the original parsed record; `instrument.table` exposes
the readable table. The original raw table remains at `file.data.table`. Original file bytes remain in `file.bytes`. The readable
values are a snapshot, not a live editing facade. Enum objects are frozen;
the overall view and raw data are not deeply frozen. Mutating a view is not a supported edit or serialization operation.

The screenshot-derived checks cover A/B names and shapes, all main-page values,
and unchanged modulation values. Additional synthetic payload checks cover the
adapter's six modulation branches and unknown handling; they do not establish
new device semantics. Type checks verify modulation narrowing and removal of
the firmware argument, enum property immutability, and known/unknown narrowing. No writing or conversion is implemented.

## Shared enum contract

Every readable setting backed by a numeric enum uses `EnumValue`. This convention
applies across instrument and file types, including future FX, Song, and other
instrument views. Use the shared constructor internally with the field's schema
catalog and context; do not create independent label maps or enum object shapes.
Structural discriminators remain strings. Numeric controls, booleans, references,
and sentinels without enum catalogs keep their documented natural types.

UI consumers can accept the shared type without knowing a schema catalog:

```ts
import type { EnumValue } from './src';
function displayEnum(value: EnumValue): string {
  return value.known ? value.label : `Unknown (${value.value})`;
}
```

Field-specific types retain their literal identifier/label/code relationships.
The catalog-independent type is for generic consumers, not for validating edits.
No write API is implied.

Contract tests walk the pinned schemas and check every generated catalog entry
against its source code, identifier, and label, plus unknown-code preservation,
immutability, and isolation between catalogs sharing numeric codes. These checks
cover catalog infrastructure for all registered schema targets. They do not mean
that readable views for every file/instrument type have been implemented.

Current coverage: every enum-valued setting in the Hypersynth and Sampler views uses this
contract, including table command values. Their `raw` members still expose raw
schema data. Table commands use saved Instrument/modulation context; runtime
playback simulation and additional readable views remain future work.

## Instrument-owned modulators

Modulators are constructed inside the Instrument adapter and accessed through
`instrument.modulators`:

```ts
import {parseM8} from './src';
import {hypersynthView} from './src/hypersynth'; // Internal regression adapter.
const instrument = hypersynthView(parseM8(bytes));
for (const modulator of instrument.modulators) {
  console.log(modulator.destination.label);
  if (modulator.type === 'lfo') {
    console.log(modulator.parameters.oscillator.label);
  }
}
```

There is no public `modulationView` function. Internally,
`createModulator(parsedSlot, ownerContext)` accepts a typed parsed modulation
record and the owning instrument's type and file-format version. It neither
accepts a file container nor reads bytes. The Instrument adapter creates the
owner context from the parsed instrument it has validated, then constructs its
modulators with that context. Callers do not select a destination catalog.

The minimal owner context avoids circular parent references. This read-only
slice resolves enum objects at construction time; it does not implement live
reparenting, instrument-type changes, or destination setters. Future editing
must validate changes against the owner and define any instrument-type conversion
policy explicitly. A mutation of raw objects is not a supported edit operation.

Known destinations retain the shared frozen `{ known, id, label, value }`
structure, with instrument-specific TypeScript identifiers. A code absent from
the owning catalog remains unknown even if another instrument recognizes it.
Code 3 identifies SHIFT for Hypersynth, LOOP ST for Sampler, and CCC for MIDI Out.

Internal construction supports all seven instrument contexts in formats 6.0.1
and 6.0.2. NONE has no modulation records and is not an accepted owner context.
New formats require reviewing catalog bindings rather than assuming reuse.
The instrument views and initial Song collection reuse this construction. Readable tables use saved owner context as described below.

Tests cover every committed Instrument's modulation records, all 16 destination
nibbles per instrument context, unsupported owners, and constructing from a
standalone parsed slot without file/byte/parent access. Public API tests verify
that the whole-file helper and internal constructor are not package exports.
Synthetic nibble changes test routing, not new device semantics.

## Sampler view

```ts
import {parseM8} from './src';
import {samplerView} from './src/sampler'; // Internal regression adapter.
const instrument = samplerView(parseM8(bytes));
instrument.parameters.samplePath;    // /Samples/Kick.wav
instrument.parameters.playMode.label; // OSC PP for SAM_PARAMS
instrument.parameters.modeAmount;     // Stored numeric value, without unit conversion
instrument.parameters.loopStart;
instrument.modulators[0]?.destination.label; // Resolved with Sampler context
```

`samplerView` accepts parsed standalone Sampler Instruments in formats 6.0.1
and 6.0.2. It exposes common controls in the same groups as Hypersynth. Its
`parameters` contains `modeAmount`, `playMode`, `slice`, `start`, `loopStart`,
`length`, `degrade`, and `samplePath`. `playMode` uses the shared immutable enum
contract. The mode-dependent control remains `modeAmount`: the schema describes
its display as detune, steps, or BPM. `parameters.modeAmountLabel` supplies the label: DETUNE for PLAY 00–08, STEPS for 09–0B, and BPM for 0C–0E,
while display.hex(parameters.modeAmount) provides hex formatting. An unknown play
mode has a null label and retains the stored numeric value. Numeric `parameters.modeAmount` is unchanged; no
physical-unit conversion is implied. Standalone and embedded Samplers share this view.

The sample path uses the schema-decoded string unchanged, including the empty
string for the baseline. No filesystem lookup or path normalization occurs.
Stored path trailing bytes remain in `instrument.raw.body.samplePath.trailing`;
full original bytes remain in `file.bytes`. Unknown enum codes remain explicit.
Modulators are constructed from parsed records with Sampler ownership; code 3
resolves to `loop_start` / `LOOP ST`.

Tests check both firmware baseline fixtures, the three recorded parameter-change
fixtures, and the modulation fixture. Synthetic checks exercise unknown codes,
contextual destinations, and preservation of nonzero bytes after the path terminator;
they are adapter regression checks, not new device evidence. No new screenshots
or binary fixtures were required. Song embedding now reuses the adapter through songView; readable
table/FX handling is described below.

## Trigger envelope source

Trigger `modulator.parameters.source` uses the same immutable enum-value object
as other labelled controls. It adds no reference-kind or index properties:

```ts
if (modulator.type === 'trig_env') {
  modulator.parameters.source.id;    // track_8
  modulator.parameters.source.label; // TRACK 8
  modulator.parameters.source.value; // 135 (0x87)
}
```

Instrument references `00..7F` have IDs `instrument_00` through `instrument_7f`
and hexadecimal labels `00` through `7F`. Tracks `80..87` have IDs `track_1`
through `track_8` and labels `TRACK 1` through `TRACK 8`. `FF` is `unset` / `--`.
The existing `known` discriminator is retained consistently across enum fields;
unrecognized bytes `88..FE` have `known: false` and preserve their raw value.
No Song object is required and no reference is automatically resolved.

The source fingerprint verifies the reviewed schema snapshot at the pinned
commit while rejecting further source drift. Generated provenance includes
both the base commit and snapshot digest. Screenshot/research metadata is
outside the fingerprint.

## Domain FX editing and resolution

For domain objects returned by readInstrument/readSong, FX.command and FX.value
are editable numeric bytes. Use Table.resolveFX(row, slot, instrument?) or
Phrase.resolveFX(row, slot, instrument?) for named command information. The result
is resolved (with command), requires_instrument (with value), or unrecognized
(with value). These are name-resolution results, not byte-validity verdicts.
FX.commandDisplay(instrument?) returns only the label or ---.
Phrase.fxCommandDisplay/Table.fxCommandDisplay delegate using container context.
Format arguments separately with display.hex(fx.value). FX.resolveCommand(name,
instrument?) performs static named lookup; fx.setCommand(name, instrument?)
selects a name atomically, preserving its numeric argument. No FX object retains an instrument or a cached label. An optional
active Instrument overrides container editing context for one call; null is
invalid. See [Table and FX editing](../../docs/table-guide.md) for Phrase inference
limits, copying and validation. Playback simulation is not implemented. The legacy view sections below describe their older snapshot API.

## Readable Instrument tables and FX

```ts
import {parseM8} from './src';
import {samplerView} from './src/sampler'; // Internal regression adapter.
const file = parseM8(bytes); // For example, SAM_TABLE.m8i
const instrument = samplerView(file);
const row = instrument.table.rows[1]!;
row.transpose;          // 254: stored byte; no signed conversion inferred
row.volume;             // 126; null represents the stored FF unset sentinel
row.fx[0]!.command.id;   // play
row.fx[0]!.command.label; // PLY
row.fx[0]!.command.value; // 131 (83 hex): command code
row.fx[0]!.value;         // 17 (11 hex): original numeric argument
```

Sampler, Hypersynth, and Wavsynth views expose sixteen rows with three FX slots each.
Each FX command uses the shared immutable enum-value contract. Every FX argument
is a numeric byte, including DJT, PLY, OSC, FIL/FLT, LIM, unknown commands, and
unset commands. Parameter labels belong to instrument settings and modulation
destinations, not FX arguments. The FX UI pairs its command name with the hex
argument; help text and execution semantics do not change that representation.
Raw table values
remain available through `file.data.table`; original file bytes remain in
`file.bytes`. The readable table is a snapshot with readonly TypeScript fields,
not a live editor or a deeply frozen object graph.

The internal adapter receives the parsed table, owner type and file format,
and parsed modulation slots. Shared Sequencer/Mixer & Effects commands use the
schema catalog; Current Instrument commands use the owner's catalog. Modulation
commands use the targeted slot's saved modulation type. Their schema-derived
IDs describe the slot and parameter position (for example `mod_1_parameter_1`);
the label is contextual (`EA1`, `LA1`, or `TA1`). Prefixes and slot encoding are
generated from canonical schema metadata, not maintained as a second label map.
Missing modulation context and unrecognized codes remain unknown.

This adapter describes the saved owner state. It does not execute table commands,
follow jumps, resolve an INS target in a Song, or simulate changes to modulation
types during playback. Labels must not be interpreted as a prediction of context
after such commands. Arguments are not interpreted as enums, references, or units. These boundaries keep the current table view useful
without claiming playback or import behavior.

Verification covers SAM_TABLE's recorded rows/labels, both supported Instrument
formats, all command bytes in Sampler/Hypersynth contexts, all modulation FX
positions for six types, unknown context, snapshot behavior, and readonly types.
Synthetic cases test resolution logic, not device semantics. The SAM_TABLE M8
Table-page screenshot comparison is complete: all 16 rows and named commands
match on 6.6.3C (original fixture saved on 6.5.2C). M8 displays unset command FF
as `---`; the shared FX enum label now matches. Non-FX unset labels remain `--`.
See `m8-lib/docs/research/6.6.x_SAMPLER_PAGE_REVIEW.md` for the saved capture,
full comparison, and evidence limits. This capture covers Current Instrument
commands, not every supported command group or playback behavior.


## Wavsynth view

```ts
import {parseM8} from './src';
import {wavsynthView} from './src/wavsynth'; // Internal regression adapter.
const instrument = wavsynthView(parseM8(bytes));
instrument.parameters.shape.label; // WT-VOX:VOXSYNTH for WAV_PARAMS
instrument.parameters.size;        // 255
instrument.filter.type.label;    // WAV BS
instrument.modulators[0]!.destination;
instrument.table.rows[0]!.fx;
```

`wavsynthView` accepts a parsed standalone Wavsynth Instrument in format 6.0.1
or 6.0.2. It exposes `parameters` (shape, size, mult, warp, scan), `filter`,
`amplifier`, `mixer`, owner-contextual `modulators`, and `table`, alongside the
same common fields and raw instrument access used by the other views. Shape,
filter, limit, modulation choices, and FX commands use schema-generated enum
values. Wavsynth includes all twelve shared filter types. All FX arguments
remain numeric; contextual command labels are preserved.


Checks cover both baseline formats, WAV_PARAMS, WAV_MODS_A/B, WAV_TABLE,
all shape/filter bytes, destination nibbles, command bytes, retained bytes,
immutable enums, and TypeScript types. Synthetic cases check adapter behavior,
not device semantics. The 6.6.3C main-page capture matches after adding the wavetable WT- label
prefix. WAV_MODS_A/B and WAV_TABLE captures also match all displayed fields.
The planned static Wavsynth screen review is complete; playback semantics
and exhaustive device-value coverage remain outside this review.
The view preserves the stored EQ assignment; it does not simulate loading an
Instrument into a Song or resolve a Song's EQ definitions.

Reusable decisions and evidence are indexed in the sibling
[m8-lib implementation guide](../../../m8-lib/docs/LIBRARY_IMPLEMENTATION.md).


## Macrosynth view

`macrosynthView(parseM8(bytes))` exposes `parameters.shape` as an immutable enum,
plus numeric `timbre`, `color`, `degrade`, and `redux`. Common fields, filter,
amplifier, mixer, owner-contextual modulators, and tables follow the existing
Instrument views. Filters are limited to the shared 00..07 catalog; other codes
remain unknown. FX command labels use the Macrosynth catalog, and all FX
arguments remain numeric bytes.

Existing MAC_DEFAULT fixtures cover both Instrument formats. MAC_PARAMS,
MAC_MODS_A/B, and MAC_TABLE provide stored-value checks. Synthetic checks cover
shape/filter domains and contextual destination/command selection. The 6.6.3C main-page, MAC_MODS_A/B and MAC_TABLE captures match the readable
view, with the documented stored-versus-loaded EQ distinction. The static
screen review is complete. Model-dependent musical meanings are not inferred
from the model name and do not rename the stored TIMBRE/COLOR fields.


### Conditional loaded EQ display

On 2026-10-21, the user relayed clarification from the M8 author: a stored
Instrument EQ reference shows when loaded if its referenced EQ is not in its
default state. Earlier unset displays do not imply unconditional assignment
clearing. Standalone views continue preserving the stored reference.
A future Song-aware display/import resolver needs the referenced EQ definition;
the exact default-state predicate remains unverified. See the sibling
[author clarification and evidence limits](../../../m8-lib/docs/research/6.6.x_SAMPLER_PAGE_REVIEW.md#author-clarification-referenced-eq-state).


## FM Synth view

`fmSynthView(parseM8(bytes))` groups `parameters.algorithm`, `parameters.operators`
(A–D order), and `parameters.modValues` (FM values 1–4). Operator objects expose
shape, ratio, ratioFine, level, feedback, modA and modB. Algorithm, shape and
routing choices use generated enum values; unknown codes are retained. Raw
operator byte groups remain accessible separately. Ratios/fine values remain
numeric; the fixture manifest records decimal display labels. No synthesis or
frequency conversion is implemented.

Common groups, owner-contextual modulators and tables follow the existing views.
The four FM modValues are distinct from the Instrument's general modulators.
Both formats, FM_PARAMS, FM_MODS_A/B, FM_TABLE, unknown enum values and contextual
catalogs have implementation checks. The 6.6.3C main-page, all operator,
Modulation and Table comparisons match, completing the planned static review;
algorithm topology strings are not graphical UI rendering. Stored EQ references
remain intact; loaded display requires the referenced Song EQ state.


## External Instrument view

`externalView(parseM8(bytes))` exposes parameters.input and parameters.port as enum
values, plus channel, bank, programChange and customCcs in A–D order. Each CC
has a numeric cc and value. Fixture-confirmed FF bank, program and CC values
become null, distinct from zero; other bytes remain numeric without clamping.
The raw fields and original bytes preserve all stored values.

Common groups, contextual modulators and tables follow the other Instrument
views. FX arguments remain numeric. Schema documentation and fixture manifests
use decimal MIDI channel, bank, program and CC numbers, with hexadecimal CC
values. No MIDI or audio routing operation is performed. Both formats,
EXT_PARAMS, EXT_MODS_A/B, EXT_TABLE and unknown-value behavior have implementation
checks. The 6.6.3C main-page, Modulation and Table captures match, completing
the planned static UI review with the documented contextual EQ distinction.

## MIDI Out Instrument view

`midiOutView(parseM8(bytes))` exposes its own port enum, numeric channel, nullable
bank/program change and ten `parameters.customCcs` pairs in A–J order. Both CC
numbers and values map FF to null while preserving zero and other numeric
bytes. Modulators and Table commands use MIDI Out's catalogs. This body has
no filter, amplifier or mixer groups. Original bytes and parsed data remain
available; no MIDI transmission is performed.

Both supported formats and the existing parameter, modulation and Table
fixtures are tested. Main-page, both Modulation fixtures and all Table rows
match their 6.6.3C captures; see
`m8-lib/docs/research/6.6.x_MIDI_OUT_PAGE_REVIEW.md`, including the historical
CC-value label discrepancy.

## None Instrument view

`noneView(parseM8(bytes))` exposes type, name, schemaVersion and raw instrument
identity/data. NONE is a default on-disk representation, not a UI-editable
instrument. The view omits transpose, table tick, table and parameter groups.
The low-level parsed file still preserves those stored ranges, including its
200-byte unknown body and table, without assigning runtime semantics.
Both formats are tested. The main-page capture and user clarification complete
the review; no Table or Modulation screen is available. Historical NONE_TABLE
provenance remains unresolved; see `m8-lib/docs/research/6.6.x_NONE_PAGE_REVIEW.md`.

## Song instrument collection

```ts
const song = songView(parseM8(bytes));
const instrument = song.instruments[0x7f]!;
if (instrument.type === 'hypersynth') {
  instrument.parameters.shape?.label;
  instrument.modulators[0]!.destination.label;
  instrument.table.rows[0]!.fx;
}
```

This first Song slice exposes 128 readable instrument slots plus raw Song data.
It reuses the standalone adapters from parsed records and the matching Song
table index. None remains identity-only. Song 6.5.0 embeds Instrument 6.0.1;
Song 6.6.2 embeds Instrument 6.0.2. The instrument's schemaVersion denotes its
component layout, not a separate embedded header. No reparsing or conversion
occurs. Shared Song tables 80–FF remain accessible through raw data.

All committed Songs are checked for collection construction and table pairing.
HYP_EMB_A/B slot 7F matches each corresponding portable instrument's interpreted
fields; a synthetic table change tests slot selection and snapshot isolation.
These tests do not establish new UI or playback semantics. EQ display,
reference resolution and a complete readable Song remain future work. Initial
Phrase rows are described below. See `m8-lib/docs/research/SONG_INSTRUMENT_VIEW.md`.

## Initial Phrase rows

```ts
const row = songView(parseM8(bytes)).phrases[0]!.rows[0]!;
row.note;       // enum value: e.g. {known: true, id: 'c_4', label: 'C-4', value: 36}
row.volume;     // numeric, or null
row.instrument; // stored instrument reference, or null
row.fx[0]!.command.label;
row.fx[0]!.value; // numeric argument
```

Command labels use the most recent explicit instrument within that phrase and
its saved modulation types. There is no assumed incoming instrument. INS
invalidates context until the next explicit instrument column; unknown, None
and invalid context never borrow instrument-specific labels. Shared command
labels remain available. This is static display interpretation, not playback
simulation. Notes use schema-derived enum values; Every Phrase FX argument remains numeric, regardless of owner context. The original bytes
and raw Phrase remain accessible. Existing INST_MODS_FX captures verify all
30 populated modulation FX and unset cells. See the language-neutral scope
and limits in `m8-lib/docs/research/PHRASE_VIEW.md`.

## Phrase note labels

Notes 00–7F have schema-derived M8 labels C-1 through G-B; octave digits use
hexadecimal. Unset FF is an enum value with id `unset` and label `---`.
Note-off 80 has id `note_off` and label `OFF`, verified by the NOTE_OFF
fixture and capture on 6.6.3C. Codes 81–FE retain their numeric value with
`known: false`. Shared reuse for 6.5.0 is not a separate device observation. This replaces
the initial numeric-or-null note API. Use `.value` for the stored byte and
`.label` for display. The ordinary chromatic rule is derived from manual and
fixture anchors, not 128 individual screen captures. See
`m8-lib/docs/research/PHRASE_NOTES.md` for evidence and limits.

The unchanged PHRASES Song displayed on 6.6.3C also matches all 32 rows in
Phrases 00 and FE, including 78 populated Sequencer and Mixer & Effects FX.
Screenshot transcriptions are regression expectations; see
`m8-lib/docs/research/6.6.x_PHRASES_PAGE_REVIEW.md`. These confirm static labels
and stored arguments, not command execution or argument semantics.

## Song arrangement and Chains

```ts
const song = songView(parseM8(bytes));
const chainIndex = song.rows[0]!.tracks[0]!; // M8 Track 1
if (chainIndex !== null) {
  const row = song.chains[chainIndex]!.rows[0]!;
  row.phrase;    // index 00–FE, or null
  row.transpose; // stored numeric byte; FF is retained
  if (row.phrase !== null) song.phrases[row.phrase];
}
```

All 256 arrangement rows, eight tracks, 255 Chains and sixteen rows per Chain
are retained. FF reference bytes map to null; zero remains a valid index.
Readable rows are snapshots with readonly TypeScript fields, not deeply frozen
objects. No playback traversal or transpose application is performed. The
SONG_ROWS and CHAINS fixtures verify both collection boundaries. Both Song
boundary screens and Chains 00/FE match on 6.6.3C, completing the planned
static review in `m8-lib/docs/research/SONG_ARRANGEMENT_VIEW.md`.

## Song Grooves

`songView(parseM8(bytes)).grooves[index].steps` exposes all 32 grooves and all
16 steps per groove. FF maps to null; zero and every other stored numeric value
are retained. No trimming, timing calculation or runtime interpretation occurs.
Steps are snapshots with readonly TypeScript access; raw groove records and
original bytes remain available. Existing GROOVES and both default-format
fixtures are checked. All 48 TIC cells in Grooves 00, 1F and default 01 match
the 6.6.3C captures.

Each Groove exposes `ppq: Ppq | undefined`, using the exported numeric enum
`Ppq.PPQ24`, `Ppq.PPQ48`, `Ppq.PPQ96`, or `Ppq.PPQ192` (values 24/48/96/192).
For example, `groove.ppq === Ppq.PPQ48` and `groove.ppq === 48` are equivalent.
Unrecognized selectors produce `undefined`; their original byte remains in
`song.raw.groovePpqs[index]`. Reading never rescales the stored steps.

Controlled A–F fixtures verify all four values and indices 00, 01 and 1F on
6.6.3C. Existing 6.5.2C GROOVES bytes agree with its unchanged 6.6.3C captures;
reuse for the older format is documented, not claimed as a new controlled test
on older firmware. Swing edge cases remain open in
`m8-lib/docs/research/SONG_GROOVE_VIEW.md`.


### Groove swing display

`groove.swing` contains eight `number | null` values for pairs 0/1, 2/3,
through E/F. These are percentages, e.g. `66.6`, not fractional ratios.
For two positive set ticks, the value is
`Math.floor(1000 * first / (first + second)) / 10`. Zero or unset in either
position produces null (no percentage). Earlier unset rows do not hide later
pairs. For UI parity, format a number with `value.toFixed(1) + '%'`.

This is a read-only derived snapshot; it changes neither steps nor PPQ and
does not simulate playback. Captures verify zero cases, positive/unset,
post-terminator display and truncation. Unset/positive suppression is an
explicit symmetry inference. The official manual explains ticks and paired
editing but does not specify the percentage formula or rounding. See
`m8-lib/docs/research/SONG_GROOVE_VIEW.md` for evidence and limits.


## Song Project view

`songView(parseM8(bytes)).project` provides:

- `name`: ASCII Project name, or null for unsupported text; raw padding preserved.
- `tempo`: stored numeric float; format to two decimal places for the Project UI.
- `transpose`: unsigned stored byte, displayed as hex; no signed conversion.
- `groove`: selected Groove index.
- `scale`: `{ index, key, name, raw }`. Key is the standard enum-value object;
  nibble values C–F remain unknown. The packed selector is `project.raw.scale`.
- `liveQuantize`: `{ mode: 'chain_length' }` or `{ mode: 'steps', steps: number }`.
- `raw`: the parsed Project record, including MIDI settings and unknown bytes.

Fields are read-only snapshots. The reader does not emulate M8's observed
out-of-range key display behavior or infer the Groove DEFAULT annotation.
See `m8-lib/docs/research/SONG_PROJECT_VIEW.md` for captured comparisons and limits.


### Project MIDI settings

`song.project.midi` exposes `syncIn`/`syncOut` (clock toggle and transport enum),
`recording` (noteChannel, velocity toggle, delayKill enum), `controlMapChannel`,
`songRowCueChannel`, eight `trackInput` channel/instrument pairs, `programChange`,
`mode`, and `raw`. CC mapping OFF/ALL/channel choices use schema-derived
id/label/value objects. Numeric channels and instrument indices stay numeric;
format channels in decimal and instrument indices in hex for the M8 UI.

Unknown toggles and enum codes remain accessible using the existing unknown
value contracts. The view is a read-only snapshot and does not process MIDI.
Sync composite UI abbreviations are not exposed as invented persisted modes.
CTRL SURFACE is omitted: its storage is unmapped, not assumed to be Song-owned
or device-global. See `m8-lib/docs/research/SONG_MIDI_SETTINGS_VIEW.md`.

### MIDI mappings

`songView(file).midiMappings` preserves all 128 positions, with null for an
empty slot. Active mappings expose channel, control, range and destination;
ordinary CCs remain numbers, while touch controls use enum values. Destination
parameters use the shared enum representation and resolve against the saved
instrument type for Instrument destinations. `destination.label` and `display`
provide captured UI formatting when known. Catalog coverage is partial: the
Wavsynth main-page mappings, all six modulation types in their captured slots,
and EQ parameters/targets 00, 01 and MX are covered. Modulation parameter labels
use the referenced slot's saved modulator type. Other instruments and untested
slot/type combinations remain unknown, as do unverified EQ target labels.
Unknown parameters retain numeric enum values without invented labels. Raw
records remain accessible. Views are snapshots, not live mutation bindings.

The schema metadata supplies the explicit modulation catalog routes; the reader
does not translate Instrument Mods FX codes into MIDI codes. Regression fixtures
include MIDI_WAV_A, MIDI_WAV_MDA (corrected), MIDI_WAV_MDB, MIDI_WAV_EQ and
MIDI_EQ_01. Main settings' observed FX-minus-0x80 pattern is not generalized to
uncaptured entries. Global mixer/effects catalogs remain partial.


Sampler MIDI mappings now cover the main-page fixtures MIDI_SAM_A/B/C and
modulation fixtures MIDI_SAM_MDA/MDB. Parameter 02 resolves from saved PLAY:
00–08 DETUNE, 09–0B STEPS, 0C–0E BPM. The captured representatives are 00/09/0C;
range boundaries follow existing instrument research. Unknown PLAY values keep
code 02 unknown without suppressing other known mapping parameters. Sampler
and Wavsynth share verified modulation enums through explicit schema routes.
The live reported MIDI value V is not persisted or modeled by this reader.


Hypersynth MIDI mappings now cover MIDI_HYP_A/MDA/MDB: twelve main-page
parameters and the six captured modulation slot/type combinations. Main codes
use the Hypersynth catalog; modulation routes share the verified enums with
Wavsynth and Sampler. Labels follow saved owner/type context when rebuilding a
view. Existing snapshots stay unchanged. SHAPE was unavailable for MIDI mapping
on 6.6.3C and has no assigned MIDI code; unverified parameters remain unknown.


Macrosynth MIDI mappings cover MIDI_MAC_A/MDA/MDB: twelve main-page parameters
and the six verified modulation slot/type combinations. Main labels use the
Macrosynth schema catalog; modulation routes share the captured catalogs with
Wavsynth, Sampler and Hypersynth. Owner/type context resolves labels when views
are built; existing snapshots retain their labels. Unverified codes and
slot/type combinations remain unknown. Live MIDI V values are not stored fields.


FM MIDI mappings cover MIDI_FM_A/MDA/MDB: twelve main-page parameters and six
verified modulation slot/type combinations. Main-page MOD1–MOD4 remain distinct
from modulation-page controls such as MOD1 AMOUNT. Schema catalogs resolve
labels using saved owner/type context; snapshots retain their labels. Unknown
codes and unverified slot/type combinations remain unknown. Live V is excluded.


External MIDI mappings cover MIDI_EXT_A/MDA/MDB: twelve main-page parameters
and six verified modulation slot/type combinations. CCA–CCD VAL refer to the
custom CC value bytes, not the CC-number assignments. Schema catalogs resolve
labels from saved owner/type context; snapshots retain their labels. Unknown
codes and unverified slot/type combinations remain unknown. Live V is excluded.


MIDI Out mappings cover MIDI_MID_A/MDA/MDB: ten CC value destinations and six
verified modulation slot/type combinations. Their main-page codes differ from
External's similarly named controls. Schema catalogs resolve saved owner/type
context; snapshots retain their labels. Unknown codes and unverified slot/type
combinations remain unknown. Live V is excluded. All seven editable instrument
types now support their captured main-page and modulation mappings; broader
global catalogs and other modulation slot/type permutations remain unverified.


Mixer MIDI mappings cover 27 destinations verified by MIDI_MIX_A/B. Full UI
labels use M followed by the parameter code (for example M04:TRACK 1), for
verified destination index 00. Codes come from the schema catalog, not an offset
formula. Uncaptured codes and nonzero target indexes retain their raw values;
unverified targets do not receive a full UI label. Live V remains excluded.


Effects MIDI mappings cover fifteen schema-owned destinations verified by
MIDI_MFX_A/B/C/D across Chorus, Phaser, Flanger and Comb on 6.6.3C. The existing
effects resolver consumes the expanded generated catalog; labels use X plus
the parameter code for verified index 00. Unknown codes and nonzero indexes
retain raw values without guessed full UI labels. Global EQ targets and
Limiter/Scope controls remain separate review work. Live V is excluded.

Global EQ MIDI mappings now cover all nine parameters for Mixer (QMX),
ModFX (QMO), Delay (QDE), and Reverb (QRV), backed by MIDI_EQ_MIX/MFX/DEL/REV
and firmware 6.6.3C captures. Target labels come from the canonical schema;
parameter enum objects retain the existing id/label/value structure. Unknown
targets or parameters do not receive guessed full labels. ModFX EQ evidence
uses CHORUS. Limiter/Scope MIDI mapping coverage was subsequently completed; readable
OTT time/color were subsequently implemented through mixer.ottDetails.

Limiter/Scope MIDI mappings are verified through MIDI_LIMIT on 6.6.3C.
MIX, LIM, DJF and OTT reuse Mixer destinations. DJF TYPE (1B) and DJ F.RES
(03) complete the captured Mixer catalog 00–1C; labels come from the canonical
schema. Supplemental Scope screenshots and the user's unavailable-control
review are preserved in m8-lib. Unknown codes and unverified indexes remain
explicit. The approved MIDI-mappable coverage audit is complete; see the canonical
MIDI_MAPPING_COVERAGE_AUDIT.md for verified versus inferred support.


Modulator MIDI mappings now support all four slots for all six types across
seven editable instruments using the schema-owned six-code spacing rule.
46 routes are directly fixture-backed; 122 are inferred. Generated route
metadata records that distinction. MIDI_WAV_SA verifies rotated placements;
synthetic all-slot checks test generalization without claiming hardware proof.
Unused offsets and unknown types remain unknown; public enum objects are unchanged.


Numbered EQ mapping targets 00–7F now use schema-generated hexadecimal labels.
00/01/0A are directly captured; the remaining numbered labels are inferred
across the schema's 128-entry EQ bank. Globals 80–83 retain MX/MO/DE/RV;
84–FF remain unknown. Instrument assignment 80 (unset) is a separate context
from mapping target 80 (Mixer EQ). MIDI_EQ_0A verifies owner-slot independence.

`songView(file).mixer` exposes stored volume, track volumes, master sends,
inputs, limiter, DJ filter, soft clip and OTT. Input numeric sends are always
preserved. For the second analog mono input only, volume FF displays `--`
and `display.sendsVisible` is false (`display.sends` is null); `sends` still
contains the stored values. OUTPUT VOL and meters are outside this Song view.
MIXER and DEFAULT main-page captures verify formatting; Scope detail fields
retain their schema semantics without claiming new main-page screen evidence.

`songView(file).effects` groups ModFX, Delay and Reverb stored numeric settings
with separate hexadecimal `display` fields, including paired values such as
`reverb.display.decayShimmer`. ModFX type uses the saved Song format's enum
catalog (COMB is recognized for 6.6.2). Unknown types retain their numeric
value and hexadecimal display without a guessed label. Raw unknown regions
remain accessible; INPUT EQ navigation is not an invented assignment field.

The legacy low-level `songView(file).eqs` exposes `instrument` (128 banks), `mix`, `modFx`,
`delay` and `reverb`. Each EQ has `lowBand`, `midBand`, `highBand` and `raw`.
Bands expose schema-derived `type`/`mode` enum objects, `frequency`, `q`,
`gain` in decimal units and exact stored `gainHundredths`. `display` formats
signed gain (for example `-02.50`) and decimal frequency/Q. Unknown type/mode
codes retain their values with undefined labels. Raw packed fields remain
available; instrument assignments and response curves are not inferred.
These are read-only typed snapshots, not an editing/writing API.

`songView(file).scales` exposes all 16 Scale records using the same shape as
`scaleView(parseM8(scaleBytes))`. Each has `name`, `enabledNotes`, twelve
`intervals`, `tuningOffsetHz`, `tuningHz`, `display.tuning`, and `raw` (internal adapter fields).
Intervals retain `offsetHundredths` and decimal `offset` in semitones even
when disabled; `display.offset` is null for a hidden offset. Enabled rows
format offsets as signed hundredths (for example `-20.19`). Tuning display
uses two decimals; nonfinite tuning has null display while raw data survives.
Names stop at either 00 or FF, preserving the raw 16-byte field. Project
selected-scale names use the same decoding. Key and slot remain Song
context, not Scale fields; no unknown-key fallback or response is inferred.

`songView(file).rows[index]` retains its chain `tracks` and now includes
`bookmarks`, a fixed array of eight booleans in track order. Use
`setBookmark(track, enabled)` to edit one flag; the mask stays internal.
Bookmark state survives empty chain cells. `bookmarkColor` is a schema enum
object for Song format 6.6.2 (including arrow variants), or null for 6.5.0,
which has no color bank. Stored code 00 remains the known `unselected` enum;
unknown codes keep their numeric value and undefined labels. Colors reference
theme roles, not fixed RGB values. No color or arrow behavior is guessed for
unknown codes. Raw rows, masks, and the Song's raw color records stay available.

`songView(file).mixer.ottDetails` exposes numeric `time` and `color`, their
hexadecimal `display.time`/`display.color` strings, and the raw Scope detail
record. `mixer.ott` remains the numeric amount, and `mixer.display.ott` keeps
its existing format. OTT COLOR is a numeric audio control, not a Theme enum;
no physical-unit conversion or Scope zoom/live-meter behavior is inferred.

`themeView(parseM8(themeBytes)).colors` exposes all thirteen schema-named
colors, from `background` through `meterPeak`. Each color has numeric
`r`, `g`, `b`, uppercase `hex` (for example `#010203`), two-digit
`display.r`/`display.g`/`display.b`, and `raw`. The view also retains the
whole parsed Theme in `raw`. These are typed read-only snapshots with raw
references, not a mutable editor. No Theme name, HSV mode, active Song theme,
or device color calibration is inferred from the stored RGB triples.

`songView(file).tables` exposes all 256 stored tables, including tables for
None instruments and indexes 80–FF. This bank is context-free: shared FX
commands have schema enum labels, instrument/modulator-dependent codes stay
unknown, and arguments remain numeric. Each table retains `raw`; rows retain
transpose, nullable volume and all three FX slots. The existing
`instruments[index].table` still provides owner-aware command labels and numeric arguments
for editable instruments. No ownership for tables 80–FF is inferred.


## Label and FX argument boundary

Stored parameter choices and contextual modulation destinations retain their
schema-derived named values. Legacy-view FX commands retain named values, but an FX
argument is always a number. For example `{command: {value: 0x40, id:
'dj_filter_type', label: 'DJT', known: true}, value: 0xff}` preserves DJT FF.
The same contract applies to Instrument tables, embedded Instrument tables,
Phrases, and independent Song tables. No help-based clamping or choice aliases
are applied. The earlier argument-specific exported types (`TableArgument`,
`DjtArgument`, `WavsynthArgument`, `MacrosynthArgument`) have been removed;
use `number` for arguments. This does not change parameter enums, command
catalogs, modulator ownership, or numeric Sampler modeAmount display semantics.

## Validated Scale editing

```js
const scale = readScale(bytes);
scale.name = 'CUSTOM';
scale.tune = 442;
scale.intervals[0].enabled = true;
scale.intervals[0].offset = 0.25; // Semitones; hundredth-semitone precision.
```

These setters validate before changing state in JavaScript and TypeScript.
Invalid values throw M8ValidationError (the existing INVALID_VALUE
code); values are not clamped. The array has exactly 12 ScaleIntervals and cannot be
resized or have entries replaced. Stored tuning offsets and interval hundredths are internal.
The read-only tuneDisplay, enabledDisplay and offsetDisplay getters format current
values. The packed enabled-note mask is internal; use each ScaleInterval.enabled instead.
Unmodeled high mask bits survive loading and copying.

Embedded Song scales have the same setters. Copies own independent editable
notes. Metadata/source bytes remain original provenance, not edited output.
Scale and ScaleInterval support defaulted authoring options; other domains retain complete-value constructors. Writing is not implemented.

## Creating and copying Scales

```js
const scale = new Scale({ name: 'CUSTOM', tune: 442 });
scale.intervals[0].offset = 0.25;
const copy = scale.clone();
copy.intervals[0].enabled = false;
```

new Scale() defaults to CHROMATIC, 440 Hz, and twelve independently owned enabled
ScaleIntervals with zero offsets, matching the verified chromatic baseline. new ScaleInterval()
defaults to enabled with zero offset. Missing/undefined options use defaults;
false, zero and empty strings are preserved. Supplied intervals must contain
exactly twelve present ScaleIntervalOptions or ScaleInterval values. Constructors reject derived
properties and metadata in plain options; loading has a separate internal path.

Scale.clone() keeps original provenance and unmodeled state while copying all
editable children. new Scale(existingScale) copies content without source
metadata. Source bytes are never rewritten by edits. Getters/setters use private
class state; collection tuples and frozen arrays enforce sizes across the API.

These are the shared patterns for future domains, documented in m8-lib's
READER_API.md. Other classes have not yet gained defaults, editable properties
or clone methods. Scale serialization and m8c validation remain the next slice.

## API documentation

Run `npm run docs:generate` to build the library and generate the TypeDoc site
from `src/index.ts`, source documentation comments and the guides in `docs/`.
Run `npm run docs:serve`, then open http://127.0.0.1:4178. Stop the preview with
Ctrl-C when finished. Generated HTML and the reflection JSON are ignored by Git.
Do not edit generated pages.

Start with the Scale guide and Scale/ScaleInterval reference pages. All public exports
are included; internal adapters are excluded from the root and reference. Detailed prose is currently
required for the reviewed Scale/ScaleInterval, reader, error and metadata contracts;
other domain members remain visible with generated signatures. The coverage page
makes this boundary explicit.

`npm run verify` also builds and checks documentation. TypeDoc warnings fail the
build. The explicit `intentionallyNotExported` list in typedoc.json accounts for
non-public catalog/implementation aliases and generated raw types; it
must be reviewed when it changes. Public exports cannot disappear from the site.
The documentation checker verifies reviewed comments, internal-hook exclusion,
and every rendered local link/anchor. Guide examples run in the test suite.

### Contextual Scale note names

`scale.noteDisplay(index, key)` returns a Scale View row label such as `F#`.
Both arguments are numeric: index is 0–11; key is 0 (C) through 11 (B).
`song.scaleNoteDisplay(index)` uses the selected Scale and Song key, returning
null for unverified key codes 0xC–0xF. Invalid explicit inputs throw
M8ValidationError. ScaleInterval enabled state and tuning offsets do not change the row
label; `note.offsetDisplay` continues to format the separate tuning offset.
Existing key-E captures provide observed evidence; tests for other chromatic
rotations are synthetic checks of the rule, not new device observations.

### Editing and cloning Theme colors

Theme exposes its thirteen fixed named Color objects directly, such as Theme.background and Theme.cursor. Edit r/g/b channels
as integers from 0 through 255; invalid assignments throw M8ValidationError
without changing state. Use display.hex(channel) for two-digit uppercase hexadecimal. Color has no
composite hex getter, per-channel display getters or grouped display record. The legacy themeView adapter is unchanged.

Theme.clone copies all Colors independently while retaining original provenance.
Color.clone copies RGB state; new Color({r, g, b}) requires all three components.
new Theme(existingTheme) copies content without provenance. Source bytes remain
original-file bytes, not edited output. Defaulted Theme creation and writing are
still pending. See docs/theme-guide.md for executable examples.


Color.hsv returns a frozen snapshot of byte-scaled hue, saturation and brightness.
Use color.setHSV({h, s, v}) to validate a complete triple and update RGB atomically.
All three inputs must be integer bytes (0–255). RGB remains canonical, so derived
HSV can differ from the input after conversion; the M8 editor's transient HSV
state is not retained. Conversion matches recorded 6.6.3C fixtures, not an
exhaustive hardware test. Original source bytes are unaffected.


Common Instrument editing now supports validated name, transpose, tableTick and
eqIndex setters, owned FilterParameters/AmplifierParameters/MixerParameters
classes, numeric enum setters with derived labels, and independent clone methods.
None remains noneditable; MIDI Out has no audio component objects. Type-specific
Sampler parameters support validated editing; other instrument parameters,
tables remain read-only. Modulators support validated editing and independent cloning. See
[the Instrument editing guide](../../docs/instrument-guide.md) for the contract.

### Schema version lookup

`findSchemaVersion('6.5.2', 'instrument')` returns `'6.0.1'`;
`findSchemaVersion('6.6.x', 'song')` returns `'6.6.2'`. Exact numeric firmware
versions resolve through the registered minor range. The same schema registry
powers parsing and lookup; no patch-level verification or conversion is implied.
Invalid selectors and unsupported ranges throw M8ValidationError. Letter suffixes,
major-only ranges and latest are not accepted. This does not alter reader routing.

Reviewed editable enum controls accept only known catalog codes through numeric
setters and plain numeric constructor inputs. Reading and copying preserve
unknown file codes; numeric resolvers may inspect them, but cannot authorize
assigning them. See [the enum consistency checkpoint](behavioral-contracts-before-consolidation.md#enum-consistency-checkpoint).
FX byte handling remains unchanged pending its separate review.

## Private packaged consumption

The only supported package entry point is `m8-ts-poc`, via CommonJS require or
ESM import. Internal source, adapter and generated-parser subpaths are not public.
The package remains private; this workflow does not publish it.

Run `npm pack` to build and create a local tarball. Install that tarball into a
consumer with `npm install /absolute/path/to/m8-ts-poc-0.0.0.tgz`. Consumption
requires the normal Kaitai runtime dependency, but no schema checkout, Kaitai
compiler or TypeScript build tools. The checkout's build prerequisites still
apply when producing the tarball. `npm run verify` includes an offline installed-
tarball test covering JavaScript, TypeScript and rejected internal subpaths.
See [package boundary contracts](behavioral-contracts-before-consolidation.md#private-package-boundary).

This API is unpublished and evolves without compatibility shims for earlier
iterations. Public Song MIDI settings use midiSettings. FX constructors take
numeric command bytes; named selection uses the resolver or setCommand. See
[the development compatibility audit](behavioral-contracts-before-consolidation.md#development-api-compatibility-audit).
