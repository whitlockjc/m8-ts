# Song Guide Before Consolidation

Historical review record from reader commit be9d158. It includes superseded
implementation notes. Use the [current Song guide](../song-guide.md) for usage.



{@link readSong} returns a {@link Song} with editable song-wide settings and fixed
banks of owned objects. The settings belong directly to Song; there is no Project
wrapper. This slice does not add defaulted Song construction or file writing.

```js
const {readFileSync} = require('node:fs');
const {readSong, Song, Scale, SongRow, display} = require('./dist/src');
const song = readSong(readFileSync('DEFAULT.m8s'));
song.name = 'EDITED';
song.tempo = 121.99;
song.transpose = 0;
song.groove = 1;
song.scaleIndex = 15;
song.key = Song.resolveKey('E').value;
song.scale.name = 'MY SCALE';
song.liveQuantize = {mode: 'steps', steps: 16};
const copy = song.clone();
copy.scale.name = 'COPY'; // The original selected Scale is still MY SCALE
copy.tempo = 140;
```

| Property | Authoring contract |
| --- | --- |
| name | ASCII text, up to the schema-defined 12 bytes; no NUL |
| tempo | Finite BPM from 1 through 999 |
| transpose | Stored integer byte, 0–255 |
| groove | Selected groove index, 0–31 |
| scaleIndex | Selected Scale index, 0–15 |
| key | Named-value getter; setter accepts known numeric codes 0–11 |
| liveQuantize | `{mode: 'chain_length'}` or `{mode: 'steps', steps: 1…255}` |
| scale | Read-only reference to the actual selected Scale |

Tempo boundaries were reported by the user from the 6.6.3C Project page. The
stored tempo remains a float32; values are not rounded to display precision by
editing or cloning. No finer UI increment restriction is inferred from these
boundary observations. Transpose stays an unsigned stored byte; this slice does
not introduce a signed semitone interpretation.

## Scale Selection and Key

`song.scale === song.scales[song.scaleIndex]` always holds. It is an editable
Scale with a read-only reference, not a separate selection record or snapshot.
Changing scaleIndex retains key and all definitions; changing key retains the
selected slot. Renaming the Scale through either reference is immediately visible
through the other. `song.scaleNoteDisplay(index)` uses the current key for the
Scale View row label.

Song.resolveKey accepts a numeric nibble, canonical ID or exact label. Unknown
stored codes 0C–0F remain inspectable and produce null from scaleNoteDisplay;
they cannot be assigned through a setter or new numeric constructor inputs.
The old `song.scale.index`, `song.scale.key` and copied selection name are replaced
by scaleIndex, key and the selected Scale itself. The internal Song adapter keeps
its existing project.scale representation.

## Validation and Ownership

Invalid edits throw {@link M8ValidationError} before changing state, in JavaScript
as well as TypeScript. liveQuantize is an immutable discriminated choice: replace
it as a whole; its mode and steps cannot be edited separately. Zero is represented
by chain_length, not a zero steps count.

Readers and copies preserve unknown stored keys, out-of-authoring-range groove
indices and finite tempo values. An unrelated edit does not normalize them. The
selected Scale is always addressable because scaleIndex comes from the selector's
low nibble. Source metadata contains defensive copies of the original file bytes;
it is not a serialization of edits.

clone() independently copies settings, all banks and owned objects while retaining
source metadata. `new Song(existingSong)` copies content without source provenance,
matching Scale and Theme copy construction. Instrument modulator/table context
and Phrase instrument context refer to the copied instruments. Bank lengths and
collection identities remain fixed while owner-mediated replacements update their
entries. MIDI settings, mappings, Mixer/Effects/EQ and sequencing controls also
support the validated editing and replacement contracts documented below.

{@link SongOptions} describes complete constructor inputs, including numeric key
and every required bank. No fixture-derived default Song is fabricated. Use a
reader or an existing Song as the starting point for this review.


## Scale Inputs When Constructing a Song

SongOptions.scales accepts exactly 16 {@link Scale} instances or {@link ScaleOptions}
objects, including a mixture. Each entry is copied into its own editable Scale.
An empty options object uses the same CHROMATIC/440 Hz defaults as `new Scale()`;
the bank itself cannot be omitted or resized. No mask, stored tuning offset or
precomputed display values belong in these inputs.

```js
const {scale: selected, key: keyChoice, metadata: source, ...songInputs} = song;
const reusableScale = new Scale({name: 'REUSABLE'});
const constructed = new Song({
  ...songInputs,
  key: keyChoice.value,
  scales: Array.from({length: 16}, (_, index) => index === 0
    ? {name: 'CUSTOM', tune: 442}
    : reusableScale),
});
constructed.scales[1].name = 'INDEPENDENT';
// reusableScale and constructed.scales[2] still have the name REUSABLE.
```

Errors identify the bank slot and invalid option, for example
`Song.scales[3].intervals[2].offset`. Sparse banks, missing entries, raw parsed
Scale snapshots and unknown options are rejected in JavaScript as well as TypeScript.
Existing Scale instances preserve their content, including unrecognized stored
names, upper enablement bits and exact tuning offsets; embedded copies do not
carry standalone-file provenance. Song source metadata continues to describe the
original Song file. Reads and Song copies use internal hydration and do not
normalize those stored details. This changes construction only, not the fixed
bank or its existing editing API.


## Song-Row Tracks and Bookmarks

Each {@link SongRow} owns a fixed {@link SongRowTracks} object with keys `1`–`8`,
matching the M8 UI. Use `row.tracks[1]` for track 1. It is not a zero-based array.
Each {@link SongRowTrack} holds a validated chain reference (`00`–`FE` or `null`)
and a read-only `bookmarked` flag edited with `enableBookmark()`/`disableBookmark()`.
The slots cannot be replaced, added or removed. Each track is independently owned.

```js
const cell = {chain: null, bookmarked: false};
const row = new SongRow({
  tracks: {1:cell, 2:cell, 3:cell, 4:cell, 5:cell, 6:cell, 7:cell, 8:cell},
  bookmarkColor: 0,
});
row.tracks[1].chain = 0x02;
row.tracks[1].enableBookmark();
row.tracks[8].chain = null;
row.tracks[8].disableBookmark();
row.bookmarkColor = SongRow.resolveBookmarkColor(0x05);
row.bookmarkColor = 0x00; // Clear the row-level bookmark.
const rowCopy = row.clone();
rowCopy.tracks[1].disableBookmark(); // Original remains bookmarked.
```

{@link SongRowOptions} requires exactly eight named track inputs and the separate
row color. {@link SongRowTrackOptions} requires chain and bookmarked; passing an
existing track copies it. Parallel arrays and stored masks are not authoring inputs.

`bookmarkColor` returns the named value, or `null` for layouts without row colors.
Assignment accepts valid numeric codes or matching EnumValue objects. `00` clears
the row bookmark; `null` is not an editable choice. Unsupported layouts reject
assignment. The static `resolveBookmarkColor` accepts a code, canonical ID or exact
unambiguous label; unknown numeric results can be inspected but not assigned.
Reads and clones preserve unknown stored colors. Track edits never change color,
assign other chains, or edit original source bytes. There are no row-level
bookmark enable/disable methods.

SongOptions.rows accepts exactly 256 SongRow instances or SongRowOptions objects.
Each is copied independently. Song readers use internal row hydration; malformed
mask/flag combinations are rejected there, while original unknown color bytes
remain preserved through reads, copies and bookmark edits. No file serialization
or firmware conversion is introduced. Existing 6.5.x/6.6.x BOOKMARKS fixtures
cover boundary rows and empty chain cells; regressions also exercise all 256 masks.

## Constructing EQs

{@link EQBandOptions} takes five numeric settings. Gain is decimal (`10.50`,
not `1050`). Stored hundredths and formatting records remain internal.
{@link EQOptions} accepts three band options or existing bands, copied independently.
No defaults are inferred. These constructors validate known enum choices and authoring bounds:
frequency 20–15000 Hz, Q 1–99, and decimal gain -40 through 40.

```js
const {EQ, EQBand} = require('./dist/src');
const band = {type: EQBand.resolveType('BELL').value,
  mode: EQBand.resolveMode('STEREO').value, frequency: 1000, gain: 1.25, q: 50};
const eq = new EQ({lowBand: band, midBand: band, highBand: band});
const independentEQ = eq.clone();
eq.lowBand.gain = 13;
eq.lowBand.gain = 0.75;
// eq.lowBand.type.label and eq.lowBand.mode.label provide the human-readable names.
```

Existing EQ/EQBand instances can be copied without losing unknown stored enum
codes. New numeric options reject unknown choices. Plain adapter snapshots,
stored hundredths and display objects belong to internal hydration, not public
EQ constructors. SongOptions.eqs and the Mixer/Effects EQ constructor inputs
accept matching options or existing EQ instances. Property replacement requires
a genuine EQ instance and installs an independent copy.

Gain assignment validates finite numbers from -40 through 40 in increments
of 0.01, with no silent rounding. Invalid edits leave the band unchanged. The range follows user confirmation and the reviewed EQ extrema fixtures; the
0.01 increment is the retained API precision, not a verified UI adjustment step.
Type/mode use EnumValue labels. There is no public EQBand.display or gainHundredths.
Type, mode, frequency and Q also support validated assignment as described below.


EQ frequency/Q authoring correction: plain `EQBandOptions` require integer
frequency from 20 through 15000 Hz and integer Q from 1 through 99. These bounds
were user-confirmed on 6.6.3C. Reading and copying bands or parent Songs preserve
out-of-range stored values; gain edits do not normalize frequency or Q.
Frequency and Q setters now enforce the same authoring limits.

Observed UI steps are gain 0.25/1.00, frequency 2/variable, and Q 1/10
(small/large). Edit gestures do not establish a restricted set of stored or
API-authorable values: gain retains hundredth precision and frequency accepts
odd integers. The variable large frequency step remains uncharacterized.


Sequencing authoring bounds (user-confirmed on 6.6.3C): Chain TSP and Table N
accept 00–FF. Table N is required. Table and Phrase V accept 00–7F or unset
(`null`). Phrase N accepts the catalog's C-1 through G-B (00–7F), separately
fixture-verified note-off (80), and unset (FF). Unknown note codes cannot be
newly authored. Reads and copies preserve unknown notes and out-of-authoring
volume bytes. ChainRow and PhraseRow fields now support validated editing. Existing Table
setters enforce authoring without normalizing unrelated stored values. These
checks do not change FX bytes or infer signed transpose semantics.


## Constructing and Editing Grooves

`GrooveOptions` requires `ppq` (`Ppq.PPQ24`, `PPQ48`, `PPQ96`, or `PPQ192`) and
exactly sixteen `steps`, indexed 0–15 (M8 rows 00–0F). Each entry is the tick
count for that step: an integer 0–254 or `null` for unset (`--`). Zero skips a
Phrase step; an unset row loops groove playback to the beginning. These states
are distinct, and entries after an unset row remain stored. There are no inferred defaults or caller-supplied swing
percentages.

```js
const {Groove, Ppq} = require('./dist/src');
const groove = new Groove({
  ppq: Ppq.PPQ96,
  steps: [5, 18, ...Array(14).fill(null)],
});
console.log(groove.swing[0]); // 21.7
const grooveCopy = groove.clone();
groove.setStep(0, 18);
console.log(groove.swing[0]); // 50
grooveCopy.setStep(1, null); // independent copy; its first swing percentage is null
```

`swing` always contains eight entries for sequential, non-overlapping pairs:

| Swing index | M8 step rows |
| --- | --- |
| 0 | 00–01 |
| 1 | 02–03 |
| 2 | 04–05 |
| 3 | 06–07 |
| 4 | 08–09 |
| 5 | 0A–0B |
| 6 | 0C–0D |
| 7 | 0E–0F |

For positive, set tick counts `a` and `b`, each percentage is `100 * a / (a + b)`,
truncated to one decimal place. `null` means the UI does not display a percentage:
either or both steps are unset (`--`), or either tick count is zero. The entry
is retained as `null`, so subsequent pairs keep their indices. PPQ does not
change this ratio. Pairs after an earlier unset row still produce display
percentages when applicable; this does not imply playback reaches those rows.

These display rules come from the recorded Groove/swing captures. The manual's
Groove View and The Groove Math/s sections explain tick timing, zero and unset
playback behavior, but do not specify the percentage formula. The manual's
96-tick phrase example at 24 PPQ is not a validation constraint: other totals
intentionally allow different timing. Constructor inputs do not reproduce the
M8 editor's paired-edit or PPQ-adjustment gestures.
Use `setStep(index, value)` to edit one step with the same limits as construction.
Invalid indexes or values throw `M8ValidationError` without changing state.
Steps and swing are stable, independently owned, read-only collections: retained
references reflect subsequent edits. Swing recalculates
automatically; other steps and PPQ are unchanged. Use `setPPQ` for explicit
resolution conversion (see below); direct PPQ assignment remains unsupported.
Unknown stored selectors survive step edits, but reject PPQ conversion.
Edits do not rewrite source bytes or add file-writing support.

`new Groove(existingGroove)` and `clone()` retain an unknown original PPQ selector
privately, with public `ppq === undefined`. Plain authoring options must select a
supported PPQ. Song reads and copies retain those selectors and original source
bytes. `SongOptions.grooves` accepts exactly 32 Groove instances or GrooveOptions
objects and copies each independently. Supplying `swing` in plain options is an
error; it is derived, not editable state. Existing fixtures provide the evidence;
no new UI behavior or defaults are inferred.


## Constructing a Mixer

`MixerOptions` contains only settings: numeric volume/sends, exactly eight track
volumes, grouped analog and USB inputs, limiter controls, numeric DJ filter type and
controls, boolean `softClip`, `ott.amount`/`time`/`color`, and EQ
options or an existing EQ. All inputs are required; no defaults are inferred.
`SongOptions.mixer` accepts these options or a Mixer instance.

```js
const {Mixer, MixerLimiterParameters} = require('./dist/src');
const authoredMixer = new Mixer({
  mix: 0xe0,
  tracks: {1:{volume:0xe0}, 2:{volume:0xe0}, 3:{volume:0xe0}, 4:{volume:0xe0},
    5:{volume:0xe0}, 6:{volume:0xe0}, 7:{volume:0xe0}, 8:{volume:0xe0}},
  sends: {modFx: 0xe0, delay: 0xe0, reverb: 0xe0},
  inputs: {
    analog: {volume: 0, dualMonoVolume: null, sends: {modFx: 0, delay: 0, reverb: 0},
      dualMonoSends: {modFx: 0, delay: 0x5a, reverb: 0}},
    usb: {volume: 0, sends: {modFx: 0, delay: 0, reverb: 0}},
  },
  limiter: new MixerLimiterParameters({amount: 0, attack: 0, release: 0x10}),
  djFilter: {type: 0, cutoff: 0x80, resonance: 0},
  softClip: false, ott: {amount: 0, time: 0x80, color: 0x80},
  eq: song.mixer.eq,
});
console.log(authoredMixer.inputs.analog.dualMonoSendsVisible); // false (hidden)
console.log(authoredMixer.inputs.analog.dualMonoSends.delay); // 90 (still stored)
const mixerCopy = authoredMixer.clone();
```

Display records and input visibility are derived internally; supplying them in
plain options is an error. Only analog.dualMonoVolume supports null for the disabled
column (stored FF). Its sends remain intact even while hidden. Use display.hex for numeric formatting and analog.dualMonoSendsVisible for
visibility. OTT controls are grouped under `ott`. Output-jack volume and
live meter readings are not Song Mixer settings.

JavaScript and TypeScript constructors validate fixed collections, element
types, schema numeric limits, known DJ-filter choices, boolean soft clipping,
and the reviewed EQ authoring limits. MIX, track volume and MFX/DEL/REV sends
have UI-observed integer limits of 0–255 on 6.6.3C. Limiter, DJ filter amount/RES,
OTT and USB controls also use verified 0–255 limits. Analog volumes use 0–254,
with null additionally allowed for dual mono; DJ filter TYPE accepts 0–2.

`new Mixer(existingMixer)` and `clone()` preserve unknown stored DJ-filter and
soft-clip codes, hidden sends, and loaded EQ outliers. The copied EQ and its bands
are independent. Plain options must use known choices; hydration is internal.
Song reads and copies use that lossless path. Source bytes remain original
provenance, not regenerated output.


### Owned Mixer Parameter Groups

The naming convention is `*Parameters` for classes and `*ParametersOptions` for
constructor inputs, matching the reviewed Instrument APIs. Mixer retains its
existing property paths:

| Property | Owned class | Constructor inputs |
| --- | --- | --- |
| `sends`, `inputs.analog.sends` (and other input sends) | `MixerSendsParameters` | `MixerSendsParametersOptions` |
| `inputs.analog` | `AnalogInputParameters` | `AnalogInputParametersOptions` |
| `inputs.usb` | `USBInputParameters` | `USBInputParametersOptions` |
| `limiter` | `MixerLimiterParameters` | `MixerLimiterParametersOptions` |
| `djFilter` | `MixerDJFilterParameters` | `MixerDJFilterParametersOptions` |
| `ott` | `MixerOTTParameters` | `MixerOTTParametersOptions` |

Each constructor validates its options and supports independent copying. Mixer
accepts options or existing parameter instances and takes its own copies,
including an input's nested sends. `clone()` returns the same class with
independent owned objects. MIX, track levels, sends, input volumes, limiter, DJ
filter and OTT controls support validated editing; soft clipping uses explicit
enable/disable methods. Named components and EQ support independently copied
instance replacement, as described below.

`MixerDJFilterParameters.resolveType(numberOrName)` resolves a raw code, canonical
ID or exact M8 label. New options require a known numeric type. Existing parameter
instances copy unknown stored types losslessly; a plain options object does not
gain that privilege.

Analog input validation belongs to AnalogInputParameters; USB validation belongs
to USBInputParameters. Neither depends on an owner-supplied input role. The old
MixerInputParameters class/options and inputs.analogDualMono sibling are removed.

The earlier `MixerSendsOptions`, `MixerInputOptions`, `MixerLimiterOptions`,
`MixerDJFilterOptions` and `MixerOTTOptions` names have been replaced by the
consistent `*ParametersOptions` names, without aliases.


## Constructing Effects

`Effects` owns `ModFX`, `Delay` and `Reverb`. Each effect exposes its controls
and independently owned global `eq` directly. `DelayOptions`, `ReverbOptions`
and `ModFXOptions` accept the same flat numeric controls plus EQ options or an
existing EQ. All controls remain required; no defaults are inferred.

```js
const {Delay, ModFX, Effects} = require('./dist/src');
const delayEffect = new Delay({
  timeLeft: 0x30, timeRight: 0x30, feedback: 0x80, width: 0xff, reverbSend: 0,
  eq: song.effects.delay.eq,
});
const modFX = new ModFX({
  type: ModFX.resolveType('COMB', '6.6.2').value,
  depth: 0x40, frequency: 0x80, width: 0xff, reverbSend: 0,
  eq: song.effects.modFx.eq,
}, '6.6.2');
const authoredEffects = new Effects({
  modFx: modFX,
  delay: delayEffect,
  reverb: song.effects.reverb,
});
console.log(authoredEffects.delay.feedback); // 128
console.log(display.hex(authoredEffects.delay.timeLeft) + ':' + display.hex(authoredEffects.delay.timeRight)); // "30:30"
const independentEffects = authoredEffects.clone();
```

`ModFX` requires explicit Song schema context (`6.5.0` or `6.6.2`) for new
numeric controls. Readers use the file header automatically. COMB (03) is
recognized only in 6.6.2. `ModFX.resolveType(input, schemaVersion)` is the static
lookup; `modFx.resolveType(input)` uses the instance's retained context.
Unknown numeric codes can be inspected by resolvers, but new options require
known choices. `new Effects(options, schemaVersion)` supplies context to numeric
ModFX inputs. Existing ModFX and Effects instances retain their original context;
a conflicting version throws, because copying does not convert files.
Delay and Reverb need no schema argument for their currently supported layouts.

SongOptions.effects accepts EffectsOptions or an Effects instance. Construct
numeric ModFX or Effects explicitly with its schema context before supplying it
to Song. Each effect and EQ band is copied independently. Existing EQ instances
retain loaded outliers; fresh EQ options obey the reviewed authoring bounds.

Effects expose numeric controls and named enum values; callers cannot supply display strings
or enum-label objects. Paired controls remain separate numeric fields, including
Delay timeLeft/timeRight and Reverb decay/shimmer. Numeric setters validate the
recorded 0–255 authoring limits; type assignments validate the applicable ModFX
catalog. Owned Effects and EQ references support independently copied instance
replacement with schema compatibility checks.

Reads and clones preserve unknown ModFX codes and original schema context,
including 03 remaining unknown in 6.5.0. Individual effects, Effects and parent
Song copies retain this distinction. Source bytes remain original provenance.

The former effect `.parameters` wrappers and their six public Parameters/Options
types are removed without aliases. Instruments and modulators keep `.parameters`
because they support different control shapes. Named components such as `.eq`,
`.filter` and `.sends` remain meaningful groupings.


## Constructing MIDI Settings

`MIDISettingsOptions` takes numeric choices and boolean toggles, with no defaults.
MIDISettings owns MIDISyncParameters at syncIn/syncOut,
MIDIRecordingParameters at recording, and MIDIInputParameters at input.
Input owns eight MIDITrackInputParameters in tracks, plus mode and programChange. Each class has matching *ParametersOptions; MIDISettings uses
MIDISettingsOptions. Existing instances can be supplied and are independently
copied. Settings remain directly under `song.midiSettings`, without another parameters
wrapper. Input mode and track fields are editable; program changes use explicit
enable/disable methods.

```js
const {MIDISettings, MIDIInputParameters, MIDISyncParameters, MIDIRecordingParameters} = require('./dist/src');
const midiSettings = new MIDISettings({
  syncIn: {clock: true, transport: MIDISyncParameters.resolveTransport('TRANSPORT').value},
  syncOut: {clock: false, transport: 0},
  recording: {noteChannel: 9, velocity: true, delayKill: MIDIRecordingParameters.resolveDelayKill('BOTH').value},
  controlMapChannel: MIDISettings.resolveControlMapChannel('ALL').value,
  songRowCueChannel: 11,
  input: {tracks: Object.fromEntries(Array.from({length: 8}, (_, index) =>
    [index + 1, {channel: index + 1, instrument: 0}])),
  programChange: true,
  mode: MIDIInputParameters.resolveMode('LEGATO').value},
});
console.log(midiSettings.input.tracks[1].channel); // 1: M8 track 1
const midiCopy = midiSettings.clone();
```

`input.tracks` is a fixed object with exactly the own keys 1–8, consistent with
SongRow.tracks. It is not an array: key 0, missing entries, extra entries, and
array inputs are rejected. Each routing entry and sync/recording object is owned
independently. Original stored channels and instrument arrays are still read in
track order; no storage layout changes.

Constructors accept channels 0–16 and track instruments 0–127. On 6.6.3C the
user reports REC.NOTE CHAN and SONGROW CUE CH as OFF–16, track CHAN as decimal
00–16, and INST# as hexadecimal 00–7F. Mapping OFF to numeric zero in the first
two fields remains an inference, not fixture-verified. Zero is provisionally
accepted by the numeric API; no OFF label is assigned to those fields. Track
channel zero remains numeric 0 and is not described as OFF. Control-map channel
has its own verified catalog: OFF (0), channels 1–16, and ALL (17); that catalog
is not applied to the other channel fields.

Static resolvers accept a numeric byte, canonical ID or exact label. The
matching constructor inputs accept known numeric choices only; pass a resolver's
`.value` when authoring. New toggles must be booleans. Reads and independent
parameter/MIDISettings/Song copies preserve unknown toggle codes, enum codes,
and channel/index outliers. Plain options cannot use unknown wrappers to bypass
authoring limits. Source bytes remain original provenance.

`SongOptions.midiSettings` accepts MIDISettingsOptions or a MIDISettings instance.
Sync clock and transport remain separate; no unverified combined UI label is
invented. CTRL SURFACE remains unmapped. MIDI mapping construction is described
below. This slice does not process MIDI events or add writing.

## Constructing MIDI Mappings

Use `song.setMIDIMapping(index, options)` to install a mapping at a zero-based
slot (00–7F). The Song supplies destination context; no instrument type hint is
accepted. Inputs use numeric codes. Channel, control and range can be edited
on the mapping; replace the complete mapping to change its destination.

```js
const {MIDIMapping} = require('./dist/src');
const mappingSong = readSong(readFileSync('MIDI_ALL.m8s'));
const instrumentGroup = MIDIMapping.resolveGroup('I').value;
const cutoffCode = mappingSong.resolveMIDIMappingParameter(instrumentGroup, 0, 'CUTOFF').value;
const cutoffMapping = mappingSong.setMIDIMapping(0, {
  channel: MIDIMapping.resolveChannel('AL').value,
  control: MIDIMapping.resolveControl('004').value,
  range: {minimum: 0xFF, maximum: 0x00},
  destination: {group: instrumentGroup, index: 0, parameter: cutoffCode},
});
console.log(cutoffMapping.channel.label); // AL
console.log(cutoffMapping.control.label); // 004
console.log(cutoffMapping.destination.label); // I00:CUTOFF
console.log(cutoffMapping.resolveParameter('CUTOFF').value); // 9
const mappingSongCopy = mappingSong.clone();
mappingSong.clearMIDIMapping(0); // The copy still has its mapping.
```

`MIDIMappingOptions` contains `channel`, `control`, `range` and `destination`.
`MIDIMappingDestinationOptions` contains `group`, `index` and `parameter`.
`MIDIMappingRange.minimum` and `.maximum` are ordered endpoints: the names do
not require ascending values. FF→00 and 40→40 are valid. Inputs reject raw
records, display strings, enum objects and live V. For explicit construction,
`new MIDIMapping(options, song)` creates a context-bound mapping without
installing it; `setMIDIMapping` copies and validates it before installation.

The static resolvers `resolveChannel`, `resolveControl`, `resolveGroup` and
`resolveEQTarget` accept numeric bytes, canonical IDs or exact case-sensitive
labels. Numeric unknowns are returned unlabeled for inspection; constructors
reject them. Channels are 1–16 or 17 (AL). Controls are CC 0–127 or 128/129
(T:X/T:Y). Channel/control getters return EnumValue objects, so use `.value`
for the byte and `.label` for M8 text. This replaces the previous numeric
channel and mixed numeric/enum control getters. The generic `.display` object
is removed; use `display.hex` for range endpoints and `destination.label` for
the contextual destination text.

Instrument parameters resolve from the Song's actual instrument, including
Sampler play mode and modulator slots/types. Mixer, Effects and EQ use their
own catalogs. Changing instrument settings updates subsequent destination
lookups; a previously stored parameter that becomes unsupported stays numeric
and unlabeled. Changing context does not rewrite its bytes or block an otherwise
valid instrument edit. A saved destination object is an immutable snapshot;
read `mapping.destination` again for the latest interpretation.

The fixed 128-slot `song.midiMappings` collection rejects direct replacement,
resizing and wrong element types. Use `clearMIDIMapping` for an unused slot
represented by null. Replacement is atomic and validates against the receiving
Song even when given a mapping from another Song. Duplicate destinations are
rejected, not silently moved; clear the other slot first. This is the API's
explicit policy, not a reproduction of M8's UI overwrite behavior.

Reading and cloning preserve unknown stored choices, endpoints and duplicate
stored destinations. A mapping's `clone()` copies its numeric data but retains
the same Song context. `song.clone()` instead binds its mappings to its own
independent instruments. No mapping accepts a forged type hint. Original file
bytes remain in metadata, including bytes in inactive mapping records; there
is no MIDI event processing or file writer in this slice.


### Destination Lookup and Instrument Replacement

Every access to `mapping.destination` computes a fresh immutable result from
its numeric group/index/parameter and the current owning Song. The getter
selects the applicable catalog, resolves the parameter label, and formats the
prefix (for example I00) and label. It does not cache results. A previously
retained destination object remains a snapshot; access the getter again after
instrument edits to obtain current labels.

Song.setInstrument implements the approved replacement policy: mappings for the
replaced instrument index, including its modulators, are cleared. MIDI_REPL_A/B/C
verify TYPE change and same-type loading on 6.6.3C; applying the rule to every
replacement, including None and other indices, is the accepted API contract.
Ordinary parameter edits and reads/clones do not trigger that cleanup. See
[slot replacement](#replacing-an-instrument-slot) for copying and context rules.


## Constructing Phrases

`PhraseRowOptions` takes a numeric note code, an instrument reference (0–127 or
null), a volume (0–127 or null), and exactly three FX inputs. The `note` getter
returns an immutable `PhraseNote` named value; its setter accepts a known numeric
code. Use
`PhraseRow.resolveNote(codeOrName).value` to author by code, canonical ID or exact
M8 label; callers do not build label objects.

```js
const { Phrase, PhraseRow } = require('./dist/src');
const phraseRow = new PhraseRow({
  note: PhraseRow.resolveNote('C-4').value,
  instrument: 0,
  volume: 0x40,
  fx1: {command: 0xFF, value: 0}, fx2: {command: 0xFF, value: 0}, fx3: {command: 0xFF, value: 0},
});
const authoredPhrase = new Phrase({rows: Array(16).fill(phraseRow)});
const phraseCopy = authoredPhrase.clone();
phraseCopy.rows[0].fx1.value = 0x20;
console.log(authoredPhrase.rows[0].fx1.value); // 0
console.log(phraseRow.note.label); // C-4
```

Notes 00–7F, note-off 80 and unset FF are authorable; note unset uses the catalog
code FF, not null. The resolver returns unnamed results for unknown numeric
bytes, but new row options reject those choices. Reads, existing-row copies and
clones retain unknown notes, instrument references and volume outliers. Creating
plain numeric options from those values applies authoring validation again.

`PhraseOptions.rows` accepts sixteen explicit inputs or existing PhraseRow
instances. Every row owns three independent editable FX objects, including when
the same input row is repeated. Rows and FX collections are fixed. Note, instrument and volume have validated
setters as described below. Unknown FX bytes remain valid stored
bytes and all existing command selection/resolution rules are unchanged.

`PhraseRow.clone()` independently copies its FX. `Phrase.clone()` independently
copies rows/FX and retains references to the same instrument context; it does
not clone that bank. For the existing detached-copy behavior use
`new Phrase(existingPhrase)`; pass a bank as the second argument to choose an
explicit context. Song construction accepts phrase options or instances and
binds the copied phrases to its own instrument bank. Original Song bytes remain
unchanged; no playback simulation or writer is added.

## Constructing Chains

Use ChainRowOptions with phrase (0–254, or null for unset) and transpose (0–255).
ChainOptions requires exactly sixteen complete rows. Existing ChainRow objects
are also accepted and copied independently; a Chain never shares row objects
with its inputs. Chain.clone() and ChainRow.clone() create independent copies.
Their phrase and transpose controls are editable; the row collection cannot be
resized or replaced. New options reject unknown keys and invalid values with
M8ValidationError; an invalid nested row reports its index in the error path.
SongOptions.chains accepts exactly 255 ChainOptions or Chain objects, also copied.
No default rows or file writer are introduced.


## Editing Chain Rows

`ChainRow.phrase` accepts a phrase index from 0 through 254, or null to clear it.
`ChainRow.transpose` accepts an integer from 0 through 255 and cannot be unset.
Use the numeric M8 offset; no signed interpretation is applied. Both setters
validate before changing state, in JavaScript as well as TypeScript.

```js
const editedChainRow = song.chains[0].rows[0];
editedChainRow.phrase = 0xFE;
editedChainRow.transpose = 0xFF;
const chainCopy = song.chains[0].clone();
chainCopy.rows[0].phrase = null; // The original remains FE.
chainCopy.rows[0].transpose = 0;
```

An invalid assignment throws M8ValidationError with the field path and expected
range, leaving both controls unchanged. Chain, ChainRow and Song copies own their
rows independently. References and fixed collection sizes remain protected;
edit the row fields rather than replacing entries. Original source bytes remain
provenance and are not rewritten by edits. Phrase row editing is described below.


## Editing Phrase Rows

PhraseRow.note returns an immutable named value; assign a numeric known code to
edit it. Pitched notes use 00–7F, note-off is 80, and unset is FF. Resolve an exact
M8 label or canonical ID with PhraseRow.resolveNote(...).value. Assigning null,
a label string or a caller-built EnumValue directly is invalid.

```js
const editedPhraseRow = song.phrases[0].rows[0];
editedPhraseRow.note = PhraseRow.resolveNote('F-3').value;
editedPhraseRow.instrument = 0;
editedPhraseRow.volume = 0x60;
const phraseEditCopy = song.phrases[0].clone();
phraseEditCopy.rows[0].note = 0x80; // OFF, without editing the original.
phraseEditCopy.rows[0].instrument = null;
phraseEditCopy.rows[0].volume = null;
```

Instrument and volume setters accept 0–127 or null to clear. Each setter validates
before changing state; invalid assignments leave all controls and FX unchanged.
Unknown stored note, instrument and volume codes survive unrelated edits and
row/Phrase/Song copies. Setting the same unknown code through a public setter is
still rejected. A previously obtained note value remains an immutable snapshot.

The three FX slots and sixteen Phrase rows remain fixed. FX editing is unchanged.
Instrument edits immediately affect container-level FX resolution because it
reads the current Phrase rows and Song bank, including carry from preceding rows.
Clearing an explicit instrument may reveal preceding context or leave it unknown;
it never clears FX bytes. Existing conservative context barriers still apply.
No playback simulation or transient device label cache is added. Source bytes
remain original provenance, and copies own their row controls and FX independently.

## Editing Mixer Levels and Sends

```js
const editedMixer = song.mixer;
editedMixer.mix = 0xE0;
editedMixer.tracks[1].volume = 0x80; // M8 track 1
editedMixer.sends.modFx = 0x20;
editedMixer.sends.delay = 0x40;
editedMixer.sends.reverb = 0x60;
const independentMixer = editedMixer.clone();
independentMixer.tracks[1].volume = 0;
```

All levels accept integers 0–255. Invalid types or fractional/out-of-range levels
throw `M8ValidationError` without changing state. `tracks` is a fixed object
with exactly keys 1–8, matching `SongRow.tracks` and the M8 track numbers.
Each entry is a `MixerTrack`: read or edit `mixer.tracks[3].volume`. JavaScript
requires brackets for numeric property names. Tracks cannot be replaced, added,
or deleted, and the collection cannot be replaced. Previously obtained track
references remain live and reflect edits to that track.

`MixerTrackOptions` requires `volume`; `new MixerTrack({volume: 0x80})`,
`new MixerTrack(existingTrack)` and `track.clone()` produce independent objects.
`MixerOptions.tracks` requires exactly eight own keys 1–8 containing track options
or instances; the Mixer copies them independently. Arrays, missing/extra keys,
and bare numeric entries are rejected. The removed `trackVolumes` and
`setTrackVolume()` APIs have no compatibility aliases.

Format track levels with `display.hex(mixer.tracks[3].volume)`. The internal schema
adapter retains its original ordered eight-element volume array; the public
track model does not change bytes, track ordering or fixture interpretation.

The shared `MixerSendsParameters` setters also edit input sends, for example
`mixer.inputs.analog.dualMonoSends.delay = 90`. Hidden sends remain stored and
editable; visibility never clears or substitutes their values. Input volume editing is described below. Use `display.hex` for numeric levels.
`analog.dualMonoSendsVisible` reports the current dual-mono column visibility;
formatted snapshots are not part of the Mixer/input API.

Mixer and Song copies own independent track collections, track objects, send groups and EQs.
Editing levels does not normalize unrelated unknown DJ-filter or soft-clip codes,
or change original source bytes. No serialization or new playback behavior is
introduced. Limits come from the user's 6.6.3C UI observations; fixture and
synthetic checks verify both supported layouts without claiming a separate
6.5.x UI boundary observation.

The main MIX control is named `mixer.mix` (and `MixerOptions.mix`). It is stored in the Song. The former Mixer.volume name
has no alias; track/input volume properties retain their names. OUTPUT VOL
controls the device output jack and is not represented by this Song property.

### OTT Ownership

`mixer.ott` is a `MixerOTTParameters` containing `amount`, `time` and `color`.
`MixerOptions.ott` accepts complete `MixerOTTParametersOptions` or an existing
instance and copies it independently. The former numeric OTT input and
`ottDetails` property are removed without aliases. Assignment copies an OTT instance independently; amount, time and color support
validated integer 0–255 editing. Use the shared
`display.hex` helper for individual OTT controls; there is no component display
property.

Reading combines the amount in the Mixer record with time/color from the Scope
record. Copies preserve all values and original source bytes; their different
storage locations are an internal adapter concern, not public constructor inputs.

## Editing Analog and USB Inputs

```js
song.mixer.inputs.analog.volume = 0xFE;
song.mixer.inputs.analog.dualMonoVolume = null;
song.mixer.inputs.analog.dualMonoSends.delay = 0x5A;
song.mixer.inputs.usb.volume = 0xFF;
const inputCopy = song.mixer.inputs.analog.clone();
inputCopy.dualMonoVolume = 0; // reveals its independent retained send values
```

AnalogInputParameters owns `volume`, `dualMonoVolume`, `sends` and `dualMonoSends`.
Both volume settings accept integers 0–254; only dualMonoVolume accepts null for
unset. USBInputParameters owns `volume` (integer 0–255) and `sends`; USB FF is a
normal level. Fresh constructor inputs follow the same validation as setters.
Invalid edits throw M8ValidationError without changing state.

Setting dualMonoVolume to null makes `analog.dualMonoSendsVisible` false but
preserves the owned `analog.dualMonoSends` object and all its editable values.
Zero is a visible volume. Render null as `--`; use `display.hex` for numeric
volumes and sends. Left analog and USB sends remain visible at every valid level.
Both input objects and send groups are independently copied, including assignment.

```js
const analog = song.mixer.inputs.analog;
console.log(analog.dualMonoVolume === null ? '--' : display.hex(analog.dualMonoVolume));
if (analog.dualMonoSendsVisible) {
  console.log(display.hex(analog.dualMonoSends.delay));
}
```

Reads and copies retain a stored analog volume FF even though new analog FF
assignments are invalid. Other edits never normalize that outlier. Dual-mono
stored FF maps to null and projects back to FF internally. Source bytes stay
original; this adds no writer. Limits are user-observed on 6.6.3C, while synthetic
preservation checks cover both supported layouts.

## Editing Limiter Controls

```js
const limiter = song.mixer.limiter;
limiter.amount = 0x80;
limiter.attack = 0x10;
limiter.release = 0x40;
const limiterCopy = limiter.clone();
limiterCopy.amount = 0;
```

`amount` (LIM), `attack` (ATK) and `release` (REL) accept integers 0–255,
matching the user's 6.6.3C UI observations. There are no unset or special choices.
Constructors and setters enforce the same bounds in JavaScript and TypeScript;
invalid assignments throw M8ValidationError without changing state.

The owned `mixer.limiter` accepts independently copied MixerLimiterParameters instances. `clone()` and constructor
copies are independent, including through Mixer and Song copies. Other stored
controls and original source bytes are unaffected. Use `display.hex(mixer.limiter.amount)` to format the amount. This adds no writer or inferred gain/time conversion.

## Editing the DJ Filter

```js
const {MixerDJFilterParameters} = require('./dist/src');
const djFilter = song.mixer.djFilter;
djFilter.type = MixerDJFilterParameters.resolveType('LOWPASS:BANDSTOP').value;
djFilter.cutoff = 0x80;
djFilter.resonance = 0x40;
const djFilterCopy = djFilter.clone();
djFilterCopy.cutoff = 0;
```

Import `MixerDJFilterParameters` from the package alongside your reader.
The type getter returns an EnumValue; its setter accepts only known numeric
codes 0–2. DJF cutoff and RES accept integer 0–255, with no unset choice, as
observed on 6.6.3C. Invalid edits throw M8ValidationError without changing state.
Unknown types read from files survive cutoff/resonance edits and independent
cloning, but cannot be newly assigned to the type property. Whole-filter replacement
also preserves unknown stored types. Mixer and Song copies own independent
filters. Original source bytes remain unchanged; this does not write a file.

## Editing OTT Controls

```js
const {display: ottDisplay} = require('./dist/src');
const ott = song.mixer.ott;
ott.amount = 0x80;
ott.time = 0x10;
ott.color = 0x40;
const ottCopy = ott.clone();
ottCopy.amount = 0;
console.log(ottDisplay.hex(ott.time), ottDisplay.hex(ott.color));
```

All three setters accept integers 0–255, with no unset or special choices,
as observed on 6.6.3C. Invalid edits throw M8ValidationError without changing
state. TIME is kept in M8 units; COLOR is an OTT control, not a Theme color.
OTT, Mixer and Song copies are independent. Use `display.hex(ott.time)` and
`display.hex(ott.color)` for hexadecimal text. Original source bytes are
preserved. Editing does not write a file.

## Enabling and Disabling Soft Clipping

```js
song.mixer.enableSoftClip();
const softClipCopy = song.mixer.clone();
softClipCopy.disableSoftClip();
console.log(song.mixer.softClip); // true
console.log(softClipCopy.softClip); // false
```

`softClip` is read-only. Use `enableSoftClip()` and `disableSoftClip()` to
change it; repeated calls are safe and leave it in the requested state.
Known stored values read as booleans. An unknown stored value remains an
immutable `{kind: 'unknown', value}` record through unrelated edits and copying
until either method explicitly replaces it with true or false. Mixer and Song
copies remain independent, and original source bytes stay unchanged. Constructor
options still require a boolean for newly authored settings. These methods do
not write a file.

## Editing ModFX

```js
const modFx = song.effects.modFx;
modFx.type = modFx.resolveType('FLANGER').value;
modFx.depth = 0x80;
modFx.frequency = 0x40;
modFx.width = 0xFF;
modFx.reverbSend = 0x20;
const modFxCopy = modFx.clone();
modFxCopy.depth = 0;
```

Numeric controls accept integer 0–255 with no unset choices. Type assignments
must be known in the object's retained Song schema: 6.5.0 supports codes 0–2;
6.6.2 also supports 03 COMB. Use the instance `resolveType` for its own schema,
or `ModFX.resolveType(input, schemaVersion)` for an explicit lookup. Assign the
resolved numeric value; the getter returns an EnumValue. Unknown stored codes
survive unrelated edits and cloning, but cannot be newly assigned.

Invalid edits throw M8ValidationError without changing state. ModFX, Effects and
Song copies retain schema context and independently own controls and EQ bands.
Original source bytes remain unchanged. Use display.hex for numeric controls and the existing type EnumValue for labels. Editing does not convert schemas or write a file.

## Editing Delay

```js
const delay = song.effects.delay;
delay.timeLeft = 0x10;
delay.timeRight = 0x20;
delay.feedback = 0x40;
delay.width = 0xFF;
delay.reverbSend = 0x80;
const delayCopy = delay.clone();
delayCopy.feedback = 0;
```

All five setters accept integers 0–255, with no unset or special choices, as
observed on 6.6.3C. TIME values remain M8 numeric controls; no physical time unit
is inferred. Invalid assignments throw M8ValidationError without changing state.
Delay, Effects and Song copies independently own their controls and EQ bands;
the EQ reference accepts validated EQ-instance replacement with independent copying. Use display.hex for current values. Original source bytes and unrelated unknown settings remain
unchanged. Editing does not write a file.

## Editing Reverb

```js
const reverb = song.effects.reverb;
reverb.roomSize = 0x80;
reverb.decay = 0x40;
reverb.shimmer = 0x20;
reverb.depth = 0x10;
reverb.frequency = 0x08;
reverb.width = 0xFF;
const reverbCopy = reverb.clone();
reverbCopy.decay = 0;
```

All six setters accept integers 0–255 with no unset or special choices, as
observed on 6.6.3C. DECAY and SHIMMER remain independent values despite sharing
a display row. No physical-unit conversion is inferred. Invalid assignments
throw M8ValidationError without changing state. Reverb, Effects and Song copies
independently own controls and EQ bands; the EQ reference accepts validated EQ-instance replacement with independent copying.
Use display.hex for current values. Original source
bytes and unrelated unknown settings remain intact. Editing does not write a file.

## Editing MIDI Sync

```js
const incomingSync = song.midiSettings.syncIn;
incomingSync.enableClock();
incomingSync.transport = MIDISyncParameters.resolveTransport('TRANSPORT+SPP').value;
const syncCopy = incomingSync.clone();
syncCopy.disableClock();
song.midiSettings.syncOut.disableClock();
```

Both sync directions use the same API. Clock methods are idempotent and do not
change transport. The read-only clock getter returns a boolean or an immutable
unknown stored value. The transport getter returns an EnumValue; assignments
accept only numeric codes 0–2. Invalid assignments throw M8ValidationError without
changing state. Resolve labels before assigning their numeric value.

Unknown clock and transport codes survive reading, unrelated edits and cloning
until that control is explicitly changed. Sync components, MIDISettings and Song
copies remain independent. Owned sync references can be replaced with independently copied MIDISyncParameters instances. Source bytes
stay unchanged; editing does not write a file or add combined UI formatting.

## Editing MIDI Recording

```js
const recording = song.midiSettings.recording;
recording.noteChannel = 16;
recording.enableVelocity();
recording.delayKill = MIDIRecordingParameters.resolveDelayKill('BOTH').value;
const recordingCopy = recording.clone();
recordingCopy.disableVelocity();
```

Channels accept integers 0–16. The existing zero-as-OFF interpretation remains
inferred; no OFF label is added. Velocity is read-only and edited through explicit,
idempotent methods. Delay/kill accepts known numeric codes 0–3; resolve labels
before assignment. Invalid edits throw M8ValidationError without changing state.

Stored channel outliers and unknown velocity or delay/kill codes survive reading,
unrelated edits and independent component, MIDISettings and Song copies until
that control is explicitly changed. Recording references accept independently copied MIDIRecordingParameters instances.
Original source bytes stay unchanged. Editing does not write a file.

## Editing MIDI Input

```js
song.midiSettings.input.mode = MIDIInputParameters.resolveMode('POLY').value;
song.midiSettings.input.enableProgramChange();
song.midiSettings.input.tracks[1].channel = 16;
song.midiSettings.input.tracks[1].instrument = 0x7F;
const midiInputCopy = song.midiSettings.input.clone();
midiInputCopy.disableProgramChange();
midiInputCopy.tracks[1].channel = 0;
```

`input` owns a fixed tracks object with exactly keys 1–8. Individual track slots
cannot be replaced, added or removed. The complete input can be replaced with an
independently copied MIDIInputParameters instance. Each track accepts integer channels 0–16
and instrument indices 0–127. Channel zero is `00`, not OFF. Input mode accepts
known numeric codes 0–2; use `MIDIInputParameters.resolveMode` for labels and IDs.
Program-change state is read-only, edited through idempotent enable/disable methods.
Invalid edits leave state unchanged. Out-of-range stored track values and unknown
mode/toggle values survive unrelated edits and independent input/MIDISettings/Song
copies until explicitly changed. Original source bytes are preserved.

Constructor inputs use the same `input: {tracks, mode, programChange}` structure.
The old `midi.trackInput`, `midi.mode`, `midi.programChange`, and
`MIDISettings.resolveMode` are removed without aliases. Sync and recording keep
their existing placement. Internal adapters retain the original flat file layout;
this change does not write or convert files.

## Editing MIDI Channel Controls

```js
song.midiSettings.controlMapChannel = MIDISettings.resolveControlMapChannel('ALL').value;
song.midiSettings.songRowCueChannel = 16;
const midiChannelCopy = song.midiSettings.clone();
midiChannelCopy.controlMapChannel = MIDISettings.resolveControlMapChannel('OFF').value;
midiChannelCopy.songRowCueChannel = 0;
```

Control-map channel assignments accept known numeric codes: 0 OFF, channels 1–16,
and 17 ALL. The getter returns an EnumValue; resolve names before assigning their
numeric value. Song-row cue channel accepts integers 0–16. Zero-as-OFF remains
inferred for cue channels, so no OFF label is added to that numeric property.

Invalid assignments throw M8ValidationError without changing state. Unknown
control-map codes and out-of-range cue values survive reading, unrelated edits
and independent MIDISettings/Song copies until explicitly changed. Owned components
and original source bytes remain intact. Editing does not write a file.

## Editing MIDI Mapping Controls

```js
const editableMapping = mappingSongCopy.midiMappings[0];
editableMapping.channel = MIDIMapping.resolveChannel('01').value;
editableMapping.control = MIDIMapping.resolveControl('T:X').value;
editableMapping.range = {minimum: 0xFF, maximum: 0x00};
const editedMappingCopy = editableMapping.clone();
editedMappingCopy.range = {minimum: 0x40, maximum: 0x40};
```

Channel assignments accept 1–16 or 17 AL. Zero is not an active mapping channel;
use `song.clearMIDIMapping(index)` to clear a slot. Control accepts ordinary CCs
0–127, T:X (128) and T:Y (129). Getters return EnumValues; resolve labels before
assigning numeric values. Assign the complete range pair, with each endpoint an
integer 0–255. Reversed and equal ranges are permitted; individual endpoints are
read-only. Caller inputs are copied and invalid edits leave the mapping unchanged.

These edits preserve unknown destinations and unrelated stored outliers without
revalidating them. The mapping retains its owning Song, so destination labels keep
following current instrument and modulator context. Mapping clones retain that
owner; Song clones bind independent mappings to the cloned Song. Destination
changes use validated `mapping.destination` assignment; `setMIDIMapping`
replaces an entire slot. Both enforce Song context and duplicate checks.
Original source bytes remain unchanged. Editing does not write a file.

## Converting Groove PPQ

```js
const ppqCopy = song.grooves[0].clone();
ppqCopy.setPPQ(192);
```

Use `setPPQ(24 | 48 | 96 | 192)` rather than assigning `ppq`. Conversion
visits successive supported resolutions. Each increase doubles step counts;
counts above 254 become null (M8 unset). Each decrease halves counts with
nearest-integer rounding, ties to even. Null remains null and all sixteen steps
are processed, including those after an unset step. Swing is recomputed.
Intermediate rounding matters: 192 → 24 converts 5 → 2 → 1 → 0. Overflow
is lossy; later decreases cannot recover an unset value.

An unchanged target is a no-op. Invalid targets and unknown source PPQ throw
M8ValidationError without changing state. Reading and cloning still preserve
unknown selectors. Copies remain independent and source bytes are unchanged.

6.6.3C fixtures verify ordinary increases through 192, sampled 48 → 24 rounding,
and sampled 24 → 48 overflow. The same rounding/overflow rules at other
resolutions and on 6.5.x are inferred. Multi-transition sequencing is the explicit
API contract, not evidence of a direct M8 jump between nonadjacent resolutions.

## Replacing an Instrument Slot

```js
const replacementCopy = song.clone();
const installedInstrument = replacementCopy.setInstrument(0, song.instruments[1]);
```

`setInstrument(index, instrument)` accepts an index 0–127 and a concrete
Instrument instance, including None. It returns an independent installed copy.
Modulators and the instrument's table belong to that copy. An active replacement
also copies its table into the corresponding separate Song table slot; those
objects remain independent. None leaves the separate Song table slot intact.
This is an explicit table-copy contract, not a claim about every M8 None operation.

Every mapping with instrument destination group and the replaced index becomes
null, including modulator destinations and unknown parameter codes. Same-type,
same-instance and None replacements all trigger this cleanup. Other instrument
slots and destination groups remain unchanged; mapping slots are not compacted.
Replacing again cannot revive removed mappings. Detached mapping objects already
held by callers are not reinstalled. Ordinary parameter edits, reading and cloning
do not trigger cleanup.

Instrument and table banks remain stable read-only collections; retained bank
references reflect replacement. Other entries retain their identities. Phrase FX
resolution uses the new instrument bank without rewriting FX bytes. Invalid
inputs leave all banks unchanged. Song clones independently copy replacements
and bind mapping/Phrase context to the cloned Song.

TYPE change and same-type file loading were verified on 6.6.3C with MIDI_REPL_A/B/C.
Applying cleanup to every replacement is the accepted API contract, including
None and nonzero slots. Inactive fixture records retain residual bytes, but these
are not active public mappings. Original source bytes remain provenance, and no
writer is added. Instrument schema provenance and EQ references are copied as-is;
this API does not perform firmware conversion or reproduce M8 file-import EQ resets.


## Song Scale Slot Replacement

`Song.setScale(index, scale)` accepts a zero-based slot 0–15 and a `Scale`
instance, installs an independent lossless copy, and returns that installed copy.
Construct options with `new Scale(...)` first. Invalid indexes or non-Scale inputs
throw `M8ValidationError` before changing the bank. The sixteen-entry bank remains
fixed; retained `song.scales` references reflect replacement. Other slots retain their identities.

The Song key and selected slot stay unchanged. Replacing the selected slot updates
`song.scale` and `song.scaleNoteDisplay(...)` immediately. Replacement does not
change MIDI mappings, instruments or other resources. Stored tuning/interval
outliers, tuning precision and unknown enablement-mask bits survive replacement
and subsequent Song cloning. Authoring setters still enforce their existing limits.
The supplied Scale and its intervals are not shared with the installed copy.
Original source bytes remain provenance, not a serialization of the edited Song.
This is an API ownership contract checked with existing 6.5.x/6.6.x Songs and a
standalone Scale, plus synthetic outliers; it does not claim new device behavior.

```js
const scaleReplacementSong = song.clone();
const replacementScale = new Scale({name: 'CUSTOM'});
const installedScale = scaleReplacementSong.setScale(15, replacementScale);
scaleReplacementSong.scaleIndex = 15;
installedScale.intervals[0].offset = 0.25;
// replacementScale is unchanged; scaleReplacementSong.scale is installedScale.
```


## Song Groove Slot Replacement

`Song.setGroove(index, groove)` requires a zero-based slot 0–31 and a `Groove`
instance. It installs and returns an independent lossless copy; construct plain
options with `new Groove(...)` first. Invalid inputs throw `M8ValidationError`
before changing the bank. The 32-slot bank remains fixed; previously obtained
bank arrays retain identity and reflect replacements. Other slots retain identity, and Song groove selection,
other resources and original source bytes stay unchanged.

Replacement copies all sixteen TIC values without conversion, including zero,
unset and values after unset. Swing is derived from those values. Unknown stored
PPQ selectors survive replacement, step edits and Song cloning; `setPPQ` still
rejects conversion from unknown PPQ. There are no additional out-of-range TIC
bytes: 00–FE are counts and FF is unset. Regression checks reuse the GROOVES,
PPQ and swing fixtures, with synthetic unknown-selector bytes. This is an API
ownership contract, not a new observation of M8 import behavior or a writer.

```js
const grooveReplacementSong = song.clone();
const installedGroove = grooveReplacementSong.setGroove(31, song.grooves[0]);
installedGroove.setStep(0, 7); // Does not edit song.grooves[0].
grooveReplacementSong.groove = 31; // Selection is a separate edit.
```


## Song Instrument EQ Slot Replacement

`Song.setEQ(index, eq)` accepts a zero-based instrument EQ slot 0–127 and an
`EQ` instance, installs an independent copy of all three bands, and returns it.
Construct plain options with `new EQ(...)` first. Invalid inputs throw
`M8ValidationError` before changing the bank. The 128-slot bank stays fixed;
retained `song.eqs` collections reflect replacements. Other slots retain identity.

Unknown stored type/mode codes and frequency, gain and Q outliers survive
replacement and Song cloning. Gain setters retain their authoring validation;
replacement does not normalize values. Instrument EQ references, MIDI mappings,
the four global EQs and unrelated Song resources remain unchanged. Original source
bytes remain provenance, not serialized edits. Existing EQS and global EQ fixtures
plus synthetic outlier bytes support these checks. This is an API ownership
contract, not new evidence of M8 import behavior or file-writing support.

```js
const eqReplacementSong = song.clone();
const installedInstrumentEQ = eqReplacementSong.setEQ(127, song.eqs[0]);
installedInstrumentEQ.lowBand.gain = 0.75; // Leaves song.eqs[0] unchanged.
// Assign instrument.eqIndex separately when you want to select this EQ slot.
```


## Song Chain Slot Replacement

`Song.setChain(index, chain)` requires a zero-based Chain slot 0–254 (00–FE)
and a `Chain` instance. It installs and returns an independent copy of all sixteen
rows; construct plain options with `new Chain(...)` first. Invalid input throws
`M8ValidationError` before changing the bank. The 255-slot bank stays fixed;
retained `song.chains` collections reflect replacements. Other slots retain identity.

All phrase references and transpose bytes survive replacement and Song cloning,
including unset phrase references and stored rows after unset. References are
copied numerically: Phrase definitions are not imported or remapped. Song-row
chain references, bookmarks and unrelated resources remain unchanged. Original
source bytes stay provenance, not serialized edits. Existing CHAINS and DEFAULT
fixtures for the supported layouts plus synthetic full-byte boundary checks
verify this API ownership contract. No new device import behavior or writing is
claimed.

```js
const chainReplacementSong = song.clone();
const installedChainCopy = chainReplacementSong.setChain(254, song.chains[0]);
installedChainCopy.rows[0].transpose = 12; // Leaves song.chains[0] unchanged.
chainReplacementSong.rows[0].tracks[1].chain = 254; // Referencing it is a separate edit.
```


## Song Phrase Slot Replacement

`Song.setPhrase(index, phrase)` accepts a zero-based slot 0–254 (00–FE) and a
`Phrase` instance. It installs and returns a lossless copy with sixteen independent
rows and three independent FX per row. Construct options with `new Phrase(...)`
first. Invalid input throws `M8ValidationError` before changing the fixed bank.
Retained `song.phrases` collections reflect replacements.
Other slots, Chain references and unrelated resources retain their state/identity.

FX resolution uses the destination Song's instrument bank under the existing
conservative Phrase context rules. Later instrument replacements refresh that
context; Song clones bind their Phrase copies to their own instruments. Numeric
instrument references are neither remapped nor imported. Unknown note codes,
stored instrument/volume outliers and every FX command/argument byte survive
replacement and cloning. Missing context does not invalidate or clear FX bytes.
Original source bytes remain provenance. PHRASES, DEFAULT and FX_CTX_A/B/C
fixtures plus synthetic outliers verify this API contract without adding playback
simulation, new M8 import claims or file writing.

```js
const phraseReplacementSong = song.clone();
const installedPhraseCopy = phraseReplacementSong.setPhrase(254, song.phrases[0]);
installedPhraseCopy.rows[0].volume = 0x7F; // The supplied Phrase is unchanged.
phraseReplacementSong.chains[0].rows[0].phrase = 254; // Referencing it is separate.
```


## Song Table Slot Replacement

`Song.setTable(index, table)` accepts a zero-based slot 0–255 (00–FF) and a
`Table` instance. It installs and returns a lossless copy with sixteen independent
rows and three independent FX per row. Construct options with `new Table(...)`
first. Invalid input throws `M8ValidationError` before changing the fixed bank.
Retained `song.tables` collections reflect replacements.
Other slots and unrelated Song resources retain their state and identity.

Installed tables have no default instrument, even when copied from an
instrument-owned table. Supply an instrument explicitly to `resolveFX` or
`fxCommandDisplay` for instrument-specific and instrument-modulator commands.
The override applies only to that call. Shared commands need no instrument;
missing context leaves stored bytes unchanged. Cloning preserves the lack of a
default owner. No instrument is inferred from the table slot or imported.

Stored transpose bytes, volume outliers and every FX command/argument byte survive
replacement and cloning. Instrument-owned tables remain separate and unchanged;
replacing a Song table does not synchronize them. Original source bytes remain
provenance. Existing TABLES, DEFAULT, SAM_TABLE and WAV_TABLE fixtures plus
synthetic volume outliers verify this API ownership contract, not new M8 import
behavior, playback simulation or writing.

```js
const tableReplacementSong = song.clone();
const installedTableCopy = tableReplacementSong.setTable(255, song.tables[0]);
installedTableCopy.rows[0].volume = 0x7F; // The supplied Table is unchanged.
const tableEditingInstrument = tableReplacementSong.instruments[0];
const tableCommandLabel = tableEditingInstrument.type === 'none'
  ? installedTableCopy.fxCommandDisplay(0, 'fx1')
  : installedTableCopy.fxCommandDisplay(0, 'fx1', tableEditingInstrument);
// This example chooses slot 00 for editing; it does not infer a playback target.
```


## Song Row Replacement

`Song.setRow(index, row)` accepts a zero-based row 0–255 (00–FF) and a `SongRow`
instance. It installs and returns an independent copy of the eight tracks, retaining
numeric chain references, track bookmarks and row bookmark color. References are
not remapped; Chain/Phrase definitions and other resources stay unchanged. Invalid
input throws `M8ValidationError` before changing the fixed bank. Previously obtained
row arrays retain identity and reflect replacements.

The supplied row must match the destination row's color capability: `null` means
unsupported, while any stored color code means supported, including disabled code
00 and unknown codes. A mismatch in either direction rejects without discarding or
inventing a color. Compatibility uses row state, so it also works without optional
file metadata. This does not perform firmware conversion. Construct matching plain
inputs with `new SongRow(...)` first, or copy a row from the destination Song.

Unknown stored colors, bookmarks on unset chain cells and all numeric references
survive replacement and Song cloning. Authoring validation remains unchanged.
Original source bytes stay provenance. Both BOOKMARKS fixture sets and synthetic
unknown-color/reference boundaries verify this ownership and compatibility contract,
not new M8 import behavior or writing.

```js
const rowReplacementSong = song.clone();
const installedRowCopy = rowReplacementSong.setRow(255, song.rows[0]);
installedRowCopy.tracks[1].chain = 0;
installedRowCopy.tracks[1].enableBookmark(); // The supplied row stays unchanged.
```


## EQ Band Editing

`EQBand.type` and `mode` accept known numeric catalog codes. Their getters retain
`EnumValue` results; resolve labels or IDs with `EQBand.resolveType` and
`EQBand.resolveMode`, then assign `.value`. Unknown codes remain readable and
cloneable but cannot be assigned through these setters.

`frequency` accepts integers 20–15000 Hz and `q` accepts integers 1–99, matching
the existing constructor limits and recorded 6.6.3C observations. UI edit gestures
do not restrict frequency to even numbers. Invalid assignments throw
`M8ValidationError` without changing the band. Each valid edit preserves unrelated
stored outliers, including unknown type/mode and out-of-authoring gain values.

This applies to all three bands in each of the 128 instrument EQs and four global
EQs. EQBand, EQ and parent Song copies remain independent and lossless. Original
source bytes remain provenance; edits do not serialize a file. Existing EQS,
MIX_EQ, MODFX_EQ, DELAY_EQ and REVERB_EQ fixtures and synthetic stored outliers
provide regression coverage; no new device observation or schema change is claimed.

```js
const eqEditingSong = song.clone();
const editableBand = eqEditingSong.mixer.eq.midBand;
editableBand.type = EQBand.resolveType('BELL').value;
editableBand.mode = EQBand.resolveMode('STEREO').value;
editableBand.frequency = 1001;
editableBand.q = 25;
editableBand.gain = 0.75;
console.log(editableBand.type.label, editableBand.mode.label);
// song remains unchanged; the same setters work on eqEditingSong.eqs[0].midBand.
```


## Chain Row Replacement

`Chain.setRow(index, row)` accepts a zero-based row 0–15 (M8 00–0F) and a
`ChainRow` instance, installs an independent copy and returns it. Construct plain
options with `new ChainRow(...)` first. Invalid inputs throw `M8ValidationError`
without changing the collection. The collection stays fixed at sixteen rows;
retained `chain.rows` references reflect replacements. Unchanged
rows retain their identities, and same-slot replacement still makes a copy.

Stored Phrase references and transpose bytes are preserved without normalization.
An unset Phrase reference does not discard subsequent rows. Phrase indices refer
to the destination Song's existing Phrase bank: no Phrase is imported, remapped
or edited. Chain and Song clones independently preserve replacements. Source
bytes remain original provenance, not serialized edits. Existing CHAINS fixtures
and synthetic boundary checks cover both supported firmware layouts. The completed
Chain/Phrase and symmetry reviews retain explicit setRow replacement and shared
definition-bank references.

```js
const chainRowEditingSong = song.clone();
const installedChainRowCopy = chainRowEditingSong.chains[0].setRow(15, song.chains[0].rows[0]);
installedChainRowCopy.transpose = 12; // The source row remains unchanged.
installedChainRowCopy.phrase = null; // Clear this row's reference, not the Phrase itself.
```


## Phrase Row Replacement

`Phrase.setRow(index, row)` accepts a zero-based row 0–15 (M8 00–0F) and a
`PhraseRow` instance. It installs and returns an independent copy, including all
three FX. Construct plain options with `new PhraseRow(...)` first. Invalid inputs
throw `M8ValidationError` without changing the collection. Other rows keep their
identities; same-slot replacement still copies. Retained `phrase.rows` references reflect replacements.

Stored note, instrument, volume and FX values survive copying, including unknown
codes and outliers. Instrument references are not imported or remapped. FX resolve
against the destination Phrase's instrument bank and current local row history,
never source Phrase context. Replacing an earlier row can change later FX labels;
it does not rewrite their bytes. Missing context retains the existing explicit
resolution states, not inferred playback state. Phrase clones retain their bank
context; Song clones bind independent Phrases to their own copied instruments.
Original source bytes remain provenance. Existing PHRASES and FX_CTX fixtures,
plus synthetic outlier checks, cover both firmware layouts. The completed
symmetry and Chain/Phrase reviews retain this explicit replacement API.

```js
const phraseRowEditingSong = song.clone();
const installedPhraseRowCopy = phraseRowEditingSong.phrases[0].setRow(15, song.phrases[0].rows[0]);
installedPhraseRowCopy.fx1.value = 0x20; // The source FX stays unchanged.
const replacedRowCommand = phraseRowEditingSong.phrases[0].fxCommandDisplay(15, 'fx1');
```


## Table Row Replacement

`Table.setRow(index, row)` accepts a zero-based row 0–15 (M8 00–0F) and a
`TableRow` instance, installs an independent copy including all three FX, and
returns it. Construct plain options with `new TableRow(...)` first. Invalid
inputs throw `M8ValidationError` without changing the collection. Other rows
retain their identities; same-slot replacement still copies. Retained `table.rows` references reflect replacements.

Stored transpose, volume and FX bytes are preserved, including outliers and
unknown commands. FX use the destination Table's default editing instrument,
never the source Table's context. Explicit per-call instrument overrides still
work without changing that default. Song-bank tables have no default instrument
and continue requiring explicit context for instrument/modulator FX. Replacement
neither synchronizes instrument tables with Song-bank tables nor simulates
playback. Table, Instrument and Song copies preserve independent rows and FX;
Instrument copies rebind their owned Table to the copied instrument. Original
source bytes remain provenance. Existing TABLES, SAM_TABLE and WAV_TABLE fixtures
and synthetic outlier checks cover these contracts. The completed symmetry
review retains this API; no new device behavior or schema changes are claimed.

```js
const tableRowEditingSong = song.clone();
const installedTableRowCopy = tableRowEditingSong.tables[0].setRow(15, song.tables[0].rows[0]);
installedTableRowCopy.fx1.value = 0x20; // The supplied row's FX stays unchanged.
// Pass the effective instrument explicitly when resolving instrument FX in a Song-bank Table.
```


## Named Row FX Properties

PhraseRow and TableRow expose `fx1`, `fx2` and `fx3`, each an owned FX object.
Edit its command/value directly, or assign an FX instance to replace it with an
independent copy. Invalid assignment leaves the row unchanged. The three named
properties cannot be deleted and no additional slots can be added. The public
`fx` array and `setFX` method have been removed.

Constructor options require `fx1`, `fx2`, and `fx3`, each accepting FXOptions or an
FX instance and copying independently. Ordered arrays remain internal to schema
hydration/storage. `FXSlot` is the public union `'fx1' | 'fx2' | 'fx3'` used by
Phrase/Table `resolveFX` and `fxCommandDisplay`; numeric slot selectors are rejected.
Row indices remain zero-based. For iteration use `[row.fx1, row.fx2, row.fx3]`.

Both stored bytes, unknown commands, unset commands and unrelated row outliers
survive replacement/cloning. Named command selection remains on FX.setCommand.
An FX retains no owner: resolution uses the destination container or explicit
per-call context. Song-bank tables still have no default instrument. Instrument
and Song cloning retain independent FX and the established destination context.
Original source bytes remain provenance; no schema or playback behavior changes.


## Song EQ Authoring Inputs

`SongOptions.eqs` accepts exactly 128 `EQOptions` objects or `EQ` instances,
including mixed banks. Plain band inputs use numeric type/mode, integer frequency
20–15000 Hz, decimal gain -40 through 40 at hundredth precision, and integer Q
1–99. EQOptions can also contain existing EQBand instances under the existing EQ
copy contract. Every EQ and band is copied independently, even when inputs are
reused across slots.

Plain options follow EQ/EQBand authoring validation: unknown enum codes, invalid
limits and storage/display fields are rejected. Errors include the Song slot and
band, such as `Song.eqs[4].highBand.q`. Sparse, missing, oversized and wrong-type
banks are rejected. Existing EQ/EQBand instances, reads and Song copies preserve
stored outliers and unknown choices; this is not permission to author those
values through numeric options. Internal EQState remains a hydration detail and
is no longer part of SongOptions.eqs. Global EQs and source metadata behavior are
unchanged. Existing fixtures and synthetic stored outliers verify both layouts;
no schema change or new device observation is introduced.

```js
const {scale: omittedSelectedScale, key: originalSongKey, metadata: omittedSongMetadata, ...completeSongInputs} = song;
const eqBandOptions = {type: 0, mode: 0, frequency: 1000, gain: 0.75, q: 50};
const songWithAuthoredEQ = new Song({
  ...completeSongInputs,
  key: originalSongKey.value,
  eqs: [{lowBand: eqBandOptions, midBand: eqBandOptions, highBand: eqBandOptions}, ...song.eqs.slice(1)],
});
// All EQs and bands are independently copied; metadata is supplied separately if desired.
```

```js
const namedFXSong = song.clone();
namedFXSong.phrases[0].rows[0].fx1 = song.tables[0].rows[0].fx2;
namedFXSong.phrases[0].rows[0].fx1.value = 0x20;
const namedCommandText = namedFXSong.phrases[0].fxCommandDisplay(0, 'fx1');
```

## Stable Fixed Collections

Retained owned collections reflect successful replacement and editing without
changing identity. This applies to Song resource banks and MIDI mappings,
Chain/Phrase/Table rows, Instrument modulators, Groove steps and derived swing,
and FMSynthParameters.modValues. Other fixed collections already retain identity.
Native array indexing, length, iteration, map and slice remain available. Size,
slots, ordering and prototype cannot be changed by consumers; use owner methods.

Owners validate and prepare independent copies before updating private contents.
Failed edits preserve identity and contents. A retained child still refers to
that particular child after replacement; it is not redirected to the new object.
Clones own separate collections and children, with the established destination
context and stored-value preservation. Instrument replacement also updates
retained table and mapping banks through the existing cleanup rules.

Use slice(), spread or map() for an explicit shallow snapshot; the contained
objects are still shared references. Iteration follows normal JavaScript array
semantics: replacements during iteration are visible when their slot is visited.
Source metadata bytes and derived presentation/HSV objects remain snapshots.
Frozen getter-backed arrays expose private backing values without a proxy or a
new public collection type. This supersedes earlier collection snapshot notes.

## Global EQ Assignment

Mixer.eq, ModFX.eq, Delay.eq and Reverb.eq accept EQ instances through validated
setters. Each successful assignment installs an independent copy of all three
bands, including unknown enum codes and stored numeric outliers. Construct plain
options with new EQ(...) first; assignment does not accept options or null.

Invalid input throws M8ValidationError at the owner's eq path without replacing
or modifying the installed EQ. Same-instance assignment still copies. Retained
prior EQ references remain detached, while reading owner.eq returns the installed
copy. Other controls, other global EQs, the Song instrument-EQ bank, instrument
assignments and MIDI mappings are unchanged. ModFX schema context is unchanged.
Song and component cloning preserve the assigned EQ independently. Source bytes
remain original provenance; assignment does not serialize edits or normalize
outlying stored values. Individual EQBand references also support validated copied assignment.

## MIDI Mapping Destination Assignment

MIDIMapping.destination accepts numeric {group, index, parameter} inputs together.
The getter remains a resolved destination with EnumValue group/parameter and an
M8 label. Resolve names through the existing static group/target resolvers and
Song.resolveMIDIMappingParameter before assignment. Instrument destinations use
the instrument at the referenced index in the owning Song, including its current
play mode and modulator types; no caller-provided instrument hint is accepted.

Validation and duplicate checks complete before mutation. Another installed
mapping with the same group/index/parameter causes M8ValidationError; assigning
an installed mapping its own destination is valid. Invalid/unknown destination
choices are rejected even though unknown stored destinations remain readable and
cloneable. Inputs are copied. Channel, control and range remain unchanged,
including stored outliers. Mapping and collection identity are preserved.

Detached mappings and standalone clones retain their Song context and check its
installed mappings, excluding only themselves by identity. Editing does not
install them or change any Song slot. Song clones resolve/check against their
own Song. Song.setMIDIMapping remains the slot replacement API and
clearMIDIMapping remains the clearing API. Original source bytes remain provenance.
This is an API contract, not a new device observation or serialization feature.

## EQ Band Assignment

EQ.lowBand, midBand and highBand accept EQBand instances through validated
setters. Plain options must first be passed to new EQBand(...); null and forged
instances are rejected with M8ValidationError at EQ.<band>. Validation and copying
finish before replacement, so failure preserves the installed band and all state.

Assignment independently copies the exact stored state, including unknown type
and mode codes, out-of-authoring-range frequency/gain/Q and original gain units.
Same-instance assignment also copies. Prior references remain detached; other
bands and the EQ object retain identity. Edits to the source, installed copy or
prior band do not affect one another. Fresh numeric authoring still enforces M8
limits. EQ, global-owner and Song clones preserve assigned bands independently.
Source bytes remain original provenance. No schema or firmware behavior changes
are claimed. This supersedes the earlier fixed-band-reference boundary.

## Individual Effects Replacement

Effects.modFx, delay and reverb accept their respective class instances through
validated setters. Assignment installs an independent copy of all controls, EQ
and bands, preserving unknown stored ModFX types and EQ outliers. Plain options,
null, wrong classes and forged instances are rejected with M8ValidationError at
the Effects.<component> path. Construction from options remains explicit.

ModFX must have exactly the same file-schema context as the Effects container,
even for types shared across schemas. No implicit conversion occurs. Delay and
Reverb have no additional schema restriction in the supported layouts. Validation
and copying complete before replacement; rejection leaves every component intact.
Same-instance assignment still copies, prior references remain detached, and
other effects retain identity. Effects and Song cloning independently preserve
assigned components. Numeric editing retains its authoring validation. Original
source bytes remain provenance; this API does not serialize edits.

Song.effects also supports validated, independently copied replacement with
compatible ModFX schema context. This is an API contract using existing
fixtures, not a new firmware observation or schema claim.

## Song Mixer Replacement

Song.mixer accepts a Mixer instance through a validated setter. It installs an
independent copy of tracks 1–8, sends, analog/USB inputs and their sends, limiter,
DJ filter, OTT and the global Mixer EQ with all three bands. Plain options must
first be constructed with new Mixer(...). Null, wrong types and forged instances
are rejected with M8ValidationError at Song.mixer before replacing anything.

Stored outliers, unknown DJ filter/soft-clip choices and hidden sends survive
assignment and Song cloning. Copying does not grant permission to author unknown
choices or out-of-range values. Same-instance assignment copies too; retained
prior Mixers and their children stay detached. Source and installed edits remain
independent. The supported Mixer layouts have no extra schema restriction.

Other Song settings, banks, Effects, MIDI settings/mappings and source metadata
remain unchanged. Source bytes describe the original input, not edited output.
This replaces the earlier fixed Song.mixer reference boundary. Song.effects and
Song.midiSettings support validated copied assignment. No schema or firmware claim changes.

## Song Effects Replacement

Song.effects accepts an Effects instance through a validated setter. Assignment
independently copies ModFX, Delay, Reverb and their EQs/bands, retaining unknown
stored ModFX types and EQ outliers. Plain options require new Effects(...) first.
Null, wrong classes, forged instances and incompatible ModFX schema context fail
with M8ValidationError at Song.effects before mutation.

Compatibility requires the incoming Effects to match the currently installed
Effects file-schema context exactly, even for shared type codes. This also works
for programmatically constructed Songs without source metadata; provenance is
not used to guess a conversion. Nested ModFX replacement retains the same context.
No automatic version conversion occurs.

Same-instance assignment copies too. Prior references remain detached, other
Song resources and MIDI mappings are unchanged, and source bytes remain original
provenance. Song cloning independently preserves the replacements and their
schema context. Unknown values remain readable/copyable but numeric authoring
continues to reject them. This supersedes the fixed Song.effects reference rule;
Song.midiSettings supports validated copied assignment. No new schema or firmware claim is made.

## Song MIDI Settings Naming and Replacement

Song.midiSettings replaces Song.midi; SongOptions.midiSettings replaces the old
midi constructor field. No deprecated alias remains. Read/clone paths and public
examples use midiSettings consistently; low-level parser/schema names are unchanged.

Assign a MIDISettings instance to install independent copies of sync input/output,
recording, input controls, tracks 1–8, control-map channel and Song-row cue channel.
Plain options must first be constructed with new MIDISettings(...). Null, wrong
classes and forged instances fail atomically with M8ValidationError at
Song.midiSettings. Stored outliers and unknown choices survive copying, while
numeric authoring validation remains strict. Same-instance assignment also copies;
prior references remain detached. No extra schema restriction applies to the two
supported MIDI settings layouts.

Song.midiMappings and every installed mapping retain identity, controls,
destinations and Song ownership. Referenced instrument indices are copied
numerically; no instrument is imported or replaced. Other Song resources and
source metadata remain unchanged. Song clones independently preserve settings.
This supersedes the earlier fixed MIDI settings reference boundary and documents
an API contract, not new firmware evidence or serialization support.

## MIDI Sync Component Replacement

`MIDISettings.syncIn` and `syncOut` accept `MIDISyncParameters` instances.
Assignment installs an independent lossless copy, including unknown stored clock
and transport values. Assigning the currently installed instance also copies it;
retained old references remain detached. Invalid inputs (including plain options
and forged instances) throw `M8ValidationError` at `MIDISettings.syncIn` or
`MIDISettings.syncOut` before changing state. Fresh construction and transport
editing still require known authoring values.

The opposite sync direction, recording/input controls, channels, MIDI mappings
and Song provenance remain unchanged. MIDISettings and Song clones independently
preserve the replacements. This is an API ownership contract using existing
6.5.x/6.6.x fixtures, not a new device or storage claim.

```ts
song.midiSettings.syncIn = new MIDISyncParameters({clock: true, transport: 1});
song.midiSettings.syncOut = song.midiSettings.syncIn;
// Each direction is independently owned.
song.midiSettings.syncOut.disableClock();
```

## MIDI Recording Component Replacement

`MIDISettings.recording` accepts a `MIDIRecordingParameters` instance and installs
an independent lossless copy. Stored note-channel outliers and unknown velocity
or delay/kill values survive replacement and cloning. Assigning the installed
instance also copies it; retained old references remain detached. Plain options,
wrong types and forged instances throw `M8ValidationError` at
`MIDISettings.recording` before changing state. Fresh construction and field
editing retain their authoring limits.

Sync controls, input routing, channels, MIDI mappings and Song provenance remain
unchanged. Existing 6.5.x/6.6.x fixtures and synthetic outlier checks verify the
API contract; this adds no new firmware or file-layout claims. Recording
replacement completes this symmetry slice; input replacement remains a follow-up.

```ts
song.midiSettings.recording = new MIDIRecordingParameters({
  noteChannel: 1, velocity: true, delayKill: 0,
});
```

## MIDI Input Component Replacement

`MIDISettings.input` accepts a `MIDIInputParameters` instance and installs an
independent lossless copy, including the fixed tracks object and all eight track
objects. Stored channel/instrument outliers and unknown mode/program-change
values survive replacement and cloning. Instrument indices remain numeric
references in the destination Song; no instruments are imported or remapped.

Assigning the installed instance also copies it. Retained old input/track
references remain detached; each input retains its own stable, fixed tracks 1–8.
Plain options, wrong types and forged instances throw `M8ValidationError` at
`MIDISettings.input` before changing state. Fresh authoring and field edits retain
their valid ranges and choices. Sync, recording, channels, MIDI mappings and Song
provenance remain unchanged.

Existing 6.5.x/6.6.x fixtures and synthetic stored-outlier checks verify this API
contract, without new firmware or storage claims. This completes replacement of
the four owned MIDISettings components: syncIn, syncOut, recording and input.

```ts
const replacementInput = song.midiSettings.input.clone();
replacementInput.tracks[1].channel = 16;
song.midiSettings.input = replacementInput;
```

## Main Mixer Sends Replacement

`Mixer.sends` accepts a `MixerSendsParameters` instance and installs an independent
copy of all three numeric levels. Same-instance assignment also copies; retained
old references stay detached. Plain options, wrong types and forged instances
throw `M8ValidationError` at `Mixer.sends` before changing state. All levels retain
their validated 0–255 range; this range covers every stored byte.

Main send display values derive from the replacement. Analog, dual-mono and USB
sends remain unchanged, including stored values hidden by UI visibility. Other
Mixer controls and Song source bytes remain unchanged. Mixer/Song copies preserve
all send levels independently. Existing fixtures for both layouts verify this API
contract; no new device behavior is claimed. Input-send replacement remains a
separate symmetry follow-up.

```ts
song.mixer.sends = new MixerSendsParameters({modFx: 0, delay: 128, reverb: 255});
```

## Analog, Dual-Mono and USB Send Replacement

`AnalogInputParameters.sends`, `AnalogInputParameters.dualMonoSends` and
`USBInputParameters.sends` accept `MixerSendsParameters` instances and install
independent copies of all three levels. Same-instance assignment also copies;
retained old references stay detached. Invalid types, plain options and forged
instances fail atomically with a property-specific `M8ValidationError`.

Dual-mono sends can be replaced while hidden without enabling dual mono or
changing its volume. Hidden levels survive copying and appear when dual mono is
subsequently enabled. Analog/USB volumes (including stored analog outliers),
other sends, Mixer controls and Song source bytes remain unchanged. Format
values with display.hex and inspect dualMonoSendsVisible for visibility. Every send byte remains
valid in the 0–255 range.

Input, Mixer and Song copies remain independent. Existing 6.5.x/6.6.x fixtures
and synthetic analog-outlier checks verify this API contract without new device
or storage claims. This completes main and input send replacement symmetry;
whole input-object replacement is also supported, as described below.

```ts
const inputSends = new MixerSendsParameters({modFx: 0, delay: 128, reverb: 255});
song.mixer.inputs.analog.sends = inputSends;
song.mixer.inputs.analog.dualMonoSends = inputSends;
song.mixer.inputs.usb.sends = inputSends;
// Each property owns a separate copy, even when given the same instance.
```

## Analog and USB Input Replacement

`Mixer.inputs` is a stable container with exactly `analog` and `usb`. Assigning
the matching `AnalogInputParameters` or `USBInputParameters` instance installs an
independent copy, including all sends. Retained container references observe
replacements; retained previous input/send references remain detached. Assigning
the installed instance copies it too.

Plain options, wrong types and forged instances fail atomically at
`Mixer.inputs.analog` or `Mixer.inputs.usb`. The container cannot be replaced,
extended or have keys removed/redefined. Stored analog-volume outliers and hidden
dual-mono sends survive replacement and independent Mixer/Song copies. Visibility
continues to derive from volume; replacement does not normalize or discard sends.
Other inputs, controls and source bytes remain unchanged. Existing fixtures for
both layouts and synthetic outlier checks verify this API ownership contract,
without new firmware/storage claims.

```ts
const mixerInputs = song.mixer.inputs;
const analogReplacement = mixerInputs.analog.clone();
song.mixer.inputs.analog = analogReplacement;
// mixerInputs.analog now exposes the installed independent copy.
song.mixer.inputs.usb = mixerInputs.usb.clone();
```

## Mixer Limiter Replacement

`Mixer.limiter` accepts a `MixerLimiterParameters` instance and installs an
independent copy of amount, attack and release. Same-instance assignment also
copies; retained old references stay detached. Plain options, wrong types and
forged instances throw `M8ValidationError` at `Mixer.limiter` before changing
state. All three values retain their validated 0–255 range, covering every stored
byte. Display values derive from the installed Limiter.

Other Mixer controls, hidden sends and Song source bytes remain unchanged.
Mixer/Song clones own independent copies. Existing fixtures for both supported
layouts verify this API ownership contract without new firmware/storage claims.

```ts
song.mixer.limiter = new MixerLimiterParameters({amount: 128, attack: 0, release: 16});
```

## Mixer DJ Filter Replacement

`Mixer.djFilter` accepts a `MixerDJFilterParameters` instance and installs an
independent copy of type, cutoff and resonance, including unknown stored type
codes. Same-instance assignment copies too; retained old references remain
detached. Plain options, wrong types and forged instances throw
`M8ValidationError` at `Mixer.djFilter` before changing state.

Fresh construction and direct type editing still require known codes 0–2;
copying a read object preserves its unknown code. Cutoff/resonance retain their
0–255 limits. Display values derive from the replacement. Other Mixer controls
and source bytes remain unchanged; Mixer/Song clones are independent. Existing
fixtures for both layouts and synthetic unknown-type checks verify this API
contract without new firmware/storage claims.

```ts
song.mixer.djFilter = new MixerDJFilterParameters({type: 1, cutoff: 128, resonance: 64});
```

## Mixer OTT Replacement

`Mixer.ott` accepts a `MixerOTTParameters` instance and installs an independent
copy of amount, time and color. Same-instance assignment copies too; retained old
references remain detached. Plain options, wrong types and forged instances
throw `M8ValidationError` at `Mixer.ott` before changing state. All three controls
retain their validated 0–255 range, covering every stored byte.

Display values derive from the replacement. Other Mixer controls, hidden sends
and Song source bytes remain unchanged; Mixer/Song clones are independent.
Existing fixtures for both layouts verify this API ownership contract without
new firmware/storage claims.

```ts
song.mixer.ott = new MixerOTTParameters({amount: 128, time: 16, color: 64});
```

## Formatting Effects

Effects have no generic `display` snapshots. Format numeric controls with the
shared helper and compose paired UI fields in rendering code:

```js
const effectsForDisplay = song.effects;
const delayTimes = display.hex(effectsForDisplay.delay.timeLeft) + ':' + display.hex(effectsForDisplay.delay.timeRight);
const decayShimmer = display.hex(effectsForDisplay.reverb.decay) + ':' + display.hex(effectsForDisplay.reverb.shimmer);
const depthFrequency = display.hex(effectsForDisplay.modFx.depth) + ':' + display.hex(effectsForDisplay.modFx.frequency);
const effectType = effectsForDisplay.modFx.type;
const effectTypeText = display.hex(effectType.value) + (effectType.label === undefined ? '' : ' ' + effectType.label);
```

Reverb depth/frequency uses the same composition. The colon joins independent
controls; it does not compute physical units or timing. Unknown stored ModFX
types retain their numeric value and have no invented label. No pair helpers,
per-byte display getters or compatibility aliases are introduced.


### Constructor Input Validation

SongOptions accepts only its declared settings and resource banks. Extra fields
(including metadata, raw, schemaVersion and type) throw M8ValidationError. Pass
provenance through the separate constructor argument where needed. Nested
liveQuantize options use the same validation as assignment. Copying an existing
Song and clone() retain stored values without treating them as new authoring.
