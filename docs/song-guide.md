---
title: Editing and Cloning a Song
---

# Editing and Cloning a Song

Start with an existing Song, edit its settings and owned objects, and clone it
when you want an independent variation. The JavaScript examples share the initial
`song` and imports; run them in page order. TypeScript replacement snippets
illustrate separate alternatives. `DEFAULT.m8s` is the starting file,
and the MIDI mapping example uses `MIDI_ALL.m8s` with a Wavsynth in slot 00.

For common validation, copying, and fixed-collection rules, see
[Behavioral Contracts](contracts.md). Class references give complete constructor
inputs and limits; this guide focuses on workflows.

## Load, Edit, and Copy a Song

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

{@link readSong} returns a {@link Song}. Settings belong directly to it.
`clone()` copies the banks and children independently, rebinds their contexts to
the copied instruments/Song, and retains source metadata. `new Song(existingSong)`
copies content without that provenance. Original source bytes never represent edits.

| Setting | Authoring input |
| --- | --- |
| name | ASCII, up to 12 bytes, without NUL |
| tempo | Finite BPM, 1–999; no rounding to UI precision |
| transpose | Unsigned byte, 0–255, without inferred signed semantics |
| groove | Selected index, 0–31 |
| scaleIndex | Selected index, 0–15 |
| key | Known numeric code, 0–11; use Song.resolveKey for names |
| liveQuantize | `{mode: 'chain_length'}` or `{mode: 'steps', steps: 1…255}` |

Replace liveQuantize as a whole; zero is represented by chain_length, not a zero
step count. Invalid edits leave state unchanged. Reads/copies retain unknown keys,
out-of-range stored groove indices, and finite tempo outliers. See
[validation and preservation](contracts.md#construction-and-validation).

### Scale Selection and Key

`song.scale === song.scales[song.scaleIndex]`: the selected Scale is the actual
editable bank object. Changing the selected slot preserves key and definitions;
changing key preserves the slot. `song.scaleNoteDisplay(index)` uses the current
key. Unknown stored keys 0C–0F remain inspectable and produce null note display,
but cannot be newly assigned.

### Construct With M8 Defaults

```js
const freshSong = new Song({name: 'NEW SONG', tempo: 123.25}, {firmwareVersion: '6.6.x'});
freshSong.mixer.mix = 0xc0;
```

New Songs default to an empty name and `/Songs/`, with complete, independent banks
and role-specific global EQs. Empty instrument slots expose an empty name while
retaining the M8's private FF encoding. Override only the controls you want to
change. Omitted collections default as a whole; a supplied collection must be complete.

### Scale Inputs When Constructing a Song

{@link SongOptions} accepts partial settings and bank overrides. Omitted banks
use the selected schema's canonical defaults; a supplied scales bank must contain
exactly sixteen ScaleOptions or Scale instances, copied independently. Empty Scale
options use CHROMATIC/440 Hz defaults. Use copy construction when preserving
arbitrary stored outliers.

```js
const {scale: selected, key: keyChoice, metadata: source, ...songInputs} = song;
const reusableScale = new Scale({name: 'REUSABLE'});
const constructed = new Song({
  ...songInputs,
  key: keyChoice.value,
  scales: Array.from({length: 16}, (_, index) => index === 0
    ? {name: 'CUSTOM', tune: 442}
    : reusableScale),
}, {schemaVersion: song.schema.version});
constructed.scales[1].name = 'INDEPENDENT';
// reusableScale and constructed.scales[2] still have the name REUSABLE.
```

Embedded Scale copies retain names, mask bits, and exact tuning values, but not
standalone-file provenance. Derived selection/display fields and storage-shaped
inputs do not belong in SongOptions. Select the schema separately; nested options inherit their owning schema.

### Replace a Selected Scale

```js
const scaleReplacementSong = song.clone();
const replacementScale = new Scale({name: 'CUSTOM'});
const installedScale = scaleReplacementSong.setScale(15, replacementScale);
scaleReplacementSong.scaleIndex = 15;
installedScale.intervals[0].offset = 0.25;
// replacementScale is unchanged; scaleReplacementSong.scale is installedScale.
```

Replacement does not change key or selection. Replacing the selected slot updates
song.scale and note display immediately. The supplied Scale remains independent.

## Arrange Rows, Chains, Phrases, and Tables

Song-row tracks reference the shared Chain bank; Chain rows reference the shared
Phrase bank. References are numeric and are not imported or remapped when copying
resources. Clearing a reference does not delete the referenced definition.
Bank/row indices are zero-based; track keys are 1–8.

### Song-Row Tracks and Bookmarks

SongRow owns exactly eight SongRowTrack objects. Each track's chain is 00–FE or
null; enableBookmark/disableBookmark edit its read-only bookmarked flag. Track
slots cannot be replaced or resized. The row's bookmarkColor is separate:
00 clears it, and null indicates a layout that does not support row colors.

```js
const cell = {chain: null, bookmarked: false};
const row = new SongRow({
  tracks: {1:cell, 2:cell, 3:cell, 4:cell, 5:cell, 6:cell, 7:cell, 8:cell},
  bookmarkColor: 0,
}, {schemaVersion: song.schema.version});
row.tracks[1].chain = 0x02;
row.tracks[1].enableBookmark();
row.tracks[8].chain = null;
row.tracks[8].disableBookmark();
row.bookmarkColor = SongRow.resolveBookmarkColor(0x05);
row.bookmarkColor = 0x00; // Clear the row-level bookmark.
const rowCopy = row.clone();
rowCopy.tracks[1].disableBookmark(); // Original remains bookmarked.
```

Color assignment accepts a known numeric code or matching EnumValue. Unsupported
layouts reject it. Track bookmarks can coexist with unset Chain references.
SongOptions.rows takes 256 row options or instances; inputs are independently copied.

To replace a whole Song row, source and destination must agree on color support.
An unknown stored color still means supported; null means unsupported.

```js
const rowReplacementSong = song.clone();
const installedRowCopy = rowReplacementSong.setRow(255, song.rows[0]);
installedRowCopy.tracks[1].chain = 0;
installedRowCopy.tracks[1].enableBookmark(); // The supplied row stays unchanged.
```

### Edit Chain and Phrase Rows

ChainRowOptions requires phrase (0–254 or null) and transpose (0–255).
ChainOptions takes sixteen complete row options or instances. SongOptions.chains
takes 255 Chains or options. Rows remain stored after an unset Phrase reference;
no signed transpose interpretation is applied.

```js
const editedChainRow = song.chains[0].rows[0];
editedChainRow.phrase = 0xFE;
editedChainRow.transpose = 0xFF;
const chainCopy = song.chains[0].clone();
chainCopy.rows[0].phrase = null; // The original remains FE.
chainCopy.rows[0].transpose = 0;
```

PhraseRowOptions requires note, instrument, volume, and fx1/fx2/fx3. Notes 00–7F
are C-1 through G-B, 80 is note-off, and FF is unset; the public unset value is null (FF normalizes to null).
Instrument is 0–127 or null; volume is 0–127 or null. Unknown numeric note codes
can be inspected with resolveNote but cannot be authored. PhraseOptions takes
sixteen row options or instances; repeated inputs produce independent rows.

```js
const { Phrase, PhraseRow } = require('./dist/src');
const phraseRow = new PhraseRow({
  note: PhraseRow.resolveNote('C-4')?.value ?? null,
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

```js
const editedPhraseRow = song.phrases[0].rows[0];
editedPhraseRow.note = PhraseRow.resolveNote('F-3')?.value ?? null;
editedPhraseRow.instrument = 0;
editedPhraseRow.volume = 0x60;
const phraseEditCopy = song.phrases[0].clone();
phraseEditCopy.rows[0].note = 0x80; // OFF, without editing the original.
phraseEditCopy.rows[0].instrument = null;
phraseEditCopy.rows[0].volume = null;
```

A Phrase clone retains its instrument-bank context. `new Phrase(existingPhrase)`
is detached; a second bank argument supplies explicit context. Song construction
binds copied Phrases to its own instruments. Reads and copies preserve unknown
notes and stored instrument/volume outliers.

### Replace Definitions and Rows

Use owner methods to replace fixed collection entries. They return the installed
independent copy; existing collection references reflect replacement. Shared rules
are in [Copying and Replacement](contracts.md#copying-and-replacement).

Chain and Phrase banks each have slots 0–254. Referencing a newly installed
resource is a separate edit:

```js
const chainReplacementSong = song.clone();
const installedChainCopy = chainReplacementSong.setChain(254, song.chains[0]);
installedChainCopy.rows[0].transpose = 12; // Leaves song.chains[0] unchanged.
chainReplacementSong.rows[0].tracks[1].chain = 254; // Referencing it is a separate edit.
```

```js
const phraseReplacementSong = song.clone();
const installedPhraseCopy = phraseReplacementSong.setPhrase(254, song.phrases[0]);
installedPhraseCopy.rows[0].volume = 0x7F; // The supplied Phrase is unchanged.
phraseReplacementSong.chains[0].rows[0].phrase = 254; // Referencing it is separate.
```

A Song Table bank has slots 0–255. Slots 0–127 share a Table with their active
instrument, which supplies default editing context. None slots and slots 128–255
have no default instrument. An explicit FX context can override the default;
the table index does not imply a playback target.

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

Replace individual rows at indices 0–15. Chain rows retain numeric references.
Phrase and Table FX use the destination context rather than the source context;
changing an earlier Phrase row can change later labels without changing bytes.

```js
const chainRowEditingSong = song.clone();
const installedChainRowCopy = chainRowEditingSong.chains[0].setRow(15, song.chains[0].rows[0]);
installedChainRowCopy.transpose = 12; // The source row remains unchanged.
installedChainRowCopy.phrase = null; // Clear this row's reference, not the Phrase itself.
```

```js
const phraseRowEditingSong = song.clone();
const installedPhraseRowCopy = phraseRowEditingSong.phrases[0].setRow(15, song.phrases[0].rows[0]);
installedPhraseRowCopy.fx1.value = 0x20; // The source FX stays unchanged.
const replacedRowCommand = phraseRowEditingSong.phrases[0].fxCommandDisplay(15, 'fx1');
```

```js
const tableRowEditingSong = song.clone();
const installedTableRowCopy = tableRowEditingSong.tables[0].setRow(15, song.tables[0].rows[0]);
installedTableRowCopy.fx1.value = 0x20; // The supplied row's FX stays unchanged.
// Pass the effective instrument explicitly when resolving instrument FX in a Song-bank Table.
```

### Edit and Display FX

PhraseRow and TableRow own fx1, fx2, and fx3. Edit command/value bytes directly or
assign an FX instance for an independent copy. Container helpers take those names,
not numeric FX slot indices. Missing instrument context does not invalidate bytes.
For named selection and detailed context outcomes, see
[Table and FX Editing](table-guide.md) and [FX Contracts](contracts.md#fx-commands).

```js
const namedFXSong = song.clone();
namedFXSong.phrases[0].rows[0].fx1 = song.tables[0].rows[0].fx2;
namedFXSong.phrases[0].rows[0].fx1.value = 0x20;
const namedCommandText = namedFXSong.phrases[0].fxCommandDisplay(0, 'fx1');
```

### Replace an Instrument

Song.setInstrument copies into slot 0–127 and clears all instrument-group MIDI
mappings targeting that slot, including modulator targets and unknown parameters.
Same-type, same-instance, and None replacement also clear them, without compaction.
Ordinary parameter edits and reading/cloning do not trigger this cleanup.

```js
const replacementCopy = song.clone();
const installedInstrument = replacementCopy.setInstrument(0, song.instruments[1]);
```

An active instrument's copied Table becomes the corresponding Song Table slot;
both access paths return the same object. None retains the bank contents but
removes its default instrument context. Replaced instruments detach from the Song.
Modulators and owned tables bind to the installed instrument; Phrase context
refreshes without rewriting FX. MIDI_REPL_A/B/C verify TYPE changes and same-type
loads; applying cleanup to every replacement is the API contract. See the full
[context exceptions](contracts.md#replacement-context-and-exceptions).

## Set Groove Timing

GrooveOptions takes a supported Ppq and sixteen steps (tick counts 0–254 or null).
Zero skips a Phrase step; unset loops Groove playback. Values after unset remain
stored. SongOptions.grooves takes 32 options or instances; swing is derived.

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

Swing has eight sequential pairs: 00–01, 02–03, …, 0E–0F. For positive set counts
a and b, it is `100 * a / (a + b)`, truncated to one decimal. A zero or unset count
makes that pair null. Later pairs keep their indices and can have display values
even after an earlier unset step; this does not imply playback reaches them.
PPQ does not change the ratio. The formula is capture-derived; the manual's
96-tick example at 24 PPQ does not constrain valid Groove totals.

setStep changes only its step and derived swing. Retained steps/swing collections
reflect edits. Unknown stored PPQ remains undefined publicly and survives copying
and step edits, but cannot be used as the source of a conversion.

### Convert PPQ or Replace a Groove

```js
const ppqCopy = song.grooves[0].clone();
ppqCopy.setPPQ(192);
```

setPPQ converts through successive supported transitions (24/48/96/192).
Increases double counts and turn overflow above 254 into unset; decreases halve
with ties to even. Intermediate rounding/overflow is retained. Same-target calls
are no-ops; invalid targets and unknown source selectors reject atomically.
See [verified versus inferred PPQ behavior](contracts.md#grooves-and-chords).
Whole-slot replacement copies without conversion; selecting the Groove remains separate.

```js
const grooveReplacementSong = song.clone();
const installedGroove = grooveReplacementSong.setGroove(31, song.grooves[0]);
installedGroove.setStep(0, 7); // Does not edit song.grooves[0].
grooveReplacementSong.groove = 31; // Selection is a separate edit.
```

## Mix Tracks and Inputs

Mixer.mix is the stored MIX control, not device OUTPUT VOL. Mixer.tracks has
fixed keys 1–8, each with editable volume. Mix, track volumes, and sends accept
0–255; use display.hex for numeric text.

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

### Analog and USB Inputs

Analog volume accepts 0–254; dualMonoVolume also accepts null to disable its
column. USB volume accepts 0–255 without unset. Stored analog FF survives copying.
Hidden sends remain editable and replaceable; disabling dual mono never clears them.

```js
song.mixer.inputs.analog.volume = 0xFE;
song.mixer.inputs.analog.dualMonoVolume = null;
song.mixer.inputs.analog.dualMonoSends.delay = 0x5A;
song.mixer.inputs.usb.volume = 0xFF;
const inputCopy = song.mixer.inputs.analog.clone();
inputCopy.dualMonoVolume = 0; // reveals its independent retained send values
```

```js
const analog = song.mixer.inputs.analog;
console.log(analog.dualMonoVolume === null ? '--' : display.hex(analog.dualMonoVolume));
if (analog.dualMonoSendsVisible) {
  console.log(display.hex(analog.dualMonoSends.delay));
}
```

### Limiter, DJ Filter, OTT, and Soft Clipping

Limiter amount/attack/release, DJ cutoff/resonance, and OTT amount/time/color
accept 0–255 with no unset choice. DJ type accepts known codes 0–2; resolve a
label before assigning its value. These controls do not imply physical time units.

```js
const limiter = song.mixer.limiter;
limiter.amount = 0x80;
limiter.attack = 0x10;
limiter.release = 0x40;
const limiterCopy = limiter.clone();
limiterCopy.amount = 0;
```

```js
const {MixerDJFilterParameters} = require('./dist/src');
const djFilter = song.mixer.djFilter;
djFilter.type = MixerDJFilterParameters.resolveType('LOWPASS:BANDSTOP').value;
djFilter.cutoff = 0x80;
djFilter.resonance = 0x40;
const djFilterCopy = djFilter.clone();
djFilterCopy.cutoff = 0;
```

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

```js
song.mixer.enableSoftClip();
const softClipCopy = song.mixer.clone();
softClipCopy.disableSoftClip();
console.log(song.mixer.softClip); // true
console.log(softClipCopy.softClip); // false
```

### Construct or Replace Mixer Components

MixerOptions requires mix, eight tracks, sends, inputs, limiter, DJ filter, softClip,
OTT, and EQ. Components accept their documented options or existing instances.
Display/visibility records are derived and cannot be supplied as constructor inputs.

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

Assign a Mixer instance to song.mixer to replace the whole group. Named components
accept their corresponding class instances, independently copied. Mixer.inputs
itself stays stable; retained references observe analog/usb replacements. Unknown
stored choices, EQ outliers, and hidden sends survive copies. See
[replacement rules](contracts.md#copying-and-replacement).

The following TypeScript snippets assume the named parameter classes are imported
from the package root. They illustrate individual replacements rather than a
required sequence.

```ts
song.mixer.sends = new MixerSendsParameters({modFx: 0, delay: 128, reverb: 255});
```

```ts
const inputSends = new MixerSendsParameters({modFx: 0, delay: 128, reverb: 255});
song.mixer.inputs.analog.sends = inputSends;
song.mixer.inputs.analog.dualMonoSends = inputSends;
song.mixer.inputs.usb.sends = inputSends;
// Each property owns a separate copy, even when given the same instance.
```

```ts
const mixerInputs = song.mixer.inputs;
const analogReplacement = mixerInputs.analog.clone();
song.mixer.inputs.analog = analogReplacement;
// mixerInputs.analog now exposes the installed independent copy.
song.mixer.inputs.usb = mixerInputs.usb.clone();
```

```ts
song.mixer.limiter = new MixerLimiterParameters({amount: 128, attack: 0, release: 16});
```

```ts
song.mixer.djFilter = new MixerDJFilterParameters({type: 1, cutoff: 128, resonance: 64});
```

```ts
song.mixer.ott = new MixerOTTParameters({amount: 128, time: 16, color: 64});
```

## Edit Effects and EQ

Effects owns ModFX, Delay, and Reverb, with controls directly on each effect.
Numeric controls below accept 0–255. ModFX type is schema-aware: COMB is known in
Song schema 6.6.2 but not 6.5.0. Use the instance resolver for its retained context.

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

### Construct and Replace Effects

New numeric ModFX inputs require explicit schema context; readers obtain it from
the header. Existing ModFX/Effects instances retain context and reject conflicting
versions. Delay and Reverb need no extra schema argument in supported layouts.
SongOptions.effects accepts options or an instance; construct numeric ModFX/Effects
with context before supplying it to Song.

```js
const {Delay, ModFX, Effects} = require('./dist/src');
const delayEffect = new Delay({
  timeLeft: 0x30, timeRight: 0x30, feedback: 0x80, width: 0xff, reverbSend: 0,
  eq: song.effects.delay.eq,
});
const modFX = new ModFX({
  type: ModFX.resolveType('COMB', {schemaVersion: '6.6.2'}).value,
  depth: 0x40, frequency: 0x80, width: 0xff, reverbSend: 0,
  eq: song.effects.modFx.eq,
}, {schemaVersion: '6.6.2'});
const authoredEffects = new Effects({
  modFx: modFX,
  delay: delayEffect,
  reverb: song.effects.reverb,
}, {schemaVersion: modFX.schema.version});
console.log(authoredEffects.delay.feedback); // 128
console.log(display.hex(authoredEffects.delay.timeLeft) + ':' + display.hex(authoredEffects.delay.timeRight)); // "30:30"
const independentEffects = authoredEffects.clone();
```

Replace song.effects with an Effects instance or its individual components with
matching class instances. Incoming Effects/ModFX must match destination schema
context exactly, even for shared codes or Songs without metadata. Copies preserve
unknown stored types; copying does not convert versions. EQs and bands copy independently.

### Format Paired Controls

```js
const effectsForDisplay = song.effects;
const delayTimes = display.hex(effectsForDisplay.delay.timeLeft) + ':' + display.hex(effectsForDisplay.delay.timeRight);
const decayShimmer = display.hex(effectsForDisplay.reverb.decay) + ':' + display.hex(effectsForDisplay.reverb.shimmer);
const depthFrequency = display.hex(effectsForDisplay.modFx.depth) + ':' + display.hex(effectsForDisplay.modFx.frequency);
const effectType = effectsForDisplay.modFx.type;
const effectTypeText = display.hex(effectType.value) + (effectType.label === undefined ? '' : ' ' + effectType.label);
```

The colon joins separate controls, not computed physical units. Unknown ModFX
codes retain numeric display without an invented label. Reverb depth/frequency
uses the same formatting approach.

### Construct and Edit EQ Bands

Use an initialization profile for verified M8 defaults: `new EQ({profile: 'delay',
lowBand: {frequency: 600}})`. Profiles are `instrument`, `mixer`, `modFX`, `delay`
and `reverb`. Missing or undefined band settings inherit that profile; explicit
values validate normally. The profile is not retained as a property or assignment
restriction. Without a profile, provide all three complete bands. Standalone
`EQBand` still requires all five settings. Existing bands are copied without
applying defaults, preserving stored outliers.

Gain uses decimal units, -40 through 40 at hundredth precision. Frequency is an
integer 20–15000 Hz and Q an integer 1–99. UI increments do not restrict authoring
to quarter gains or even frequencies. Type/mode setters accept known numeric codes;
resolve names first. Options take numeric controls, not stored hundredths or display records.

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

Song.eqs contains 128 instrument EQs. Mixer and each effect own separate global
EQs at .eq. Assign EQ instances to those global properties; assign EQBand instances
to lowBand/midBand/highBand. All install independent copies, preserving stored
outliers. Numeric setters retain authoring limits.

### Author or Replace an Instrument EQ

SongOptions.eqs accepts exactly 128 EQOptions or EQ instances, including a mixture.
Each band input can likewise be options or an instance. Reused inputs copy independently.

```js
const {scale: omittedSelectedScale, key: originalSongKey, metadata: omittedSongMetadata, ...completeSongInputs} = song;
const eqBandOptions = {type: 0, mode: 0, frequency: 1000, gain: 0.75, q: 50};
const songWithAuthoredEQ = new Song({
  ...completeSongInputs,
  key: originalSongKey.value,
  eqs: [{lowBand: eqBandOptions, midBand: eqBandOptions, highBand: eqBandOptions}, ...song.eqs.slice(1)],
}, {schemaVersion: song.schema.version});
// All EQs and bands are independently copied; schema selection does not fabricate source metadata.
```

```js
const eqReplacementSong = song.clone();
const installedInstrumentEQ = eqReplacementSong.setEQ(127, song.eqs[0]);
installedInstrumentEQ.lowBand.gain = 0.75; // Leaves song.eqs[0] unchanged.
// Assign instrument.eqIndex separately when you want to select this EQ slot.
```

Instrument EQ selection is a separate eqIndex edit; replacing an EQ does not
change references, mappings, or global EQs.

## Configure MIDI Routing and Recording

Settings belong to song.midiSettings. Construct with complete options or copy an
existing instance. Owned sync, recording, and input groups each have matching
Parameters classes/options; there are no invented defaults.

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

### Clock, Transport, and Recording

Clock and transport are separate settings. Recording noteChannel accepts 0–16;
its zero-as-OFF interpretation remains inferred and has no added label. Known
transport and delayKill choices use resolvers. Enable/disable actions are idempotent.

```js
const incomingSync = song.midiSettings.syncIn;
incomingSync.enableClock();
incomingSync.transport = MIDISyncParameters.resolveTransport('TRANSPORT+SPP').value;
const syncCopy = incomingSync.clone();
syncCopy.disableClock();
song.midiSettings.syncOut.disableClock();
```

```js
const recording = song.midiSettings.recording;
recording.noteChannel = 16;
recording.enableVelocity();
recording.delayKill = MIDIRecordingParameters.resolveDelayKill('BOTH').value;
const recordingCopy = recording.clone();
recordingCopy.disableVelocity();
```

### Input Tracks and Channels

Input tracks have fixed keys 1–8, not a zero-based array. Track channel is 0–16
and instrument 0–127; channel zero remains 00, not OFF. Mode uses a known catalog
code; programChange uses enable/disable actions. Control-map channel has its own
OFF/1–16/ALL catalog. Song-row cue channel is 0–16, with zero-as-OFF still inferred.

```js
song.midiSettings.input.mode = MIDIInputParameters.resolveMode('POLY').value;
song.midiSettings.input.enableProgramChange();
song.midiSettings.input.tracks[1].channel = 16;
song.midiSettings.input.tracks[1].instrument = 0x7F;
const midiInputCopy = song.midiSettings.input.clone();
midiInputCopy.disableProgramChange();
midiInputCopy.tracks[1].channel = 0;
```

```js
song.midiSettings.controlMapChannel = MIDISettings.resolveControlMapChannel('ALL').value;
song.midiSettings.songRowCueChannel = 16;
const midiChannelCopy = song.midiSettings.clone();
midiChannelCopy.controlMapChannel = MIDISettings.resolveControlMapChannel('OFF').value;
midiChannelCopy.songRowCueChannel = 0;
```

### Replace MIDI Settings Groups

Assign a MIDISettings instance to song.midiSettings, or matching instances to
syncIn/syncOut, recording, and input. These copy independently without changing
Song mappings. Input instrument indices remain references; no instruments are
imported or remapped. The following snippets illustrate separate replacements.

```ts
song.midiSettings.syncIn = new MIDISyncParameters({clock: true, transport: 1});
song.midiSettings.syncOut = song.midiSettings.syncIn;
// Each direction is independently owned.
song.midiSettings.syncOut.disableClock();
```

```ts
song.midiSettings.recording = new MIDIRecordingParameters({
  noteChannel: 1, velocity: true, delayKill: 0,
});
```

```ts
const replacementInput = song.midiSettings.input.clone();
replacementInput.tracks[1].channel = 16;
song.midiSettings.input = replacementInput;
```

## Map MIDI Controls

Song.setMIDIMapping installs a mapping in a zero-based slot 0–127. The Song supplies
context; no instrument-type hint is accepted. This example uses a Wavsynth in
instrument slot 00 from MIDI_ALL.m8s.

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

A mapping's channel/control getters return EnumValue objects. Channels are 1–16
or 17 (AL); controls are CC 0–127 or T:X/T:Y (128/129). Range endpoints are 0–255;
reversed and equal endpoints are valid. Live V is not stored authoring input.
new MIDIMapping(options, song) creates a context-bound mapping without installing
it. Use setMIDIMapping to install and clearMIDIMapping to clear a slot.

### Edit Controls and Destinations

```js
const editableMapping = mappingSongCopy.midiMappings[0];
editableMapping.channel = MIDIMapping.resolveChannel('01').value;
editableMapping.control = MIDIMapping.resolveControl('T:X').value;
editableMapping.range = {minimum: 0xFF, maximum: 0x00};
const editedMappingCopy = editableMapping.clone();
editedMappingCopy.range = {minimum: 0x40, maximum: 0x40};
```

Assign destination as numeric `{group, index, parameter}` together, using
Song.resolveMIDIMappingParameter for contextual names. It preserves channel,
control, and range. Both destination edits and whole-slot installation reject
duplicate destinations atomically; clear the other slot first. This explicit API
policy does not reproduce the M8 UI's overwrite behavior.

Every access to mapping.destination returns a fresh immutable interpretation of
its bytes using the owning Song. Instrument targets refer to their stored slot,
including that instrument's Sampler play mode and modulator types, not the UI's
selected instrument. Retained destination objects are snapshots; read the getter
again after context edits. Unsupported targets stay numeric and unlabeled rather
than rewriting bytes.

Standalone mapping clones retain the original Song context; Song clones bind
mappings to the copied Song. Detached mappings check that owner's installed
mappings, excluding only themselves by identity. Reads/copies preserve stored
duplicates and unknown choices; new assignments reject them. Instrument slot
replacement clears its instrument mappings as described earlier. See
[MIDI Mapping Contracts](contracts.md#midi-mappings) for the complete policy.

## Keep Copies and Collections Predictable

Retained banks and row arrays reflect owner-mediated replacement, but a retained
child remains the old child. Use slice/spread/map for shallow collection snapshots;
the child objects still share references. Clones own separate collections and
children. Read-only sizes and slots do not prevent validated edits to their contents.
See [Fixed Collections](contracts.md#fixed-collections-and-addressing).

Constructor options reject undeclared fields, including metadata and raw storage
fields. Nested errors identify the offending input; invalid edits install no
partial state. Plain options apply authoring limits, whereas instance copies
preserve stored outliers. See [Validation Paths](contracts.md#validation-paths-and-causes)
and [Metadata](contracts.md#metadata-and-schema-versions).

## Shared Instrument Tables

For active instruments, `song.instruments[index].table === song.tables[index]`.
Edits through either path affect the same rows and FX. Replacing through
`Song.setTable` or `Instrument.table` copies the input once into a shared owned
Table; retained Song table collections reflect the replacement. Previous Table
references remain detached. Invalid replacements leave both paths unchanged.

When constructing a Song, its `tables` bank defines the shared contents for
slots 0–127, superseding Tables supplied inside instrument inputs. When using
`setInstrument`, the installed instrument instead brings its own copied Table.
Song copies and clones preserve shared identity internally without sharing
mutable objects with their source. Copying an instrument out of a Song produces
an independent standalone instrument.

## Stored Directory

`SongOptions.directory` defaults to `/Songs/` when omitted. This is a library
authoring default, not an inferred M8 startup directory. Loaded paths, including
an empty string, retain their stored value.

```js
const directoryCopy = song.clone();
directoryCopy.directory = '/Songs/Live/';
console.log(directoryCopy.directory); // /Songs/Live/
```

Directory accepts ASCII without null characters, up to 127 bytes, including an
empty string. Assignments preserve spelling and trailing slashes. Invalid edits
raise M8ValidationError at `['directory']` and leave the previous value intact.
The property describes stored Song data; it does not move a file or select a
filesystem output destination. Original directory bytes, including trailing
capacity, remain private through copies and clones. Loaded, edited and newly constructed Songs can be written with `writeSong`.


## Write a Loaded Song File

```js
{
  const {readSong, writeSong} = require('./dist/src');
  const {readFileSync} = require('node:fs');
  const loadedSong = readSong(readFileSync('DEFAULT.m8s'));
  const editableSong = loadedSong.clone();
  editableSong.tempo = 125;
  editableSong.directory = '/Songs/Edited/';
  const output = writeSong(editableSong);
}
```

`output` is independent file content containing the edits. With no edits,
writing is byte-for-byte lossless. Unknown spans, inactive MIDI records and
unchanged string tails remain intact. Copies retain private encodings even when
they omit public source metadata. The writer uses the Song schema context and
takes no version override.

All current settings and banks are encoded, including entries after unset steps.
Shared Instrument Tables are written once from the Song Table bank. Owned
Instrument and Scale replacements bring their preserved encodings; unknown
Song-level spans between known records stay with the destination Song.

Clearing an active MIDI mapping zeroes its channel, control, group and index;
its original parameter/range remnants stay inactive. This matches the captured
instrument replacement outcomes; applying it to explicit clear is a library
policy. Already-inactive records stay exact. No mapping is revived or validated
against playback context while writing.

Changed Song names and directories use zero padding. Restoring the original text
restores its exact original bytes. Fresh Songs use the baseline policy described below. There is no filesystem operation
or firmware conversion. Automated checks and the bounded device integration below
provide separate evidence.


## Write a Newly Constructed Song

Supply complete `SongOptions` and explicit schema context. There is no implicit
blank-Song constructor or writer version override. You can build the banks from
public constructors or independently copy existing components. This example
reuses existing banks while creating a Song with no source-file encoding:

```js
{
  const {Song, readSong, writeSong} = require('./dist/src');
  const {readFileSync} = require('node:fs');
  const template = readSong(readFileSync('DEFAULT.m8s'));
  const {metadata, scale, key, directory, ...settingsAndBanks} = template;
  const created = new Song({
    ...settingsAndBanks,
    name: 'NEW SONG',
    key: key.value,
  }, {schemaVersion: template.schema.version});
  const output = writeSong(created); // Directory defaults to /Songs/.
}
```

The writer generates a header and unknown spans from the reviewed DEFAULT fixture
for Song schema 6.5.0 or 6.6.2. All known fields come from the supplied Song; fixture
names, paths and banks are not imported by the Song baseline. Copied Instruments
and Scales retain their private encodings. Fresh components use their own reviewed
writer defaults; for example, fresh None records need not match opaque bytes of
empty instrument slots in a loaded Song.

Fresh names/directories use zero padding, and unused MIDI mappings are all-zero
records. Provide an ASCII Song name: null does not supply a new name encoding.
Output is deterministic and independent. Writing neither attaches source metadata
nor changes whether the Song or its clones are freshly constructed.

The nonzero unknown-byte baselines are explicit library choices, not proof of
firmware defaults or the meaning of those bytes. Verification reconstructs existing
fixtures programmatically with documented directory/Scale name padding and None component-baseline differences.
Device reload of fresh output remains a separate integration check.


### Device Integration

WRITE_NEW was constructed through public APIs, loaded on 6.6.3C and saved as
WRITE_BACK. Captures verify Project settings, Phrase 00 and Wavsynth controls;
the user confirmed playback and successful reload. All musical banks and the
active instrument remain byte-identical after saving. Changes are confined to
the name/path, opaque directory capacity, one unknown Project byte, and names
of unused None slots (zero-filled empty names become FF-filled uninterpreted
names). Those saved bytes remain exact through reading, writing and copying.

Tests reconstruct the synthetic input exactly and round-trip the M8 output.
This verifies one fresh Song on 6.6.3C, not every authoring combination or 6.5.x.
The complete provenance, captures and diff are recorded in the schema repository's
[Song research](https://github.com/whitlockjc/m8-lib/blob/3a4cf8a6286ced020b1d8f1051989b52c10629ed/docs/research/RESEARCH_SONG.md#fresh-song-writer-integration-on-663c).


## Construct Default Phrases

`new Phrase()` creates sixteen independently editable rows. `new PhraseRow()`
uses unset note, instrument and volume cells plus three empty FX. Partial options
such as `new PhraseRow({note: 0, instrument: 0, fx1: {value: 32}})` override only
specified controls. Missing or undefined options use canonical M8 defaults;
explicit zero and null retain their meaning. Setters still reject undefined.

A supplied rows collection must have exactly sixteen present row options or
instances. Empty row options are valid; holes and undefined entries are not.
Copies retain stored outliers and use the destination Phrase's instrument context
for FX resolution, following [Behavioral Contracts](contracts.md).


## Construct Default Chains

`new Chain()` creates sixteen independently owned rows. `new ChainRow()` defaults
to an unset phrase reference and zero transpose. Partial options such as
`new ChainRow({phrase: 0})` preserve explicit zero; missing or undefined options use
canonical M8 defaults. Null is valid for phrase references, but not transpose.
Setters remain strict and do not accept undefined as a reset.

Supplied row collections must contain exactly sixteen present row options or
instances. Empty options are valid; holes and undefined entries are rejected.
Copying remains lossless and does not import or remap referenced Phrases.

See [JSON and YAML Files](file-format-guide.md) for explicit format selection,
complete document shapes, optional byte preservation, and import validation.
