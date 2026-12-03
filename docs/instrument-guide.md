---
title: Editing Common Instrument Properties
---

# Editing Common Instrument Properties

Load an instrument, edit its common controls, then work with its type-specific
parameters. The JavaScript examples share variables and imports; run them in page
order using the named fixture files. Later construction examples reuse the complete
Sampler's modulators and table, copying them into each new instrument.

For shared validation, ownership, and provenance rules, see
[Behavioral Contracts](contracts.md). The [Modulator guide](modulator-guide.md)
and [Table guide](table-guide.md) cover those owned components in detail.

## Load, Edit, and Copy Common Controls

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

Names are ASCII, at most 12 bytes, without NUL. Transpose accepts a boolean;
active instruments also provide enableTranspose/disableTranspose. tableTick and
numeric filter/amplifier/mixer controls accept integer bytes 0–255. Enum choices
use the applicable catalog rather than the entire storage range.

`eqIndex` accepts 0–127 or null. It references a Song instrument-EQ bank, so a
standalone Instrument cannot resolve that EQ or predict its UI visibility.
Stored 80 hex reads as null; unknown codes 81–FF remain numeric when read/copied
but cannot be assigned through fresh options or setters.

FilterParameters, AmplifierParameters, and MixerParameters are owned editable
objects. Read a named choice through `.value`, `.id`, or `.label`; assign its
numeric code to edit it. Invalid edits validate before changing state.

```js
const copy = instrument.clone();
copy.name = 'COPY';
copy.filter.cutoff = 0x40;
console.log(instrument.name); // "EDIT"
console.log(display.hex(instrument.filter.cutoff)); // "80"
```

clone retains the concrete instrument class, independent children, and original
record provenance. A copy constructor such as new Sampler(existingSampler)
preserves content without source metadata. Parameters, CustomCCs, modulators,
table rows, and FX do not share mutable state with their inputs. See
[Copying and Replacement](contracts.md#copying-and-replacement).

### Supported Components

Each concrete class extends Instrument and narrows its component types.
Audio instruments have filter, amplifier, and mixer components. MIDIOut has
read-only null for those three but retains its other common controls, table,
and modulators. None has read-only name and null transpose, tableTick, eqIndex,
table, modulators, filter, amplifier, and mixer. Unsupported values cannot be
assigned or redefined in JavaScript or TypeScript.

All active types own typed `.parameters`. Constructor inputs use
`*Options`; omitted controls and child objects use canonical M8 defaults. Fresh
instruments still require explicit schema context. AudioInstrumentOptions adds filter,
amplifier, and mixer to the shared InstrumentOptions. Song constructor authoring
adds a type discriminator, such as `{type: 'sampler', ...options}`; a concrete
instrument's own constructor does not accept type, metadata, or storage records.


## Construct With M8 Defaults

```js
const defaultSampler = new Sampler({name: 'NEW SAMPLE'}, {firmwareVersion: '6.6.x'});
defaultSampler.parameters.slice = 16;
```

Every active instrument creates its own parameters, filter/amplifier/mixer where
supported, four modulators, and Table. Names default to empty. Partial child
options override that child's defaults; supplied modulator and other collections
must retain their complete fixed size. External CCA–CCD default to controllers
1–4; MIDIOut and standalone CustomCC default to unset. Hypersynth SHAPE follows
its selected schema. Copies retain original stored values instead of applying defaults.

### Replace Common Components

Assign the matching class instance to amplifier, mixer, or filter for an
independent copy. Plain options must first be constructed. Assigning the installed
instance also copies it; old references stay detached. None and MIDIOut reject
these unsupported assignments.

```js
const {AmplifierParameters: ReplacementAmplifier} = require('./dist/src');
instrument.amplifier = new ReplacementAmplifier({amount: 255, limit: 0, pan: 128});
```

Amplifier copying preserves unknown limiter codes. Mixer copying retains all
four sends: dry, modFx, delay, and reverb. Filter replacement uses the destination
instrument's catalog: same-type context copies preserve unknown codes, while
cross-type copies require a known destination code—even when the catalogs match.
Wavsynth-only filter codes cannot be assigned to other instrument types.

Replacing components or parameters does not replace a Song instrument slot,
clear MIDI mappings, or synchronize Song table banks. Those side effects belong
to Song.setInstrument; see [replacement exceptions](contracts.md#replacement-context-and-exceptions).

### Resolving Named Values Before Editing

Lookup is separate from editing. For example,
`parameters.playMode = SamplerParameters.resolvePlayMode('REPITCH').value`.
Fixed catalogs use static resolvers; contextual instance methods use their owner
or schema context. Getters and resolvers return the same immutable named-value shape.

| Class | Resolver |
| --- | --- |
| SamplerParameters | resolvePlayMode |
| WavsynthParameters / MacrosynthParameters | resolveShape |
| HypersynthParameters | resolveShape (6.0.2 catalog) |
| FMSynthParameters | resolveAlgorithm |
| FMSynthOperatorParameters | resolveShape, resolveModA, resolveModB |
| ExternalParameters | resolveInput, resolvePort |
| MIDIOutParameters | resolvePort |
| AmplifierParameters | resolveLimit |
| LFOParameters | resolveOscillator, resolveTrigger |
| TriggerEnvelopeParameters / TrackingParameters | resolveSource |
| Active concrete instrument classes | resolveDestination |

`filter.resolveType(input)` uses its context;
`FilterParameters.resolveType(input, instrumentType)` works before construction.
`FMSynth.resolveDestination('MOD 3')` needs no instance, while
`modulator.resolveDestination(input)` always uses its actual owner's catalog.
These are modulation destinations, not MIDI mapping codes.

Resolvers accept numeric codes, exact case-sensitive labels, or canonical IDs.
Names are not trimmed, case-folded, or parsed as numeric strings. Modulation
numbers must fit 0–15; the other reviewed catalogs accept byte-sized numeric
lookups. Unknown numbers return `known: false` with undefined id/label; unknown
or ambiguous names throw M8ValidationError. Ambiguous errors list candidate
IDs/codes. Lookup does not mutate or clamp values.

### Lossless Reads Versus Validated Enum Authoring

Reads and genuine instance copies preserve unknown codes. Plain options and
setters require known choices; even reassigning an already stored unknown code
through a setter is rejected. An unrelated edit does not normalize it. Spreading
an instance into numeric options applies authoring validation again. New modulator
slot creation is authoring, including destination and enum validation.

FX deliberately accepts all command/argument bytes. Contextual names use the
actual Instrument and current modulator types; FX has no owner. See
[FX Contracts](contracts.md#fx-commands) for numeric and named selection semantics.

## Sampler

SamplerParameters is the editable object at sampler.parameters. modeAmount is a
stored argument whose role comes from playMode: DETUNE for 00–08, STEPS for
09–0B, BPM for 0C–0E. modeAmountLabel is that field name, not another setting.
Changing playMode neither resets nor converts the amount.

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

playMode authoring accepts known codes 00–0E. modeAmount, start, loopStart,
length, and degrade accept bytes. SLICE accepts 0–128; sliceLabel supplies decimal
text such as `(128)`. Compose `display.hex(parameters.slice) + ' ' + parameters.sliceLabel`
for `80 (128)`. For preserved outliers 81–FF, the label is null because their UI
representation is unverified. The bound was checked in PLAY 00; its use across
all modes is the shared authoring policy, not a separate boundary survey.

samplePath accepts at most 127 ASCII bytes without NUL, including empty text.
It does not load samples, normalize paths, or inspect the filesystem.
Unknown stored modes retain their byte and have no invented label; modeAmountLabel
is null for those modes. Use display.hex for numeric formatting.

### Construct a Complete Sampler

Supply all shared settings and parameters. Component inputs accept matching
options or instances. Four modulators are required, each using destination,
amount, and a concrete parameter instance that selects its modulator type.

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
}, {firmwareVersion: "6.6.x"});
console.log(authoredSampler.modulators[0].instrument === authoredSampler); // true
console.log(authoredSampler.table.instrument === authoredSampler); // true
const authoredSamplerCopy = authoredSampler.clone();
authoredSamplerCopy.parameters.start = 0x20;
console.log(authoredSampler.parameters.start); // 0
```

Existing modulators are copied and rebound to the receiving instrument. Same-type
copies preserve stored destinations; foreign destinations are revalidated and
relabeled using their numeric code, not translated by musical meaning. The copied
table uses its new instrument as editing context. This rule also applies to the
other construction examples below.

Assign a SamplerParameters instance to `.parameters` to replace all parameters
independently, preserving sample path, unknown modes, and stored SLICE outliers.
Numeric authoring retains the limits above.

## Wavsynth

WavsynthParameters uses shape, size, mult, warp, and scan. The latter four accept
bytes; shape accepts known codes 00–45. Labels come from the schema catalog:
08 NOISE, 09 WT-OSC:CRUSH, and 45 WT-VOX:VOXSYNTH. Unknown stored shapes remain
unlabeled and survive copies. Use resolveShape for selection by name.

### Construct and Replace Wavsynth Parameters

WavsynthOptions accepts complete numeric WavsynthParametersOptions or a parameter
instance, plus the same required shared audio inputs as Sampler.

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
}, {firmwareVersion: "6.6.x"});
const authoredWavsynthCopy = authoredWavsynth.clone();
authoredWavsynthCopy.parameters.size = 0x20;
console.log(authoredWavsynth.parameters.size); // 0
console.log(authoredWavsynth.modulators[0].instrument === authoredWavsynth); // true
```

The receiving Wavsynth determines filter/modulation catalogs. Assign another
WavsynthParameters instance to `.parameters` to install an independent copy,
including unknown shapes; labels derive from that installed state.

## Macrosynth

MacrosynthParameters shape accepts known codes 00–2F. timbre, color, degrade,
and redux are bytes. Use resolveShape for names; unknown numeric lookup results
are inspectable but cannot be newly authored.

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

### Construct and Replace Macrosynth Parameters

MacrosynthOptions accepts numeric parameter options or a parameter instance.
Its filter catalog accepts 00–07; foreign components use the destination's catalogs.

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
}, {firmwareVersion: "6.6.x"});
const authoredMacrosynthCopy = authoredMacrosynth.clone();
authoredMacrosynthCopy.parameters.timbre = 0x20;
console.log(authoredMacrosynth.parameters.timbre); // 0
console.log(authoredMacrosynth.table.instrument === authoredMacrosynth); // true
```

Assign another MacrosynthParameters to `.parameters` for independent replacement,
preserving unknown stored shapes. Other controls, table, mappings, and provenance
are unaffected by parameter replacement.

## FMSynth

FMSynthParametersOptions requires an algorithm, four operators in A–D order,
and four FM modulation values. Each FMSynthOperatorParameters has shape, ratio,
ratioFine, level, feedback, modA, and modB. Repeated inputs are independently copied.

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
fmParameters.operators[0].modA = FMSynthOperatorParameters.resolveModA('1>LEV')?.value ?? null;
fmParameters.operators[0].modB = FMSynthOperatorParameters.resolveModB('1>FBK')?.value ?? null;
fmParameters.operators[0].ratio = 99;
fmParameters.operators[0].ratioFine = 98;
console.log(fmParameters.operators[0].ratioDisplay); // 99.98
fmParameters.setModValue(0, 0x40);
const fmParameterCopy = fmParameters.clone();
fmParameterCopy.operators[0].level = 0x20; // Does not change the original operator
```

Algorithm, operator shape, modA, and modB are named choices with numeric setters.
FM modA/modB use operator modulation catalogs, not the general-purpose instrument
modulators. ratio and ratioFine accept decimal integers 0–99. level, feedback,
and modulation values accept bytes. `setModValue(index, value)` uses 0–3; its stable
collection reflects edits without allowing direct assignment or resizing.

ratioDisplay combines decimal coarse/fine components, such as 99.98. It is not a
computed frequency ratio; it returns null if either preserved byte exceeds 99.
Editing unrelated fields does not normalize such outliers.

### Construct and Replace FMSynth Parameters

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
}, {firmwareVersion: "6.6.x"});
const authoredFMSynthCopy = authoredFMSynth.clone();
authoredFMSynthCopy.parameters.operators[0].ratio = 2;
console.log(authoredFMSynth.parameters.operators[0].ratio); // 99
console.log(authoredFMSynth.table.instrument === authoredFMSynth); // true
```

Assign a FMSynthParameters instance to `.parameters` to copy the algorithm,
operators, and modulation values independently. Copies preserve unknown algorithm,
operator shape/modulation choices, and ratio outliers. Operator collections stay
fixed while their installed elements support validated edits.

## Hypersynth

HypersynthParameters retains explicit Instrument schema context. New numeric
options require `new HypersynthParameters(options, schemaVersion)`. These are
schema versions, not firmware selectors: 6.0.1 requires shape undefined and
rejects shape assignment; 6.0.2 requires a known shape code 00–0B for authoring.
resolveShape inspects the 6.0.2 catalog but cannot upgrade an older object.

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

shift, swarm, width, subosc, and scaleIndex accept bytes. The scale reference is
not artificially limited to sixteen slots or given a name without Song context.
Scalar edits leave both chord regions untouched.

### Edit Chords and Interval Enablement

The bank holds sixteen Chords, each with six ChordIntervals. Each interval has a
byte value and read-only enabled state changed with enable/disable. Chord is
iterable, has length 6, and is not an Array subclass. Slots cannot be replaced or
resized; out-of-range access returns undefined.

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

Selecting currentChordIndex (0–15), even the same index, copies the bank entry's
six values into the separate stored current-interval record. currentChord refers
to that bank entry; an unknown stored index remains preserved and makes it
undefined until a valid selection is assigned.

Editing a selected interval value updates only its corresponding current-record
byte. Editing an unselected chord leaves the current record alone. Enablement
edits affect only the bank bit, retaining values and upper mask bits 6–7. Reads
and clones do not reconcile mismatched records. Chord/interval clones are detached;
parameter/instrument copies own new synchronization callbacks.

New ChordOptions supplies six `{value, enabled}` intervals. New Hypersynth options
supply the bank and selected index, deriving current bytes; no duplicate current
record or bitmask belongs in authoring inputs.

```js
const authoredHyper = new HypersynthParameters({
  shape: 0, shift: 0, swarm: 0, width: 0, subosc: 0, scaleIndex: 0,
  currentChordIndex: 0,
  chords: Array.from({ length: 16 }, () => ({
    intervals: [0, 4, 7, 12, 16, 19].map(value => ({ value, enabled: true })),
  })),
}, {schemaVersion: '6.0.2'});
const authoredHyperCopy = authoredHyper.clone();
authoredHyperCopy.chords[0][0].value = 1;
```

HYP_CHORD_A/B/C on 6.6.3C verify chord 00, second-interval editing, and first-interval
enablement. Applying those rules across all slots/positions and to 6.0.1 is inferred
from the shared schema and regression-tested, not additional device evidence.

### Construct and Replace Hypersynth Parameters

HypersynthOptions requires a HypersynthParameters instance, constructed with its
schema context or obtained from a reader. It is copied independently.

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
}, {firmwareVersion: "6.6.x"});
const authoredHypersynthCopy = authoredHypersynth.clone();
authoredHypersynthCopy.parameters.chords[0][0].value = 42;
console.log(authoredHypersynth.parameters.chords[0][0].value); // 0
console.log(authoredHypersynth.modulators[0].instrument === authoredHypersynth); // true
```

Replacing `.parameters` requires exactly the same Instrument layout as the installed
parameters, including on instruments without file metadata. Unknown shapes,
selected-index outliers, reserved bits, and mismatched chord records survive
copying. There is no implicit conversion or reconciliation.

## External

ExternalParameters owns input, port, channel, bank, programChange, and four named
CustomCCs (cca–ccd). Each CC has editable cc/value and can be replaced by a
CustomCC instance, copied under the destination policy.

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

| Property | Authoring values |
| --- | --- |
| input / port | Known codes 00–08 / 00–03; resolveInput / resolvePort |
| channel | 1–16 |
| bank / programChange | 0–127 or null |
| CustomCC.cc | 0–127, never null |
| CustomCC.value | 0–127 or null |

Null is unset, distinct from zero; do not assign 255 as an unset substitute.
Controller numbers 120–127 remain allowed without enforcing message-specific
semantics. Port 00 retains the schema/capture label NONE, even though the manual
describes internal routing. Editing objects sends no MIDI and changes no device routing.

The channel/7-bit authoring policy follows the manual/MIDI definitions recorded
in the audit. EXT_PARAMS corroborates representative upper values, not every UI
boundary. Reads/copies preserve out-of-policy non-sentinel bytes and unknown
choices; this policy does not tighten binary parsing.

### Construct and Replace External Parameters

```js
const authoredExternal = new External({
  name: 'EXTERNAL', transpose: true, tableTick: 1, eqIndex: null,
  parameters: externalParameters,
  filter: {type: 0, cutoff: 255, resonance: 0},
  amplifier: {amount: 0, limit: 0, pan: 128},
  mixer: {dry: 255, modFx: 0, delay: 0, reverb: 0},
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
}, {firmwareVersion: "6.6.x"});
const authoredExternalCopy = authoredExternal.clone();
authoredExternalCopy.parameters.cca.value = 32;
console.log(authoredExternal.parameters.cca.value); // 64
console.log(authoredExternal.table.instrument === authoredExternal); // true
```

ExternalOptions accepts complete ExternalParametersOptions or a parameter instance,
plus all shared audio fields. Assigning an ExternalParameters instance to
`.parameters` copies its controls and all four CCs independently.

## MIDI Out

MIDIOutParameters owns port, channel, bank, programChange, and ten named CustomCCs,
cca–ccj. Both cc and value may be null independently; clearing one retains the other.
This preserves information without claiming an unset controller transmits anything.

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

Port uses MIDI Out's own MIDI+USB/MIDI/USB/INTERNAL catalog, distinct from External
when codes coincide. Channel is 1–16; bank, programChange, and both CC fields are
0–127 or null. Null represents stored FF. Existing fixtures verify representative
values and independently unset pairs, not every device boundary. Formatting uses
decimal channel/bank/program/controller numbers, hexadecimal CC values, and `--`
for unset.

### Shared CustomCC Construction

Both instruments use CustomCC with a retained validation policy. External is the
default context; specify midi_out when the controller number may be unset.

```js
const { CustomCC } = require('./dist/src');
const standaloneExternalCC = new CustomCC({cc:74, value:64});
const standaloneMIDICC = new CustomCC({cc:null, value:64}, 'midi_out');
standaloneMIDICC.cc = 74;
standaloneMIDICC.cc = null; // Retains value 64
const standaloneMIDICopy = standaloneMIDICC.clone();
```

Copies without an override retain policy and unknown bytes. Explicit context
constructs a new authoring value and validates both fields. Cross-context CC
replacement applies the destination policy: a MIDIOut CC cannot bypass External's
non-null controller requirement. External's stored FF controller number remains
numeric 255 on reads/copies; MIDIOut's becomes null. Fresh setters reject 255 in
both contexts. Same-context copies preserve outliers.

### Construct and Replace MIDI Out Parameters

```js
const authoredMIDIOut = new MIDIOut({
  name: 'MIDI', transpose: true, tableTick: 1, eqIndex: null,
  parameters: midiParameters,
  modulators: authoredSampler.modulators,
  table: authoredSampler.table,
}, {firmwareVersion: "6.6.x"});
const authoredMIDIOutCopy = authoredMIDIOut.clone();
authoredMIDIOutCopy.parameters.cca.value = 32;
console.log(authoredMIDIOut.parameters.cca.value); // 64
console.log(authoredMIDIOut.parameters.ccj.cc); // null
console.log(authoredMIDIOut.filter); // null, read-only
```

MIDIOutOptions omits audio components; supplying them even as null is rejected.
Its filter/amplifier/mixer properties stay read-only null. Numeric parameters
require all ten controller records. Assigning MIDIOutParameters or named CustomCC
instances installs independent copies, preserving stored values within context.

## None

NoneOptions requires only an ASCII name. It represents an empty instrument rather
than editable controls; its name is read-only and shared unsupported components
are null. There are no inferred default name or unknown bytes.

```js
const { None } = require('./dist/src');
const emptyInstrument = new None({name: 'EMPTY'}, {firmwareVersion: "6.6.x"});
console.log(emptyInstrument.name); // EMPTY
console.log(emptyInstrument.modulators); // null
const emptyInstrumentCopy = emptyInstrument.clone();
```

Metadata, raw records, type, and unsupported settings are rejected as constructor
options. Reads/copies can retain an uninterpreted null name, while new options
require text. Song inputs accept `{type: 'none', name: 'EMPTY'}` or a None instance.

## Original Instrument Records

InstrumentMetadata contains schemaVersion and original record bytes for both
standalone and embedded instruments. Supported layouts use a 215-byte record,
excluding the standalone header and separately stored table. Use parseM8 when
complete standalone file bytes are needed.

Constructors create empty metadata; readers attach it and clone preserves it.
Source bytes are defensive copies and never change with edits. They describe the
original input, not serialized output. See [Metadata and Schema Versions](contracts.md#metadata-and-schema-versions).
Future serialization must retain unknown bytes and use fixture-backed defaults,
not assume that observed values are universal.

All replacement operations use the shared [validation and copying contract](contracts.md#copying-and-replacement).
Modulator parameters remain bound to their actual owning instrument; table context
rebinds when installed. Original fixture evidence and prior implementation notes
are retained in the repository audits.

## Encode an Instrument File

writeInstrument accepts a Sampler, Wavsynth, Macrosynth, FMSynth, Hypersynth, External, MIDIOut or None read from a standalone file, embedded in a Song,
or constructed through the public API. It returns independent file bytes using
the instrument's schema context. It does not convert versions or perform file I/O.
None retains its read-only identity and unsupported components remain null.

```js
const { writeInstrument } = require('./dist/src');
const samplerToWrite = readInstrument(readFileSync('SAM_PARAMS.m8i'));
samplerToWrite.parameters.start = 0x40;
const instrumentBytes = writeInstrument(samplerToWrite);
```

Writing uses the current owned Table and preserves numeric FX and the EQ index.
Unchanged loaded files, copies and clones round-trip exactly, including unknown
bytes and unchanged string padding. Changed names and sample paths are
zero-padded. Fresh records use the reviewed schema/type-specific SAM_DEFAULT, WAV_DEFAULT, MAC_DEFAULT, FM_DEFAULT, HYP_DEFAULT, EXT_DEFAULT, MID_DEFAULT or NONE_DEFAULT opaque
bytes; constructors still require their documented public inputs. See
[Behavioral Contracts](contracts.md#instrument-output) for preservation scope.

Wavsynth output uses the same call. Existing WAV_DEFAULT, WAV_PARAMS,
WAV_MODS_A/B and WAV_TABLE fixtures verify unchanged output and public
authoring, including SHAPE, SIZE, MULT, WARP, SCAN, common controls and
numeric Table FX. Unknown stored codes survive copying and writing; setters
continue to reject unsupported authoring choices.

Macrosynth uses the same writer call. Existing MAC_DEFAULT, MAC_PARAMS,
MAC_MODS_A/B and MAC_TABLE fixtures cover exact output and public authoring
of SHAPE, TIMBRE, COLOR, DEGRADE, REDUX, common controls, modulators and
Table FX. Stored unknown values survive writing; authoring validation is unchanged.

FMSynth uses the same call. FM_DEFAULT, FM_PARAMS, FM_MODS_A/B and FM_TABLE
verify exact output and public reconstruction of the algorithm, all four
operators, MOD1–MOD4, common controls, modulators and Table FX. Stored ratio
outliers and unknown operator codes are preserved without relaxing setter validation.

Hypersynth uses the same call for either schema. Its shape, parameter,
modulation, Table and A/B/C chord fixtures verify exact output and public
authoring. Writing preserves both stored chord regions; it does not silently
reconcile a mismatched current record with the chord bank. Chord edits and
selection retain their existing synchronization rules. Embedded exports preserve
the actual Song record, including differences from standalone fixtures.

External uses the same writer call. EXT_DEFAULT, EXT_PARAMS, EXT_MODS_A/B
and EXT_TABLE verify exact output and public reconstruction. Bank, program
change and CC value null encode as unset; zero stays zero. All four named
custom CC pairs are written, and the opaque record tail is preserved.

MIDIOut uses the same writer call. MID_DEFAULT, MID_PARAMS, MID_MODS_A/B
and MID_TABLE verify exact output and public authoring. All ten CC numbers
and values preserve zero versus unset. Unknown bytes inside the MIDI Out
parameter block follow parameter copies and replacements; newly constructed
parameters use reviewed defaults. Filter, Amplifier and Mixer remain absent.

None output preserves hidden general fields and the unknown body. A loaded
standalone None also retains its Table bytes privately through copies and
clones, although `table` remains null. New None objects use reviewed default
bytes; embedded None exports use a default standalone Table without associating
any Song Table. The historical NONE_TABLE artifact tests preservation only,
not device editability.

An active instrument installed in a Song shares its Table with the corresponding
`song.tables` slot. Table assignment replaces both access paths with an independent
copy; direct row and FX edits are visible through either path. Standalone copies
and clones own independent Tables. None still exposes no editable Table.

FM operator modA/modB use null for an unset assignment; numeric 00 also normalizes
to null. Their resolvers accept null, the unset code, canonical IDs and exact
labels. Use `resolveModA(input)?.value ?? null` when assigning a resolved choice.
See [Nullable Enum Choices](contracts.md#nullable-enum-choices).

See [JSON and YAML Files](file-format-guide.md) for explicit format selection,
complete document shapes, optional byte preservation, and import validation.
