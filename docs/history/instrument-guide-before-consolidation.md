# Instrument Guide Before Consolidation

Historical review record from reader commit f8b1675, including superseded notes.
Use the [current Instrument guide](../instrument-guide.md) for usage.



Start with a loaded Sampler. The same common setters apply to the other active
instrument types. No writer or defaulted Instrument constructor is introduced.

```js
const { readInstrument, Sampler, display } = require('./dist/src');
const { readFileSync } = require('node:fs');
const instrument = readInstrument(readFileSync('SAM_PARAMS.m8i'));
if (!(instrument instanceof Sampler)) throw new TypeError('Expected a Sampler');
instrument.name = 'EDIT';
instrument.transpose = true;
instrument.tableTick = 6;
instrument.eqIndex = null;
instrument.filter.cutoff = 0x80;
instrument.filter.type = 1;
console.log(instrument.filter.type.label); // "LOWPASS"
instrument.amplifier.limit = 8;
instrument.amplifier.pan = 0x80;
instrument.mixer.dry = 0xff;
console.log(display.hex(instrument.filter.cutoff)); // "80"
```

Names accept ASCII text up to the schema's 12-byte limit, without NUL. Transpose
assignments require booleans. tableTick and numeric component fields accept
integer bytes 0–255. eqIndex accepts 0–127 or null for unset. It references a
Song instrument-EQ bank; a standalone Instrument cannot resolve that EQ or
predict its context-dependent UI visibility. Original unknown names/toggles/EQ
codes survive reading and cloning; setters accept the ordinary editable values.
`eqIndex` always returns `number | null`: stored `80` hex is unset (`null`),
and unrecognized codes `81`–`FF` hex remain numeric. Copy construction from an
Instrument instance preserves them; plain constructor options and setters reject
codes outside 0–127. Changing another property does not normalize the EQ code.
Original source bytes remain provenance, not a serialization of edits.

FilterParameters, AmplifierParameters and MixerParameters are owned class
instances. Their fields are editable; assigning a matching component instance
installs an independently validated copy. Supported components cannot be removed. FilterParameters takes an explicit owning instrument type
when independently constructed; instrument readers supply it automatically.
MIDI Out has common properties but no filter, amplifier or mixer. None remains
the noneditable on-disk empty-instrument representation.

Filter type and amplifier limit read as immutable named-value objects. Assign
a numeric code to edit them; callers never supply the label. Filter labels use
the owning instrument's catalog: Wavsynth recognizes codes that Sampler does not.
Reading and cloning represent unknown stored codes without an invented label.
Public numeric construction and enum setters accept only known codes in the
applicable catalog. Resolution can inspect an unknown number but cannot make it
assignable.
The getter and setter deliberately have different types: for example,
`instrument.filter.type = 1`, then `instrument.filter.type.value` is 1.

All edits validate in JavaScript and TypeScript before changing state. Invalid
inputs throw M8ValidationError with path and expected fields. No coercion,
clamping or partial updates occur. Numeric validation follows schema structure and verified authoring limits, which
can be narrower than storage widths.
Type and metadata remain read-only. Modulators support validated editing; their four-slot collection remains fixed.
Tables support validated editing; see [Table editing](../table-guide.md).

## Independent Copies

```js
const copy = instrument.clone();
copy.name = 'COPY';
copy.filter.cutoff = 0x40;
console.log(instrument.name); // "EDIT"
console.log(display.hex(instrument.filter.cutoff)); // "80"
```

clone preserves the concrete instrument class and original-file provenance.
Every owned object is independent, including editable Sampler, Wavsynth, Macrosynth and FMSynth parameters, modulators, table rows
and FX objects. Shared component classes also have clone methods; filter clones
retain their catalog context. Original source bytes are defensive copies and
never become serialized edits. Embedded Song instruments retain their embedded
metadata boundary and support the same common editing contract.

Checks use existing firmware fixtures and synthetic API edits. No new device
capture or programmatically written-file round trip is claimed. Sampler-specific parameter editing is included below. Modulator editing is covered in the [modulator guide](../modulator-guide.md).
Modulator slots can be replaced through setModulator. Defaulted authoring remains a subsequent review.


## Public Class Structure

Each concrete instrument extends Instrument directly. Shared hydration and editing
logic are internal functions; the public hierarchy does not expose a factory or
an intersection of structural types. For example, Sampler declares amplifier as
AmplifierParameters, filter as FilterParameters<'sampler'>, and mixer as
MixerParameters. Its parameters and fixed modulator collection have named types.

Constructors use named complete-input types such as SamplerOptions, or accept an
existing instance of the same class. These input records still describe the
complete authoring contract: numeric enum codes and typed options or component
instances, rather than internal named-value snapshots. They are not defaulted constructors. Named constructor inputs, parameter types and component classes link to their
definitions. TypeDoc still expands fixed modulator tuples; their tuple semantics
are preserved rather than weakened for presentation.
Further presentation cleanup of the full reference remains a later documentation
pass; it must preserve the underlying API types and fixed collection contracts.

All active instruments use `parameters` and a named type such as
`SamplerParameters`, `WavsynthParameters` or `MIDIOutParameters`. Constructor
inputs use `parameters` too. Future instrument types follow this convention.
Modulators also use typed editable `parameters` objects.

## Original Instrument Records

{@link InstrumentMetadata} retains the instrument schemaVersion and source.bytes
for standalone and embedded instruments. Current schemas use the same 215-byte
record in both contexts. Byte ranges are generated from canonical schemas.
The record excludes the standalone file header and separately stored table.
Use parseM8 to retain complete standalone file bytes when needed.

Constructors accept values only and create empty metadata. Readers attach source
information internally; clone() preserves it independently. Modifying a returned
byte array or editing parameters never changes the original record.

Future writing should start from preserved bytes and overwrite understood fields.
New instruments will need fixture-backed defaults for the selected target schema;
unknown-byte defaults are observed fixture values, not universal guarantees.
Writing, default record construction and target-version selection remain deferred.

## Editing Sampler Parameters

{@link SamplerParameters} is the owned editable object at sampler.parameters.
Assign another SamplerParameters instance to install an independent copy,
including unknown stored modes and slice outliers. Its constructor takes complete
{@link SamplerParametersOptions} (numeric playMode) or an existing instance;
no defaults are inferred. Independent clones preserve all stored values.

playMode selects how the sample plays. modeAmount is the separate stored
argument whose meaning depends on that mode. modeAmountLabel is the derived M8
field name for that argument, not another setting. Changing playMode does not
convert or reset modeAmount.

```js
const parameters = instrument.parameters;
parameters.modeAmount = 0x80;
parameters.playMode = 0x09;
console.log(parameters.playMode.label); // REPITCH
console.log(parameters.modeAmountLabel); // STEPS
console.log(display.hex(parameters.modeAmount)); // 80
parameters.samplePath = '/Samples/Kick.wav';
const parameterCopy = parameters.clone();
parameterCopy.start = 0x20; // Does not change instrument.parameters.start
```

Numeric setters modeAmount, start, loopStart, length and degrade accept
integer bytes 0–255. SLICE authoring accepts integers 0–128. playMode accepts only the known catalog codes 00–0E and
reads as an immutable named value. Unknown codes from files keep their byte
with no invented label when read or copied, but cannot be assigned.
modeAmountLabel is derived: DETUNE for 00–08, STEPS for 09–0B, BPM for 0C–0E,
and null otherwise. Changing playMode never resets or converts modeAmount.
The former nested parameters.display is removed; use display.hex for numeric
formatting. The internal Sampler adapter uses the same label shape.

samplePath accepts at most 127 ASCII bytes without NUL, including an empty path.
It does not load samples, normalize paths or inspect the filesystem. Constructors
and setters validate in JavaScript too; invalid assignments leave state intact.
Cloning the instrument also clones its parameters and retains original record
metadata. Editing parameters never changes those original bytes. Writing and
programmatic default Instrument construction remain deferred.

## Shared Properties and Unsupported Components

Instrument defines name, transpose, tableTick, eqIndex, table, modulators, filter,
amplifier and mixer. Concrete classes narrow those properties to their supported
components. Sampler.filter, for example, is FilterParameters<'sampler'> without
null; code accepting a generic Instrument must first check component availability.

NONE exposes read-only null for transpose, tableTick, eqIndex, table, modulators,
filter, amplifier and mixer. Its stored name remains readable but cannot be edited.
MIDI Out exposes read-only null for filter, amplifier and mixer; its other common
controls, table and modulators remain available. Null components cannot be replaced
or edited. Known concrete types reject unsupported assignments in TypeScript;
JavaScript cannot mutate or redefine them either. Generic base-class setter calls
also reject edits on NONE. These are domain API distinctions, not newly interpreted
bytes: unknown source data remains preserved in metadata.

The parameter classes remain separate from Instrument. Instrument owns the
components and provides shared scalar editing; subclass accessors only narrow
supported types. Tables support validated editing and independent cloning.

## Editing Wavsynth Parameters

{@link WavsynthParameters} is the owned editable object at wavsynth.parameters.
Assign another WavsynthParameters instance to install an independent copy,
including unknown stored shape codes. Construct it with complete numeric
{@link WavsynthParametersOptions}, or copy an existing instance. No defaults are
inferred. size, mult, warp and scan accept integer bytes 0–255. shape accepts
only known catalog codes 00–45. Constructors and setters validate in JavaScript
and TypeScript. Invalid assignments leave state unchanged.

shape reads as an immutable named value from the schema catalog: 08 is NOISE,
09 is WT-OSC:CRUSH and 45 is WT-VOX:VOXSYNTH. Unknown codes retain their byte
without an invented label. Use display.hex for numeric formatting. Storage
limits do not imply every byte is selectable in the M8 UI.

parameters.clone(), its copy constructor and the enclosing instrument's clone()
produce independent parameter state. Edits leave original source metadata bytes
unchanged. File writing remains deferred. Existing WAV_DEFAULT fixtures in both
firmware ranges and WAV_PARAMS, WAV_MODS_A/B and WAV_TABLE establish the parsed
values; no new device behavior is inferred by this editing API.

## Resolving Named Values Before Editing

Getters return the current immutable named value; numeric setters remain the
editing path. Lookup is separate and never changes an object. For example,
assign `parameters.playMode = SamplerParameters.resolvePlayMode('REPITCH').value`.
Read `parameters.playMode.value`, `.id` and `.label` for its stored code,
canonical identifier and M8 label respectively.

Fixed catalogs have static methods:

| Class | Resolver |
| --- | --- |
| SamplerParameters | resolvePlayMode |
| WavsynthParameters | resolveShape |
| MacrosynthParameters | resolveShape |
| HypersynthParameters | resolveShape (layout 6.0.2 catalog) |
| ExternalParameters | resolveInput, resolvePort |
| MIDIOutParameters | resolvePort |
| FMSynthParameters | resolveAlgorithm |
| FMSynthOperatorParameters | resolveShape, resolveModA, resolveModB |
| AmplifierParameters | resolveLimit |
| LFOParameters | resolveOscillator, resolveTrigger |
| TriggerEnvelopeParameters | resolveSource |
| TrackingParameters | resolveSource |
| Each active concrete instrument class | resolveDestination |

For example, `FMSynth.resolveDestination('MOD 3')` requires no instrument
instance. For an existing modulator, use `modulator.resolveDestination(input)`
to search its actual owner's catalog. Assign the result's `.value` through
`modulator.destination`. No caller-supplied instrument type can override that
owner. These methods resolve modulation destinations, not MIDI mapping codes.

Filters vary by instrument type. `filter.resolveType(input)` uses its fixed
context; `FilterParameters.resolveType(input, instrumentType)` supports lookup
before construction. Wavsynth-specific filter names are unavailable in another
instrument's catalog. A numeric unknown remains unnamed rather than being
clamped to a known choice.

Every resolver accepts a numeric code, case-sensitive canonical ID or exact M8
label. It returns the same immutable named-value shape as the getter. Numeric
inputs must fit storage: 0–15 for modulation destinations, 0–255 for the other
reviewed choices. Unknown numeric codes retain their value with `known: false`
and undefined id/label. Numeric strings are names, not parsed numbers. Names
are not trimmed or case-folded. Unknown names and ambiguous matches throw
M8ValidationError; ambiguous errors list candidate IDs/codes. Failed lookups
never mutate the current selection. Invalid input types are rejected in
JavaScript as well as TypeScript.

FX.resolveCommand retains explicit optional Instrument context, since an FX
has no owner. String lookup returns a recognized command or throws. Numeric
lookup preserves the byte and returns an unnamed value when the command is
unknown or instrument context is unavailable. Modulator FX names use the
supplied Instrument's current modulator slot types.

## Lossless Reads Versus Validated Enum Authoring

A reviewed editable enum control always has a named-value getter, a numeric
setter enforcing catalog membership, and a resolve method accepting a numeric
code, canonical ID or exact label. Static lookup is used for fixed catalogs;
instance lookup supplies the existing owner context where needed.

Public constructors supplied with numeric records enforce known options.
Reading files, clone() and documented copy constructors preserve unknown codes
without inventing labels or altering original source bytes. A copy constructor
receives the actual existing instance; spreading it into a new numeric record
is authoring, not a lossless copy. Filter copies preserve unknown values only
when retaining the same instrument context. New modulator/slot creation is
authoring and validates destination and numeric parameter choices.

Numeric resolvers deliberately retain unknown codes for inspection. Passing
such a result's value into a setter throws M8ValidationError without changing
state, even if the loaded field already contains that same unknown code.
Editing unrelated fields remains supported. Once a known replacement is
assigned, all labels are derived from that new code.

FX deliberately retains a different storage and selection contract:
command bytes and arguments still accept every stored byte. Contextual name
resolution and setCommand validate names in the supplied instrument context.

## Editing Macrosynth Parameters

{@link MacrosynthParameters} is the owned editable object at
macrosynth.parameters. Assign another MacrosynthParameters instance to install
an independent copy, including unknown stored shape codes. Construct complete
numeric {@link MacrosynthParametersOptions}, or copy an existing instance;
no defaults are inferred. shape reads as an immutable named value, while
timbre, color, degrade and redux read as numbers.

```js
const { MacrosynthParameters } = require('./dist/src');
const macroParameters = new MacrosynthParameters({
  shape: 0x00, timbre: 0x80, color: 0x80, degrade: 0x00, redux: 0x00,
});
macroParameters.shape = MacrosynthParameters.resolveShape('MORSE NOISE').value;
macroParameters.timbre = 0x40;
const macroCopy = macroParameters.clone();
macroCopy.color = 0x20; // Does not change macroParameters.color
```

shape authoring accepts known catalog codes 00–2F. The other four parameters
accept integer bytes 00–FF. Every setter validates atomically in JavaScript as
well as TypeScript. resolveShape accepts a numeric code, canonical ID or exact
M8 label; unknown numeric lookups remain unnamed and cannot be assigned.

Reading, cloning and copy construction preserve unknown file shapes without
clamping or relabeling them. Other parameters remain editable. Whole-instrument
clones independently copy parameters and retain original source bytes; edits do
not rewrite those bytes. Existing MAC_DEFAULT fixtures from both firmware ranges
and MAC_PARAMS, MAC_MODS_A/B and MAC_TABLE provide the baseline evidence. No
new device capture, file-writing behavior or default Instrument authoring is
introduced by this slice.

## Editing FMSynth Parameters

{@link FMSynthParameters} is the owned editable object at fm.parameters.
Assign another FMSynthParameters instance to copy its algorithm, operators and
FM modulation values independently, including stored unknowns and ratio outliers.
{@link FMSynthParametersOptions} requires an algorithm code, exactly four complete
numeric operator records in A–D order, and exactly four FM modulation values.
Each operator is an independently owned {@link FMSynthOperatorParameters}.
{@link FMSynthOperatorParametersOptions} requires shape, ratio, ratioFine, level,
feedback, modA and modB. No defaults are inferred.

```js
const { FMSynthParameters, FMSynthOperatorParameters } = require('./dist/src');
const operatorInput = {
  shape: 0, ratio: 1, ratioFine: 0, level: 128, feedback: 0, modA: 0, modB: 0,
};
const fmParameters = new FMSynthParameters({
  algorithm: 0,
  operators: [operatorInput, operatorInput, operatorInput, operatorInput],
  modValues: [0, 0, 0, 0],
});
fmParameters.algorithm = FMSynthParameters.resolveAlgorithm('A+B+C+D').value;
fmParameters.operators[0].shape = FMSynthOperatorParameters.resolveShape('SIN').value;
fmParameters.operators[0].modA = FMSynthOperatorParameters.resolveModA('1>LEV').value;
fmParameters.operators[0].modB = FMSynthOperatorParameters.resolveModB('1>FBK').value;
fmParameters.operators[0].ratio = 99;
fmParameters.operators[0].ratioFine = 98;
console.log(fmParameters.operators[0].ratioDisplay); // 99.98
fmParameters.setModValue(0, 0x40);
const fmParameterCopy = fmParameters.clone();
fmParameterCopy.operators[0].level = 0x20; // Does not change the original operator
```

algorithm, shape, modA and modB return immutable named values. New numeric
constructor inputs and setter assignments require known entries from their
schema catalogs. Static resolvers accept numeric codes, canonical IDs and exact
labels. Unknown numeric codes remain inspectable but cannot be assigned.
modA/modB refer to the FM modulation assignment catalog; they are distinct from
the instrument's general-purpose modulators and need no owning-instrument context.

ratio and ratioFine accept integers 0–99 decimal. level, feedback and all
modValues accept integers 0–255, confirmed by the recorded 6.6.3C UI checks.
setModValue(index, value) validates a zero-based index 0–3 and changes one value
atomically. modValues exposes a stable read-only collection; retained references reflect edits. The operators tuple is fixed with editable elements.
Neither collection permits direct index assignment or resizing. Use setModValue
for modulation amounts and edit each installed operator through its validated setters.

ratioDisplay formats the coarse value in decimal and fine value with two digits,
matching the recorded FM_PARAMS displays 99.98 through 93.92. It returns null
when either byte exceeds 99, where display behavior is not established. This is
formatting, not a computed frequency ratio or interpretation of special values.
All stored bytes remain available. Other numeric controls use display.hex.

Copy constructors and clone() preserve unknown file enum codes without clamping
and independently copy every operator and FM modulation value. Unknown codes
do not prevent editing unrelated numeric fields. Original source metadata bytes
remain unchanged. FM_DEFAULT fixtures in both firmware ranges and FM_PARAMS,
FM_MODS_A/B and FM_TABLE provide existing evidence. File writing and defaulted
Instrument construction remain deferred.

## Editing Hypersynth Scalar Parameters

{@link HypersynthParameters} owns shift, swarm, width, subosc, scaleIndex and
version-dependent shape. Its fixed 16-entry chords bank owns editable Chord
objects. currentChord references the selected bank entry (see below).

```js
const { HypersynthParameters } = require('./dist/src');
const hyperInstrument = readInstrument(readFileSync('HYP_EMB_A.m8i'));
const hyperParameters = hyperInstrument.parameters;
hyperParameters.shape = HypersynthParameters.resolveShape('SINE ORGAN').value;
hyperParameters.shift = 0x40;
hyperParameters.scaleIndex = 0xFF;
const hyperCopy = hyperParameters.clone();
hyperCopy.width = 0x20; // Does not change hyperParameters.width
```

Direct numeric construction requires complete {@link HypersynthParametersOptions}
and an explicit {@link HypersynthSchemaVersion}, for example
`new HypersynthParameters(values, '6.0.2')`. These are Instrument schema versions,
not firmware versions. No defaults or version conversion are inferred.

Layout 6.0.1 requires shape to be undefined and rejects every shape assignment.
Layout 6.0.2 requires a known shape code when authoring (00–0B). Its shape getter
returns an immutable named value. resolveShape searches that fixed 6.0.2 catalog;
it can inspect unknown numeric codes but does not authorize assigning them or
upgrade an older object. Readers derive this context from the schema-selected
record: the 6.0.1 adapter has no shape field, while 6.0.2 supplies it.

shift, swarm, width, subosc and scaleIndex accept integer bytes 00–FF, with atomic
runtime validation in JavaScript and TypeScript. The existing HYP_PARAMS fixture
stores FF for the scale reference; this slice does not constrain it to 16 slots
or fabricate a scale name without Song context.

Reading and copying preserve unknown shape codes in 6.0.2. Copy constructors
receive an existing instance and retain its layout; clones independently copy
all scalar and chord data. Reading/copying does not reconcile the separately
stored current-interval record with the bank, and enablement bytes retain all bits.
Editing a scalar never changes either chord region or original source metadata bytes. Layout changes
require a future explicit conversion API.

Existing HYP_DEFAULT, HYP_PARAMS, HYP_MODS_A/B, HYP_TABLE and the 6.6.x HYP_SHAPE
and HYP_EMB_A/B fixtures cover this initial slice. No new captures are required.


## Editing Hypersynth Chords

The 16 {@link Chord} objects in parameters.chords are the editable definitions.
Each chord owns six {@link ChordInterval} objects with independent numeric value and
read-only boolean enabled state, edited through enable()/disable(). Numeric slots cannot be replaced, and neither collection
can grow or shrink. Chord is iterable and has length 6; it is not an Array subclass.

```js
hyperParameters.currentChordIndex = 0;
const selectedChord = hyperParameters.currentChord;
if (!selectedChord) throw new Error('No valid chord selected');
selectedChord[1].value = 0xFD;
selectedChord[0].disable(); // Retains its stored value
selectedChord[0].enable();
const chordCopy = selectedChord.clone();
chordCopy[1].value = 0x20; // Does not change the instrument
const intervalCopy = selectedChord[0].clone();
intervalCopy.disable();
for (const interval of selectedChord) {
  console.log(interval.enabled ? display.hex(interval.value) : '--');
}
```

Interval values are integer bytes 0–255, using the existing stored representation.
Enablement accepts only booleans. Failed edits leave state unchanged. Accessing a
numeric slot outside 0–5 returns undefined; assignment cannot create a new slot.
Per-interval enablement edits preserve the other enablement bits, including bits 6–7.

currentChordIndex accepts integer indices 0–15. Assigning it (including assigning
the same index) copies that bank entry's six interval values into the separate internal
current-interval record. currentChord is a read-only reference to the selected Chord,
not a second editable definition. An unknown index read from a file is preserved;
currentChord is undefined until a valid index is selected. Numeric construction
requires a valid selected index, while reading and copy construction retain unknowns.

Editing a selected chord's value updates the corresponding current-interval byte.
Other current-interval bytes are preserved, even if the file originally contained a
mismatch. Editing an unselected chord does not change the current-interval record.
Enablement edits change only the bank bit, never interval values. Reading and cloning
do not normalize either record. Source metadata remains the original bytes.

Chord and ChordInterval clones are detached; parameter and instrument clones own new
chords whose synchronization belongs to the new owner. Construct a Chord from
complete {@link ChordOptions} (six `{ value, enabled }` interval inputs), or copy another
Chord. Construct a ChordInterval from {@link ChordIntervalOptions} or another ChordInterval.
HypersynthParametersOptions accepts the 16 chord definitions and currentChordIndex
(0–15). Construction derives the separate six current-interval bytes from that bank
entry; supplying a duplicate currentChord record is rejected. For example:

```js
const authoredHyper = new HypersynthParameters({
  shape: 0, shift: 0, swarm: 0, width: 0, subosc: 0, scaleIndex: 0,
  currentChordIndex: 0,
  chords: Array.from({ length: 16 }, () => ({
    intervals: [0, 4, 7, 12, 16, 19].map(value => ({ value, enabled: true })),
  })),
}, '6.0.2');
const authoredHyperCopy = authoredHyper.clone();
authoredHyperCopy.chords[0][0].value = 1;
```

A Hypersynth constructor takes a HypersynthParameters instance in parameters and
copies it independently. Song construction likewise accepts a Hypersynth instance or explicit authoring
options with a type discriminator, not its internal parsed snapshot. Copying existing instances preserves their
stored values, including unknown codes and mismatched current-interval records.
Readers use an internal hydration path, following the Scale construction pattern;
that path validates storage structure without normalizing valid stored bytes.
HypersynthCurrentChord and hydration hooks are not public exports.

The HYP_CHORD_A/B/C exports and captures on 6.6.3C establish selected chord 00,
second-interval editing and first-interval enablement. Applying these rules across all
16 slots/six positions, and to layout 6.0.1, is inferred from the shared schema
structure and checked through API regressions; it is not additional device evidence.
File writing remains deferred.


The enablement bitmask belongs to internal storage state. New Chord inputs
supply six independent booleans; legacy mask/numeric-array inputs are rejected.
Reads and copies preserve the upper mask bits, disabled interval values and
separate current-interval records. Editing enablement never replaces a value.
The interval value remains the M8 byte (00–FF); this rename does not introduce a
new signed or semitone conversion.

## Editing External Parameters

{@link ExternalParameters} owns input, port, channel, bank, programChange and
four direct {@link CustomCC} properties: cca, ccb, ccc and ccd. These references
are fixed; each object’s cc and value are editable. There is no customCcs wrapper. No defaults are inferred by either constructor.

```js
const { External, ExternalParameters } = require('./dist/src');
const externalInstrument = readInstrument(readFileSync('EXT_PARAMS.m8i'));
if (!(externalInstrument instanceof External)) throw new TypeError('Expected External');
const externalParameters = externalInstrument.parameters;
externalParameters.input = ExternalParameters.resolveInput('USB STEREO').value;
externalParameters.port = ExternalParameters.resolvePort('USB').value;
externalParameters.channel = 1;
externalParameters.bank = null;
externalParameters.programChange = 0;
externalParameters.cca.cc = 74;
externalParameters.cca.value = 64;
const externalClone = externalParameters.clone();
externalClone.cca.value = null; // Does not change the original
const controllerClone = externalParameters.cca.clone();
controllerClone.cc = 1;
```

| Authoring property | Accepted values |
| --- | --- |
| input | Known codes 00–08; named getter, static resolveInput |
| port | Known codes 00–03; named getter, static resolvePort |
| channel | Integers 1–16 |
| bank, programChange | Integers 0–127 or null |
| cca/ccb/ccc/ccd.cc | Integers 0–127 |
| cca/ccb/ccc/ccd.value | Integers 0–127 or null |

All setters validate before editing. Null represents the stored FF unset sentinel;
zero is a distinct active value. Do not assign 255 to represent unset. CC numbers
120–127 remain allowed, matching the existing fixtures; controller-specific message
semantics are not enforced. No audio routing, MIDI messages or device side effects
are performed by editing these objects.

Input/port getters return immutable EnumValue objects. Resolvers accept numeric
bytes, canonical IDs or exact labels; resolving an unknown numeric byte is allowed
for inspection but does not authorize assigning it. The schema/capture label NONE
for port 00 is retained even though the manual describes an internal routing option.

The [M8 manual, External Instrument Parameters](https://cdn.shopify.com/s/files/1/0455/0485/6229/files/m8_operation_manual_v20260421.pdf?v=1776791699#page=69)
specifies the channel range and optional bank/program/default CC values. The
7-bit authoring policy follows the [MIDI 1.0 message definitions](https://midi.org/summary-of-midi-1-0-messages)
and [bank-select definition](https://midi.org/midi-1-0-control-change-messages).
EXT_PARAMS and its capture corroborate channel 16, bank 127, program 126,
controller numbers 125/123 and values 124/122. These fixtures do not prove every
UI boundary. This is a documented MIDI-conformant authoring policy, not a tighter
binary parsing constraint or a claim of exhaustive device boundary testing.

Reading and cloning preserve unknown enum codes, channel bytes outside 1–16,
and non-sentinel data bytes outside 0–127. Unrelated fields remain editable without
normalization. New numeric inputs enforce the authoring ranges; copy constructors
accept existing class instances and preserve their unknown state. Copies own new
CC objects and metadata retains the original source bytes. Use {@link ExternalParametersOptions}
and {@link CustomCCOptions} for complete numeric constructor inputs.

Generic display helpers remain sufficient: channel/bank/program/CC number use
decimal, CC values use hexadecimal, and unset is rendered as --. No redundant
display getters are added. MIDI Out uses direct cca through ccj properties as well,
with a distinct nullable controller-number contract described below.


## MIDI Out Parameters

{@link MIDIOutParameters} owns port, channel, bank, programChange and ten direct
{@link CustomCC} properties, cca through ccj. Assigning a CustomCC instance
installs an independent copy under the MIDI Out policy; slots cannot be removed.
Each controller's cc and value are editable independently.
Both accept null for unset, unlike External's non-nullable controller number.
Clearing one field retains the other field. This preserves stored information;
it does not claim that an unset controller with a retained value sends a message.

```js
const { MIDIOut, MIDIOutParameters } = require('./dist/src');
const midiInstrument = readInstrument(readFileSync('MID_PARAMS.m8i'));
if (!(midiInstrument instanceof MIDIOut)) throw new TypeError('Expected MIDI Out');
const midiParameters = midiInstrument.parameters;
midiParameters.port = MIDIOutParameters.resolvePort('USB').value;
midiParameters.channel = 1;
midiParameters.bank = null;
midiParameters.programChange = 0;
midiParameters.cca.cc = 74;
midiParameters.cca.value = 64;
midiParameters.ccj.cc = null;
const midiClone = midiParameters.clone();
midiClone.cca.value = null; // Original remains 64
```

| Authoring property | Accepted values |
| --- | --- |
| port | Known MIDI Out codes 00–03; static resolvePort accepts code, ID or label |
| channel | Integers 1–16 |
| bank, programChange | Integers 0–127 or null |
| Each named CC's cc and value | Integers 0–127 or null, independently |

The port catalog is specific to MIDI Out: MIDI+USB, MIDI, USB and INTERNAL.
It differs from External's catalog even where stored codes coincide.
Use {@link MIDIOutParametersOptions} and {@link CustomCCOptions} for complete
constructor inputs. Constructors and setters validate before changing state;
unknown numeric enum codes can be resolved for inspection but cannot be assigned.
Null represents stored FF; assign null rather than 255 to unset a field.

Readers, copy constructors and clones preserve unknown enum codes and out-of-policy
numeric bytes. Editing an unrelated field leaves them intact. Parameter and instrument
copies own all ten CC objects independently. Source metadata retains original bytes.
Both instruments use the same {@link CustomCC} class. External owns CustomCC<'external'>
objects, while MIDI Out owns CustomCC<'midi_out'> objects. The type and runtime
validation both retain the owner's controller-number policy. Parameter constructors
copy supplied CC objects and apply the destination instrument's policy; an object
from MIDI Out cannot bypass External's non-null requirement.

The existing MID_DEFAULT fixtures cover both supported layouts. MID_PARAMS and
its 6.6.3C capture verify the INTERNAL port, channel 16, bank/program 127/126,
CCA/CCJ values, and independently stored unset pairs. The 1–16 channel and 7-bit
data authoring policy follows the same manual/MIDI sources documented above for
External; fixtures do not establish every device editing boundary. Synthetic
regressions verify lossless reading, validation and cloning, not MIDI transmission.
No additional display getters, routing or writing support is introduced.


### Shared Custom CC Construction

Usually edit the CustomCC already owned by the instrument. To construct an
independent CC, External is the default context; specify midi_out when its
controller number may be unset. Both use the same class and value structure.

```js
const { CustomCC } = require('./dist/src');
const standaloneExternalCC = new CustomCC({cc:74, value:64});
const standaloneMIDICC = new CustomCC({cc:null, value:64}, 'midi_out');
standaloneMIDICC.cc = 74;
standaloneMIDICC.cc = null; // Retains value 64
const standaloneMIDICopy = standaloneMIDICC.clone();
```

Copy constructors without a context override and clone() retain their validation
policy and unknown stored bytes. An explicit context constructs a new authoring
value under that context and validates both fields. An External controller's raw FF number remains 255 when read/copied,
whereas a MIDI Out controller's FF number is represented by null. Public setters
reject 255 in either context; MIDI Out uses null to unset the number.
{@link CustomCCOptions} takes the same optional type context as CustomCC for
TypeScript inputs. No MIDIOutCustomCC class or separate input type is exported.

Chord intervals provide `enable()` and `disable()` without changing their stored values. Active instruments provide `enableTranspose()` and `disableTranspose()` for following transpose; NONE does not support these actions. Validated boolean property assignment remains available.


### Sampler SLICE Count and Label

`parameters.slice` remains numeric. Constructors and assignments accept integers
0–128 (00–80), based on the user’s 6.6.3C observation. `sliceLabel` is a read-only
computed decimal label such as `(128)`; compose the M8 text with
`display.hex(parameters.slice) + ' ' + parameters.sliceLabel` to get `80 (128)`.
This is computed formatting, not a new enum catalog or a stored field.

Reads and copies preserve slice bytes 81–FF. Their `sliceLabel` is null because
their UI representation is unverified. Other parameter edits do not normalize
such values; explicit SLICE assignment must pass authoring validation. Parameter,
Instrument and Song copies remain independent and original source bytes remain
unchanged. The initial UI check used PLAY 00; applying the bound to all playback
modes is the shared authoring contract, not a separate per-mode boundary survey.


### FM RATIO and FINE Authoring Limits

Operator `ratio` and `ratioFine` constructor inputs and setters accept integers
0–99 (decimal), confirmed by the user on 6.6.3C. Invalid assignments throw
`M8ValidationError` at the corresponding operator property without changing state.
Values are not clamped. Reading and copying existing operators, FM parameters,
Instruments and Songs preserve stored components above 99. Other edits leave
those components intact. `ratioDisplay` remains null when either component is
outside the verified display range; setting both to authorable values restores
normal formatting. Original source bytes are not changed by edits.

## Constructing a Complete Sampler

`SamplerOptions` now uses explicit authoring inputs. Shared fields live in
`InstrumentOptions`; filter, amplifier and mixer inputs are added by
`AudioInstrumentOptions`. Sampler adds `parameters`, accepting numeric
`SamplerParametersOptions` or an existing `SamplerParameters` instance.
All fields remain required; this slice does not invent default instruments.

```js
const { AHDEnvelopeParameters } = require('./dist/src');
const authoredSampler = new Sampler({
  name: 'SAMPLE',
  transpose: true,
  tableTick: 1,
  eqIndex: null,
  parameters: {
    playMode: 0, modeAmount: 0, slice: 0, start: 0,
    loopStart: 0, length: 255, degrade: 0, samplePath: '',
  },
  filter: {type: 0, cutoff: 255, resonance: 0},
  amplifier: {amount: 0, limit: 0, pan: 128},
  mixer: {dry: 255, modFx: 0, delay: 0, reverb: 0},
  modulators: Array.from({length: 4}, () => ({
    destination: 0,
    amount: 0,
    parameters: new AHDEnvelopeParameters({attack: 0, hold: 0, decay: 0}),
  })),
  table: instrument.table, // Independently copied from the earlier loaded Sampler.
});
console.log(authoredSampler.modulators[0].instrument === authoredSampler); // true
console.log(authoredSampler.table.instrument === authoredSampler); // true
const authoredSamplerCopy = authoredSampler.clone();
authoredSamplerCopy.parameters.start = 0x20;
console.log(authoredSampler.parameters.start); // 0
```

Numeric enum inputs use codes; call existing resolvers and pass `.value` to
select by name. Plain inputs cannot supply enum wrappers, `type`, `metadata`,
raw records or derived display fields. Names must be ASCII strings, transpose
must be a boolean, EQ indices are 0–127 or null, and all remaining fields use
the already reviewed authoring limits. Errors identify the failing component.

Filter, amplifier, mixer and Sampler parameters may also be existing domain
instances. Each is copied independently. A filter from another instrument
context is checked against the Sampler filter catalog. Existing parameter
instances retain their stored outliers on copies; reconstructing them as plain
numeric options applies authoring limits again.

`InstrumentModulatorOptions` uses `{destination, amount, parameters}`. The
concrete parameter class selects AHD, ADSR, DRUM, LFO, TRIG or TRACKING, matching
`setModulator`; no separately supplied type can disagree with the parameters.
Exactly four slots are required. Existing modulators are also accepted and
rebound to the new Sampler. Same-type copies preserve stored destination codes;
foreign-instrument destinations are validated and relabeled for Sampler.
No parameters, mutable rows or modulator controls are shared with the inputs.
The table is copied and bound to the new instrument's editing context.

`new Sampler(existingSampler)` and `existingSampler.clone()` preserve unknown
stored fields; only `clone()` retains source metadata. Reading uses a separate
internal hydration contract, so it does not need caller-authored named values
or reject stored outliers. New numeric construction has no original file bytes.
Song constructor inputs can use `{type: 'sampler', ...samplerOptions}` or an
existing Sampler; the Song makes its own independent copy. This does not add
an instrument replacement/type-change API, MIDI invalidation, or writing.

Sampler, Wavsynth, Macrosynth, FMSynth, External and MIDI Out now use this whole-instrument constructor pattern.
None now has explicit name-only construction;
Hypersynth's shared fields now use the same explicit inputs, with a version-aware parameter instance.


## Constructing Wavsynth

`WavsynthOptions` uses the same shared inputs as Sampler, with numeric
`WavsynthParametersOptions` or an existing `WavsynthParameters` for `parameters`.
All fields are required; no inferred defaults or file metadata are needed.

```js
const { Wavsynth } = require('./dist/src');
const authoredWavsynth = new Wavsynth({
  name: 'WAVE', transpose: true, tableTick: 1, eqIndex: null,
  parameters: {shape: 9, size: 0, mult: 0, warp: 0, scan: 0},
  filter: {type: 0, cutoff: 255, resonance: 0},
  amplifier: {amount: 0, limit: 0, pan: 128},
  mixer: {dry: 255, modFx: 0, delay: 0, reverb: 0},
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
});
const authoredWavsynthCopy = authoredWavsynth.clone();
authoredWavsynthCopy.parameters.size = 0x20;
console.log(authoredWavsynth.parameters.size); // 0
console.log(authoredWavsynth.modulators[0].instrument === authoredWavsynth); // true
```

The receiving Wavsynth determines filter and modulation-destination catalogs.
Foreign instrument modulators are revalidated and relabeled using their numeric
destination codes; their controls and table rows are independently copied.
This does not translate the musical meaning of a foreign destination.
Plain options reject unknown enum choices and storage/display wrappers.
Existing component copies, `new Wavsynth(existingWavsynth)` and `clone()` retain
stored outliers; only `clone()` retains the source metadata. Reading remains
separate internal hydration. Song inputs accept `{type: 'wavsynth', ...options}`
or an existing Wavsynth and copy all owned components independently.


## Constructing Macrosynth

`MacrosynthOptions` extends the shared `AudioInstrumentOptions` contract.
Supply numeric `MacrosynthParametersOptions` or an existing
`MacrosynthParameters`; all shared fields remain required.

```js
const { Macrosynth } = require('./dist/src');
const authoredMacrosynth = new Macrosynth({
  name: 'MACRO', transpose: true, tableTick: 1, eqIndex: null,
  parameters: {shape: 0, timbre: 0, color: 0, degrade: 0, redux: 0},
  filter: {type: 0, cutoff: 255, resonance: 0},
  amplifier: {amount: 0, limit: 0, pan: 128},
  mixer: {dry: 255, modFx: 0, delay: 0, reverb: 0},
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
});
const authoredMacrosynthCopy = authoredMacrosynth.clone();
authoredMacrosynthCopy.parameters.timbre = 0x20;
console.log(authoredMacrosynth.parameters.timbre); // 0
console.log(authoredMacrosynth.table.instrument === authoredMacrosynth); // true
```

Macrosynth owns independent parameter groups, modulators and table rows.
Its shape catalog accepts 00–2F and its filter catalog accepts 00–07.
Foreign component contexts are validated against Macrosynth's catalogs;
modulation destinations retain their codes and receive Macrosynth labels.
They are not translated by musical meaning. Plain inputs reject unknown
choices and storage/display wrappers. Same-type existing components, whole
instrument copies and internal hydration retain stored outliers.
`clone()` retains original source metadata; `new Macrosynth(existing)` copies
content without source metadata. Song accepts `{type: 'macrosynth', ...options}`
or an existing Macrosynth and makes an independent copy. This adds no default
instrument, writer, or replacement/type-change operation.


## Constructing FMSynth

`FMSynthOptions` extends shared `AudioInstrumentOptions`. Its `parameters` accepts
numeric `FMSynthParametersOptions` or an existing `FMSynthParameters`. Numeric
inputs specify an algorithm, exactly four operator records and four modulation
values. Operator records use numeric shape, ratio, ratioFine, level, feedback,
modA and modB fields. Existing authoring limits and resolvers apply.

```js
const { FMSynth } = require('./dist/src');
const authoredFMSynth = new FMSynth({
  name: 'FM', transpose: true, tableTick: 1, eqIndex: null,
  parameters: fmParameters, // Copies the parameters created in the editing example.
  filter: {type: 0, cutoff: 255, resonance: 0},
  amplifier: {amount: 0, limit: 0, pan: 128},
  mixer: {dry: 255, modFx: 0, delay: 0, reverb: 0},
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
});
const authoredFMSynthCopy = authoredFMSynth.clone();
authoredFMSynthCopy.parameters.operators[0].ratio = 2;
console.log(authoredFMSynth.parameters.operators[0].ratio); // 99
console.log(authoredFMSynth.table.instrument === authoredFMSynth); // true
```

All components, operators, modulators and table rows are independently owned.
FMSynth validates foreign filters and modulation destinations using its catalogs;
destination codes are relabeled without translating musical meaning. Plain
options reject unknown choices and storage/display wrappers. Reading, existing
parameter copies and whole-instrument copies preserve stored outliers, including
unknown operator choices and out-of-range stored ratios. `clone()` retains source
metadata; `new FMSynth(existing)` copies content without original metadata.
Song accepts `{type: 'fm_synth', ...options}` or an existing FMSynth and creates
an independent copy. This does not add defaults, writing or type replacement.


## Constructing External

`ExternalOptions` extends shared `AudioInstrumentOptions`. Supply numeric
`ExternalParametersOptions` or an existing `ExternalParameters`; the latter
preserves stored outliers while copying all four custom CCs independently.
Numeric options use input/port codes, channel, bank, programChange and named
`cca`, `ccb`, `ccc`, `ccd` records containing `cc` and `value`.

```js
const authoredExternal = new External({
  name: 'EXTERNAL', transpose: true, tableTick: 1, eqIndex: null,
  parameters: externalParameters,
  filter: {type: 0, cutoff: 255, resonance: 0},
  amplifier: {amount: 0, limit: 0, pan: 128},
  mixer: {dry: 255, modFx: 0, delay: 0, reverb: 0},
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
});
const authoredExternalCopy = authoredExternal.clone();
authoredExternalCopy.parameters.cca.value = 32;
console.log(authoredExternal.parameters.cca.value); // 64
console.log(authoredExternal.table.instrument === authoredExternal); // true
```

Fresh options enforce the existing known input/port choices, MIDI channel 1–16,
bank/program 0–127 or null, controller numbers 0–127 and controller values 0–127
or null. All shared fields remain required. External independently owns its
parameter groups, custom CCs, modulators and table rows. Foreign filters and
modulation destinations are validated against External catalogs; destination
codes are relabeled without translating musical meaning.

Internal hydration, existing parameter copies and whole-instrument copies retain
unknown stored codes and out-of-range MIDI values. `clone()` retains original
source metadata; `new External(existing)` copies content without source metadata.
Song accepts `{type: 'external', ...options}` or existing instances and copies
them independently. No defaults, MIDI transmission or writing are introduced.


## Constructing MIDI Out

`MIDIOutOptions` extends `InstrumentOptions`, without audio filter, amplifier or
mixer inputs. Its `parameters` accepts numeric `MIDIOutParametersOptions` or an
existing `MIDIOutParameters`. All ten named controller records (`cca` through
`ccj`) are required in numeric options and copied independently.

```js
const authoredMIDIOut = new MIDIOut({
  name: 'MIDI', transpose: true, tableTick: 1, eqIndex: null,
  parameters: midiParameters,
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
});
const authoredMIDIOutCopy = authoredMIDIOut.clone();
authoredMIDIOutCopy.parameters.cca.value = 32;
console.log(authoredMIDIOut.parameters.cca.value); // 64
console.log(authoredMIDIOut.parameters.ccj.cc); // null
console.log(authoredMIDIOut.filter); // null, read-only
```

Plain options reject audio component fields, even when supplied as null. The
resulting filter/amplifier/mixer properties remain read-only null. Known port
codes include INTERNAL; MIDI channels are 1–16 and bank/program values are
0–127 or null. Unlike External, MIDI Out permits null for both the custom CC
number and its value. No CC defaults are inferred.

The instrument owns independent parameters, all ten custom CCs, four modulators
and table rows. Foreign modulator destination codes are revalidated and relabeled
for MIDI Out without translating musical meaning. Existing parameters and
whole-instrument copies preserve stored outliers, as does internal hydration.
`clone()` retains source metadata; `new MIDIOut(existing)` copies content without
it. Song accepts `{type: 'midi_out', ...options}` or existing instances and makes
an independent copy. No MIDI messages, writer or replacement API are introduced.


## Constructing None

`NoneOptions` contains only the required stored ASCII `name`. None represents an
empty instrument, so this name is read-only and there are no editable instrument
settings. No default name, binary record or unknown bytes are inferred.

```js
const { None } = require('./dist/src');
const emptyInstrument = new None({name: 'EMPTY'});
console.log(emptyInstrument.name); // EMPTY
console.log(emptyInstrument.modulators); // null
const emptyInstrumentCopy = emptyInstrument.clone();
```

Unsupported settings, metadata, raw records and a caller-supplied type are
rejected as constructor options. Shared unsupported properties remain read-only
null. `new None(existingNone)` copies content without source metadata; `clone()`
retains original source metadata. Reading and copying retain an uninterpreted
null name, while new options require ASCII text. Original record bytes remain
available through metadata for loaded instruments. This is a domain object,
not a claim that a complete new None file can already be written.

Song constructor inputs accept `{type: 'none', name: 'EMPTY'}` or an existing
None and independently copy it. Existing stored values are preserved when
reading or cloning; no cleanup or instrument replacement operation is added.


## Constructing Hypersynth

`HypersynthOptions` extends `AudioInstrumentOptions`, using the same validated
numeric shared fields and independently owned components as other audio
instruments. Its `parameters` remains a required `HypersynthParameters` instance.
Construct that instance with an explicit instrument schema version, or obtain it
by reading a file. No second version argument or firmware conversion is added.

```js
const { Hypersynth } = require('./dist/src');
const authoredHypersynth = new Hypersynth({
  name: 'HYPER', transpose: true, tableTick: 1, eqIndex: null,
  parameters: authoredHyper,
  filter: {type: 0, cutoff: 255, resonance: 0},
  amplifier: {amount: 0, limit: 0, pan: 128},
  mixer: {dry: 255, modFx: 0, delay: 0, reverb: 0},
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
});
const authoredHypersynthCopy = authoredHypersynth.clone();
authoredHypersynthCopy.parameters.chords[0][0].value = 42;
console.log(authoredHypersynth.parameters.chords[0][0].value); // 0
console.log(authoredHypersynth.modulators[0].instrument === authoredHypersynth); // true
```

Copying the parameter instance retains its layout (6.0.1 has no shape; 6.0.2 has
shape), both chord regions, unknown stored values and any mismatch between the
selected bank entry and its current record. Chords and their callbacks are owned
independently. Shared fresh inputs reject stored wrappers, metadata and unknown
authoring choices. Foreign filters/modulator destinations are checked against
Hypersynth catalogs and destination codes are relabeled without conversion.

`new Hypersynth(existing)` copies content without source metadata; `clone()` also
retains provenance. Song accepts `{type: 'hypersynth', ...options}` or an existing
instance and copies it independently. New constructors infer no defaults and
add no writer or instrument replacement behavior.

## Replacing an Amplifier

Audio instruments accept an AmplifierParameters instance and copy it independently,
including unknown limiter codes read from a file. NONE and MIDI Out remain read-only.

```js
const {AmplifierParameters: ReplacementAmplifier} = require('./dist/src');
instrument.amplifier = new ReplacementAmplifier({amount: 255, limit: 0, pan: 128});
```

## Instrument Filter Replacement

Audio instruments accept `instrument.filter = parameters` with a
`FilterParameters` instance. Replacement independently copies cutoff, resonance
and type using the destination instrument catalog. Same-type context copies
preserve unknown stored codes; cross-type copies require a known destination
code, even when both instrument types share a catalog. Wavsynth-only filter
codes cannot be assigned to other instruments. Subsequent setters and resolvers
use the destination context.

Invalid instances and incompatible codes fail before changing the installed
filter. Same-instance assignment copies too; prior references stay detached.
NONE and MIDI Out retain read-only null filters. Other controls, tables, MIDI
mappings and source provenance remain unchanged. Instrument and Song clones
preserve stored codes independently. Existing fixtures for both layouts and
synthetic unknown-code checks verify the API contract, not new device behavior.

## Instrument Mixer Replacement

Audio instruments accept `instrument.mixer = parameters` with a `MixerParameters`
instance. Assignment independently copies `dry`, `modFx`, `delay` and `reverb`.
Same-instance assignment copies too; retained old references remain detached.
Plain options, wrong types and forged instances fail atomically at the concrete
instrument mixer property. NONE and MIDI Out retain read-only null mixers in
JavaScript and TypeScript.

All four controls retain their validated 0–255 range, covering every stored byte.
Other controls, tables, MIDI mappings and source provenance remain unchanged.
Instrument/Song copies own independent mixers. Existing fixtures for all six
audio instrument types on both layouts verify this API contract without new
firmware or storage claims.

## Sampler Parameter Replacement

`Sampler.parameters` accepts a `SamplerParameters` instance and installs an
independent copy of all stored parameters, including sample path, unknown
play-mode codes and stored slice outliers. Same-instance assignment copies too;
old references remain detached. Plain options, wrong parameter types and forged
instances fail atomically at `Sampler.parameters`.

Fresh authoring and direct setters retain their existing limits and known-mode
requirements. Derived mode/slice labels reflect the installed parameters. Other
instrument controls, tables, MIDI mappings and source provenance remain unchanged;
this does not replace the instrument slot. Instrument and Song copies retain
independent parameters. Existing fixtures for both layouts and synthetic outlier
checks verify this API contract without new firmware/storage claims.

## Wavsynth Parameter Replacement

`Wavsynth.parameters` accepts a `WavsynthParameters` instance and installs an
independent copy of shape, size, mult, warp and scan, including unknown stored
shape codes. Same-instance assignment copies too; retained old references remain
detached. Plain options, wrong parameter types and forged instances fail
atomically at `Wavsynth.parameters`.

Fresh authoring and direct setters retain known-shape and numeric limits. Shape
labels derive from the installed parameters. Other instrument controls, tables,
MIDI mappings and source provenance remain unchanged; this does not replace the
instrument slot. Instrument and Song copies retain independent parameters.
Existing fixtures for both layouts and synthetic unknown-code checks verify this
API contract without new firmware/storage claims.

## Macrosynth Parameter Replacement

`Macrosynth.parameters` accepts a `MacrosynthParameters` instance and installs an
independent copy of shape, timbre, color, degrade and redux, including unknown
stored shape codes. Same-instance assignment copies too; retained old references
remain detached. Plain options, wrong parameter types and forged instances fail
atomically at `Macrosynth.parameters`.

Fresh authoring and direct setters retain known-shape and numeric limits. Shape
labels derive from the installed parameters. Other instrument controls, tables,
MIDI mappings and source provenance remain unchanged; this does not replace the
instrument slot. Instrument and Song copies retain independent parameters.
Existing fixtures for both layouts and synthetic unknown-code checks verify this
API contract without new firmware/storage claims.

## FMSynth Parameter Replacement

`FMSynth.parameters` accepts an `FMSynthParameters` instance and installs an
independent copy of the algorithm, four operators and four FM modulation values.
Unknown stored algorithm, operator shape and modulation-slot codes, plus ratio
and fine-ratio outliers, survive copying. Same-instance assignment copies too;
retained old parameter, operator and collection references stay detached.
Plain options, wrong parameter types and forged instances fail atomically at
`FMSynth.parameters`.

Fresh authoring and setters retain their known-enum and numeric limits. Operator
and modulation-value collections remain fixed and independently owned. Other
instrument controls, tables, MIDI mappings and source provenance remain unchanged;
this does not replace the instrument slot. Instrument/Song copies preserve the
nested state independently. Existing fixtures for both layouts and synthetic
outlier checks verify this API contract without new firmware/storage claims.

## Hypersynth Parameter Replacement

`Hypersynth.parameters` accepts a `HypersynthParameters` instance with the same
Instrument schema layout as the installed parameters (6.0.1 or 6.0.2). Incompatible
layouts are rejected without implicit conversion, including on instruments without
file metadata. Assignment independently copies all controls, sixteen chords and
six intervals per chord, retained enablement bits, selected index and the stored
current-interval record. Unknown shape codes, out-of-range selected indices and
mismatches between the current record and bank survive copying.

Same-instance assignment copies too; old parameters, chords and intervals stay
detached. Plain options, wrong types, forged instances and incompatible layouts
fail atomically at `Hypersynth.parameters`. Chord callbacks belong to the new copy:
subsequent selection and interval edits retain the existing synchronization rules.
Fresh authoring/setters retain existing validation. Other instrument controls,
tables, MIDI mappings and provenance remain unchanged; this does not replace the
instrument slot. Instrument/Song copies own independent nested state. Existing
fixtures for both layouts, HYP_CHORD_A/B/C and synthetic unknown/mismatched records
verify the API contract without new firmware/storage claims.

<a id="remaining-named-owned-component-replacements"></a>

## Named Owned-Component Replacement

External and MIDI Out parameters, all six modulator parameter objects, named
Custom CCs and all thirteen Theme colors support validated instance replacement
with independent copying and atomic rejection. Same-context stored outliers are
preserved; cross-context Custom CC copies validate against the destination policy.
Modulators retain their actual instrument owner, type, destination and amount.
Old references detach; cloning remains independent and provenance stays original.

See [the consolidated review](../owned-component-replacement-review.md) for the API
matrix, examples, evidence boundaries and remaining separate review topics.
