---
title: Creating and Editing a Scale
---

# Creating and Editing a Scale

Create a Scale with defaults or load an existing file, then edit its tuning and
intervals. These CommonJS examples run in page order from the built repository
root. TypeScript uses the same API with imported types and compile-time checks.
Shared validation, copying, and provenance rules are in
[Behavioral Contracts](contracts.md).

## Create with Defaults

```js
const { Scale, ScaleInterval } = require('./dist/src');
const scale = new Scale({ name: 'CUSTOM', tune: 442 });
const note = new ScaleInterval({ enabled: false });
```

With no options, {@link Scale} defaults to CHROMATIC, 440 Hz, and twelve enabled
intervals with zero offsets. {@link ScaleInterval} defaults to enabled with zero
offset. Omitted or undefined properties use defaults; false, zero, and an empty
name are retained.

{@link ScaleOptions} contains authoring properties only. If supplied, intervals
must contain exactly twelve present ScaleIntervalOptions or ScaleInterval objects.
Each entry is independently copied. The collection follows Scale View order;
it does not store absolute MIDI pitches or the Song's key. Its size and slots
cannot be changed, but the contained intervals remain editable.

## Load an Existing File

```js
const fs = require('node:fs');
const { readScale } = require('./dist/src');
const loaded = readScale(fs.readFileSync('CUSTOM.m8n'));
console.log(loaded.name, loaded.tune);
```

{@link readScale} accepts Uint8Array bytes, including Node Buffer. It routes by
the file header and rejects a different file kind without firmware conversion.
See [Readers and Errors](contracts.md#readers-and-errors) for failure categories.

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

Scale exposes name and tune setters. Each ScaleInterval exposes an offset setter
and read-only enabled state: use enable() and disable(), not boolean assignment.
Both actions retain the interval's offset, including preserved outliers. Constructor
options still accept a validated boolean enabled value.

| Property | Authoring contract |
| --- | --- |
| Scale.tune | Absolute Hz, 420.00–460.00 inclusive, in 0.01 increments |
| ScaleInterval.offset | Semitones, -24.00 through +24.00 inclusive, in 0.01 increments |

Values are not rounded or clamped. These are authoring limits, not the full
capacity of the stored bytes. Tuning extrema were checked on 6.6.3C; this does
not claim a separate 6.5.x boundary test. The interval range follows the manual's
Scale View section. API hundredth precision is distinct from UI edit gestures.

Read-only tuneDisplay formats two decimal places. enabledDisplay and offsetDisplay
reflect the interval's current state; the latter is null when disabled. Packed
mask bits and stored tuning-offset/hundredths representations remain internal.
The same editing rules apply to Song-embedded Scales.

## Display Notes in a Key

A Scale has no Song owner or stored key. Supply a key from 0 (C) through 11 (B)
to noteDisplay(index, key), with a zero-based interval index from 0 through 11.

```js
console.log(scale.noteDisplay(0, 4)); // "E"
console.log(scale.noteDisplay(2, 4)); // "F#"
console.log(scale.noteDisplay(8, 4)); // "C"
```

These are octave-free Scale View row labels. Disabled intervals still have note
names, and tuning offsets do not rename them. offsetDisplay separately formats
the tuning adjustment.

For a Song, song.scaleNoteDisplay(index) uses its selected Scale and key. Unknown
stored Song keys outside 0–11 produce null. Both methods reject invalid row
indices; Scale.noteDisplay also rejects invalid keys. See the
[Song workflow](song-guide.md#scale-selection-and-key).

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

Validation applies in JavaScript and TypeScript. Invalid edits leave the previous
state intact. Use context, the structured path, and expected guidance to identify
the issue; see [Validation Paths and Causes](contracts.md#validation-paths-and-causes).

Reading and copying preserve offsets and tuning outside authoring limits, hidden
mask bits, and exact stored float precision. Unrelated edits—including interval
enablement—do not normalize them. Explicitly reassigning a preserved outlier
through a setter still has to meet authoring limits. Assigning tune replaces its
internal stored offset; otherwise even precision too small to survive conversion
to absolute Hz remains preserved.

## Copy Without Sharing Editable State

```js
const copy = loaded.clone();
copy.intervals[0].disable(); // Does not change loaded.
const fresh = new Scale(loaded); // Copies content without source metadata.
```

{@link Scale.clone} retains provenance and preserved values with independent
intervals. new Scale(loaded) copies content without original file metadata.
{@link ScaleInterval.clone} makes an independent interval. See
[Copying and Replacement](contracts.md#copying-and-replacement).

metadata.source.bytes returns defensive copies of the original input, never
serialized edits. Writing those bytes will not save changes made through this
API. See [Metadata and Schema Versions](contracts.md#metadata-and-schema-versions)
and [Coverage and Limitations](coverage.md).

## Encode a Scale File

```js
const { writeScale } = require('./dist/src');
const output = writeScale(scale);
const restored = readScale(output);
console.log(restored.name); // "MY SCALE"
```

{@link writeScale} returns a fresh Uint8Array. Save those bytes with your application's
file API; the writer performs no filesystem operations and does not mutate the Scale
or its metadata. It uses scale.schema and accepts no conversion or version override.
Standalone and Song-embedded Scales use the same writer.

Unchanged files round-trip byte-for-byte. Private encoding information preserves
original name bytes and padding through reads, copies, clones, and Song embedding,
independently of public source metadata. Hidden mask bits, disabled interval offsets,
and finite stored outliers are preserved. A changed name uses zero padding; an
unchanged name retains its original encoding. A null name can only be written when
its original undecodable name bytes were retained.

New Scales use the reviewed CHROMATIC default encoding for schema 4.0.1, including
its name padding. Schema-generated field offsets, widths, repetition counts and
endianness govern output. Invalid instances or unencodable content raise
M8ValidationError with structured field paths. Existing fixtures verify lossless
round-trips. Fresh constructor and setter paths also reproduce SCALE_A and SCALE_B
byte-for-byte, and edits reproduce the recorded A-to-B transition.

MODIFIED exposes a precision limitation: authoring its displayed 439.97 Hz matches
all bytes except the first tuning-offset byte (file offset 0x38). The original
float bytes are `80 C2 F5 BC`; fresh authoring produces `8F C2 F5 BC`. Both display
439.97. Unchanged reads, copies, and clones retain the original bytes exactly.
A controlled 6.6.3C Song pair now demonstrates that whole-Hz up/down edits
change the stored float while returning to 439.97: TUNE_A stores the fresh-authoring
encoding, TUNE_B stores the MODIFIED encoding. The original MODIFIED edit history
remains unknown. Explicit tune assignment authors the numeric value; it does not
replay device gestures. Reading and copying preserve either encoding. Thus matching displayed
values does not guarantee identical float encodings. Newly authored output has
not been reloaded on M8 hardware; that remains an additional integration check,
not a prerequisite for the programmatic comparisons.


## Exchange JSON or YAML

```js
const json = writeScale(scale, { format: 'json' });
const fromJSON = readScale(json, { format: 'json' });
const yaml = writeScale(fromJSON, { format: 'yaml', preserveBytes: false });
const fromYAML = readScale(yaml, { format: 'yaml' });
```

Binary remains the default. Text formats are explicit, use complete object-format
version 1 documents, and carry the exact Scale schema version. There is no target
firmware override or conversion. Missing fields are errors, not default requests.

Text exports include `preservation.encoding: base64` and `preservation.bytes` by
default. These bytes reflect current edits. Imports decode that snapshot through
the binary reader, retain unchanged stored values privately, and validate changes
to `data` through the existing setters. This supports hand editing without losing
padding, unknown bits, or the exact stored tuning float. Imports do not fabricate
original-file metadata from the snapshot. Copies and clones retain the encoding.

`preserveBytes: false` omits that section and requires every value to satisfy
ordinary authoring limits. Text exports use two-decimal tune and interval values.
Without preservation, the displayed values are recreated and original hidden
floating-point precision can be lost. Out-of-range values and other stored
outliers still require preservation. See [Decimal Precision](file-format-guide.md#decimal-precision).

Invalid fields report {@link M8ValidationError} paths such as
`['data', 'intervals', 3, 'offset']`. Malformed text produces {@link M8ReadError}
with its cause. Duplicate keys, unknown YAML tags, cycles and excessive expansion
are rejected (100 parser alias budget; 10,000 traversed nodes). No partially edited
Scale is returned after a failure. Shared rules remain in
[Behavioral Contracts](contracts.md).

See [JSON and YAML Files](file-format-guide.md) for explicit format selection,
complete document shapes, optional byte preservation, and import validation.
