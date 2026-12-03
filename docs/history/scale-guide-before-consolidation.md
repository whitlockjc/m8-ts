# Scale Guide Before Consolidation

Historical review record from reader commit c1b904e, including superseded
enablement guidance. Use the [current Scale guide](../scale-guide.md) for usage.



Examples use CommonJS from the root of the built repository. The package is a
local proof of concept, not a published package. TypeScript callers use the same
API with imported types and compile-time checks.

## Create with Defaults

```js
const { Scale, ScaleInterval } = require('./dist/src');
const scale = new Scale({ name: 'CUSTOM', tune: 442 });
const note = new ScaleInterval({ enabled: false });
```

{@link ScaleOptions} contains editable properties only. With no options,
{@link Scale} defaults to `CHROMATIC`, 440 Hz, twelve enabled notes and zero offsets.
{@link ScaleInterval} defaults to enabled with zero offset. Omitted or `undefined` properties
use defaults; supplied `false`, `0` and an empty name are retained.

If you supply `intervals`, supply exactly twelve present interval options or ScaleInterval
objects. Each entry is copied; the result owns its notes. Sparse arrays and invalid
values are rejected. The collection follows Scale View order; it does not store
an absolute MIDI pitch or the Song's selected key.

## Load an Existing File

```js
const fs = require('node:fs');
const { readScale } = require('./dist/src');
const loaded = readScale(fs.readFileSync('CUSTOM.m8n'));
console.log(loaded.name, loaded.tune);
```

{@link readScale} accepts bytes, including a Node Buffer. It selects the schema
from the file header and rejects a different file kind. There is no automatic
firmware conversion. See {@link FileMetadata} for original file information.

## Edit and Inspect

```js
scale.name = 'MY SCALE';
scale.tune = 442;
scale.intervals[0].enable();
scale.intervals[0].offset = 0.25; // Semitones, in hundredth-semitone increments.

console.log(scale.tuneDisplay); // "442.00"
console.log(scale.intervals[0].offset); // 0.25
console.log(scale.intervals[0].offsetDisplay); // "00.25"
```

Only `name` and `tune` are editable on Scale. ScaleInterval has a validated `offset` setter; use `enable()` and `disable()`
to change its read-only `enabled` state. Derived getters stay read-only. Display getters use the `{parameter}Display` naming convention and always reflect
current state. `tuneDisplay`, `enabledDisplay`, and `offsetDisplay` are read-only.
Read each ScaleInterval’s `enabled` property; the packed enabled-note mask is internal.

The twelve-note collection cannot grow, shrink or have entries replaced.
Each contained ScaleInterval remains editable. The same behavior applies to
`song.scales[0]` returned by {@link readSong}.

## Display Notes in a Key

A Scale stores intervals, not its host Song's key. Supply a numeric key to
`noteDisplay(index, key)`: keys run from 0 (C) through 11 (B), and indexes are
zero-based rows from 0 through 11.

```js
console.log(scale.noteDisplay(0, 4)); // "E"
console.log(scale.noteDisplay(2, 4)); // "F#"
console.log(scale.noteDisplay(8, 4)); // "C"
```

For a loaded Song, `song.scaleNoteDisplay(index)` supplies its selected Scale
and key automatically. It returns null for stored key codes outside the verified
0–11 catalog. Invalid row indexes throw M8ValidationError in both methods;
Scale.noteDisplay also rejects invalid keys.

These are Scale View row labels, without an octave. Disabled rows still have
note names. Offsets do not rename rows: `note.offsetDisplay` separately formats
the tuning offset and returns null when that offset is hidden by disabled state.
Neither method assigns a key or Song owner to the Scale or its intervals.

## Handle Invalid Edits

```js
const { M8ValidationError } = require('./dist/src');
try {
  scale.intervals[0].offset = 0.001;
} catch (error) {
  if (!(error instanceof M8ValidationError)) throw error;
  console.log(error.code); // "INVALID_VALUE"
  console.log(error.context); // "ScaleInterval"
  console.log(error.path); // ["offset"]
  console.log(error.expected);
}
console.log(scale.intervals[0].offset); // Still 0.25
```

Checks run in JavaScript too. They reject invalid values before changing state;
values are not silently clamped or rounded. Bounds describe storage capacity,
not a claim that every possible value is useful musically or accepted by M8's UI.

## Copy Without Sharing Editable State

```js
const copy = loaded.clone();
copy.intervals[0].disable(); // Does not change loaded.
const fresh = new Scale(loaded); // Copies content without source metadata.
```

{@link Scale.clone} retains the original source provenance and preserved state.
It owns independent ScaleIntervals and defensive source-byte access. `new Scale(loaded)`
copies content but has no original file metadata. {@link ScaleInterval.clone} makes an
independent ScaleInterval.

## Saving Is Not Implemented

There is no writer yet. `metadata.source.bytes` is always the original input,
not a serialization of your edits. Do not write those bytes expecting the edits
to be included. A Scale writer and m8c comparison remain deferred. Theme and
Color already follow the reviewed construction, validation and ownership rules.


## Interval Naming

`ScaleInterval` replaces the former `Note` class. Its constructor takes
`ScaleIntervalOptions`; `enabled` defaults to true and `offset` defaults to zero.
The offset is a tuning adjustment in semitones, distinct from the byte-valued
`ChordInterval.value`. Both classes retain validated editing and independent
cloning. Public constructor inputs use the `Options` suffix whether properties
are required or optional; that distinction is expressed by their declarations.

Scale intervals also provide `enable()` and `disable()` without changing their tuning offsets. Validated boolean property assignment remains available.

## Interval Authoring Limits

New `ScaleInterval` options and `offset` assignments accept -24.00 through +24.00
semitones, inclusive, in increments of 0.01 without silent rounding. The range
comes from the official M8 manual's Scale View section (printed page 28). The
retained 0.01 API precision is distinct from separately verified UI adjustment
steps. Invalid assignments leave prior state unchanged.

Reading and copying existing intervals, Scales and Songs preserves offsets
outside that authoring range. Enabling/disabling such an interval preserves its
stored offset; explicitly assigning an offset must satisfy the authoring range.
Plain options cannot author out-of-range values, even if those values came from
a file. Copies of domain instances preserve them. Source bytes, hidden enablement
bits and tuning precision remain unchanged. Reference tuning has separate
authoring limits, documented below.

### Reference Tuning Authoring Limits

`new Scale({ tune })` and `scale.tune = value` require **420.00–460.00 Hz**
in **0.01 Hz** increments. Invalid values throw `M8ValidationError` at
`Scale.tune` without changing state; values are not rounded or clamped.
The user confirmed the extrema in Scale View on firmware 6.6.3C. Their combined
small/large edits on each side of the decimal changed 440.00 to 451.11; this is
consistent with 10/1 Hz and 0.10/0.01 Hz steps, not separate captured step tests.

Reading standalone or embedded Scales, `clone()`, and `new Scale(existingScale)`
preserve the original float tuning offset, including out-of-range values and
precision finer than hundredths. Other edits do not normalize it. Explicitly
assigning a loaded value back to `tune` still requires the authoring rules.
Source bytes remain original provenance. This shared API rule is based on the
6.6.3C observation, not a separate 6.5.x UI boundary test.

ScaleInterval exposes semitone `offset` and domain-specific `offsetDisplay`. Integer
hundredths are internal storage units, not an additional public getter or input.
Reading and cloning preserve stored offsets outside the authoring range; enablement
edits do not normalize them. New offset assignments still validate -24 through +24
in 0.01 steps. The stored tuning offset is internal; use Scale.tune and Scale.tuneDisplay.


## Scale TUNE API Cleanup Completed

Scale.tune and ScaleOptions.tune use the M8 TUNE name and represent absolute Hz.
Scale.tuneDisplay formats two decimal places. Public tuningHz, tuningHzDisplay
and tuningOffsetHz are removed without aliases. Authoring remains 420–460 Hz
in 0.01 increments. Reading, copying, cloning and unrelated edits retain the
original stored offset privately, including outliers and precision too small to
survive conversion through absolute Hz. Explicit tune assignment replaces that
offset. Existing fixtures and synthetic precision checks provide coverage; no
new device evidence, schema change or writer is introduced.
