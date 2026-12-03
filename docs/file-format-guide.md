---
title: JSON and YAML Files
---

# JSON and YAML Files

## Select a Format

All four typed readers and writers accept an explicit `format`: `m8` (the
binary default), `json`, or `yaml`. Text readers take strings; binary readers take
Uint8Array or Buffer. Writers return strings for text and Uint8Array for binary.
`readM8` routes a text document by `kind`. No format sniffing or conversion occurs.

```js
const { Theme, Sampler, Song, readTheme, readInstrument, readSong, readM8,
  writeTheme, writeInstrument, writeSong } = require('./dist/src');
const themeText = writeTheme(new Theme(), { format: 'yaml' });
const themeFromText = readTheme(themeText, { format: 'yaml' });
const instrumentText = writeInstrument(new Sampler({}, { schemaVersion: '6.0.2' }),
  { format: 'json' });
const instrumentFromText = readInstrument(instrumentText, { format: 'json' });
const songText = writeSong(new Song({}, { schemaVersion: '6.6.2' }), { format: 'json' });
const songFromText = readSong(songText, { format: 'json' });
console.log(readM8(songText, { format: 'json' }) instanceof Song); // true
```

Scale uses the same options; see [Scale Interchange](scale-guide.md#exchange-json-or-yaml).
The shared option types are BinaryFormatOptions, TextReadOptions, TextWriteOptions,
FileReadOptions, and FileWriteOptions.

## Document Contents

Each document has `formatVersion: 1`, `kind`, an exact file `schemaVersion`, and
complete `data`. Format version describes JSON/YAML; schema version describes the
M8 layout, not its firmware version. Import validates both without converting.

YAML uses uppercase hex integers such as `0x7F` for M8 hex controls, with
canonical enum labels beside their values. Decimal fields retain decimal notation: tempo, Scale
tuning/offsets, EQ frequency/gain/Q, PPQ, MIDI channels/bank/program/CC numbers,
and FM ratio/fine. CC values remain hex. JSON uses decimal numbers.

Shared field annotations select presentation without changing values or types.
Null, booleans and strings remain unchanged; hex-looking strings are quoted.
Both decimal-only and mixed hex/decimal YAML are accepted. Fractional decimal
fields use the precision rules below; hexadecimal and integer controls are unchanged. Fixed banks are complete, tracks are keyed 1–8, and array positions retain
their zero-based indices. Song Tables appear only in the Song bank; importing
reestablishes shared Instrument Tables, owned modulators and MIDI mapping context.
Combined display labels, HSV, swing, metadata, and owner links are not serialized.
Canonical enum labels are included as described below.

## Decimal Precision

Scale tune, Scale interval offsets, EQ gain and Song tempo export as numbers with
at most two decimal places, matching M8 precision. For example, a stored Scale
tune of 439.97000002861023 exports as `439.97`. Integer decimal controls remain
integers, and out-of-range stored values remain exact rather than being rounded
into validity. This is field-specific; hex controls and enum values are unchanged.

With a preservation snapshot, an unchanged displayed value retains its original
bytes. Import also recognizes the snapshot's exact decoded value. Actual edits
use the existing validated setters; supplied values are never silently rounded.
Thus TUNE_A and TUNE_B can both export `439.97` yet each round-trip byte-for-byte.
Without preservation, only the displayed value is recreated, so hidden fractional
precision may be lost. Numeric getters and binary read/write behavior are unchanged.
Numbers need not retain trailing zeros: `440` and `440.00` denote the same number.

## Compact YAML

Set `compact: true` for small leaf objects on one line. Omit it or use false for
the existing expanded style. It is a YAML writer option; JSON/binary writers and
all readers reject it. Byte preservation remains an independent option.

```js
const compactInstrumentText = writeInstrument(instrumentFromText, {
  format: 'yaml',
  compact: true
});
const compactInstrument = readInstrument(compactInstrumentText, { format: 'yaml' });
console.log(compactInstrument.parameters.playMode.value);
```

For example, a known play mode can appear as
`playMode: { value: 0x08, label: OSC PP }`. Enums, RGB colors, FX records and
Scale/Chord intervals qualify when they have one to three scalar fields. The
rendered line must fit within 120 characters including indentation and its
property/sequence prefix; otherwise the map stays expanded. Larger/nested objects,
arrays, multiline values and commented fields stay expanded too. Long scalars
such as base64 snapshots retain the existing rendering behavior; this is not a
hard line-length limit on the entire file.

Compact output changes layout only. Complete banks, labels, numeric types, nulls,
booleans and snapshot bytes are identical after parsing. Compact alone adds no aliases, comments,
omitted defaults or additional reader options are needed.

## Contextual YAML Comments

Set `comments: true` to add context beside numeric fields and collection entries.
It defaults to false and works with either compact or expanded YAML:

```js
const commentedInstrumentText = writeInstrument(instrumentFromText, {
  format: 'yaml', compact: true, comments: true
});
const commentedInstrument = readInstrument(commentedInstrumentText, { format: 'yaml' });
console.log(commentedInstrument.parameters.playMode.value);
```

Comments identify Sampler `modeAmount` as DETUNE, STEPS or BPM, collection slots
and row/step positions, and known global EQ targets in MIDI mappings. For example,
`modeAmount: 0x00 # BPM` describes the current play mode's amount. Position comments
precede entries, so compact leaf maps remain compact. Unknown modes/targets get no
guessed description. Existing enum labels are not repeated.

FX comments reuse [command context resolution](table-guide.md#command-context).
Resolved commands get only the canonical label, such as `# PLY`, above the FX
property. Missing context gets `# Instrument context required`, unrecognized
commands get `# Unknown FX command`, and unset commands get no comment. Compact
FX records remain on one line. Numeric command and argument values are unchanged.

Instrument Tables use their owner; Song Tables use their existing editing owner,
and Phrases use conservative local instrument history. Modulator labels reflect
the owner's current modulator types. These are editing-context labels, not a
playback simulation or guaranteed execution target. No argument interpretation
or label-based FX input is added.

Comments are presentation only: readers ignore them and writers regenerate them
from current values. Edited comments cannot change data. Byte preservation is
independent. JSON/binary writers and all readers reject the `comments` option;
YAML readers accept commented text without any additional option.

## Enum Values and Labels

Recognized enums export both a numeric value and its canonical M8 label:

```yaml
playMode:
  value: 0x08
  label: OSC PP
```

JSON uses the same object, with `8` instead of `0x08`. Inputs may use a number,
an exact label, `{ value }`, `{ label }`, or both. For example:

```js
const authoredDocument = JSON.parse(instrumentText);
authoredDocument.data.type = 'Sampler';
authoredDocument.data.parameters.playMode = 'OSC PP';
authoredDocument.data.modulators[0].destination = { value: 3, label: 'LOOP ST' };
const authoredInstrument = readInstrument(JSON.stringify(authoredDocument), { format: 'json' });
console.log(authoredInstrument.parameters.playMode.value); // 8
```

Labels are case-sensitive. Supplied values and labels must agree; neither silently
wins. Ambiguous labels require a numeric value. Unknown labels, extra object keys,
and numeric strings such as `"0x08"` are rejected. MIDI channel labels such as
`"01"` remain valid exact catalog labels, not numeric-string coercion.

Unknown stored codes export only `{ value }`, with no invented label. They may
remain unchanged with a preservation snapshot, but cannot be newly authored.
Unset remains plain null. Recognized enums regain their labels on every export.

Resolution uses the document schema and actual owner: modulator destinations use
their instrument; MIDI mapping parameter labels use the final Song instrument,
Sampler play mode and modulator type. A label from another context is rejected.
Numeric references and ordinary controls remain numbers. FX commands/arguments
retain their existing numeric/null contract; this does not add FX label inputs.

## Preserve Bytes or Export Semantic Data

Text output includes an optional base64 `preservation` snapshot by default. It
contains the object's current binary output, including edits and unknown bytes.
An unchanged import/write round-trip retains those bytes. Changing semantic fields
applies the same validation as API editing; unchanged stored outliers survive.
Each import owns its mutable resources independently of callers and other imports.
A rejected import returns no partially edited object.
The snapshot is private encoding, not fabricated source-file provenance, including
for embedded Instruments. See [Behavioral Contracts](contracts.md).

```js
const semanticTheme = writeTheme(themeFromText, { format: 'json', preserveBytes: false });
const recreatedTheme = readTheme(semanticTheme, { format: 'json' });
console.log(recreatedTheme.background.r === themeFromText.background.r); // true
```

Without preservation, every field must satisfy current authoring rules. Private
bytes use the reviewed baseline; unknown bytes and stored outliers cannot be
recreated from semantic data alone. Unknown Groove PPQ selectors are rejected by
text export/import even with preservation: they have no numeric PPQ equivalent.
Binary reading, copying, and writing still preserve them.

A top-level Instrument type cannot change against a snapshot of another variant;
use a semantic-only document for that construction. Song instrument replacement
uses the validated replacement contract while retaining its separately specified
Table bank. The document supplies the final MIDI mappings: use null to leave a
slot unused, or provide a mapping valid for the final referenced instrument and
modulator configuration. Mapping labels are resolved after those owners are
installed; old mappings are not restored as an intermediate step. Final mapping
changes retain duplicate checks. Other context restrictions remain those of the
owning domain objects.

## Loaded Values and Authoring Data

The public writer expands known enums into value/label objects. Canonical default
files may use numeric shorthand with explanatory YAML comments; those files are
valid inputs, not examples of the public writer's enum output. The original
numeric-only proposal is retained in the
[constructor review history](constructor-defaults-review.md#numeric-enum-representation-decision).

Keep these distinctions when inspecting a loaded document:

| Example | Representation | Interpretation |
| --- | --- | --- |
| SAM_PARAMS playMode | `{ value: 8, label: "OSC PP" }` | Known choice; YAML uses `0x08`. |
| PROJECT key | `{ value: 15 }` | Unknown stored choice, preserved without a guessed label. |
| NOTE_OFF Phrase note | `{ value: 128, label: "OFF" }` | Note-off, distinct from an empty `null` note. |
| DEFAULT Song Instrument name | `null` | Uninterpreted original name, not a fresh empty string. |
| MODIFIED Scale tune | `439.97` | M8 display precision; its snapshot retains the exact stored offset. |

These are excerpts from existing fixtures, not complete authoring documents.
Unchanged values retain their snapshot encoding. Semantic-only export represents
display precision without hidden-fraction fidelity. It still rejects out-of-range
values, unknown choices or uninterpreted names that do not meet authoring rules.
New names require strings and new tuning values use hundredth-Hz precision. This does not add display fields or change how unset
controls and unused mapping slots use null.

## Fixture Examples

[Generated JSON/YAML excerpts](interchange-examples.md) show all four file types,
including both supported Instrument and Song schemas. They are excerpts, not
complete documents for import. Regenerate them with `node examples/interchange.cjs`
after building; the script verifies complete binary round-trips before extracting
examples. YAML excerpts preserve the public writer's actual hex formatting and
comments. The representation review is complete; no new format options are
required beyond those described in this guide.

## Validation and Errors

Documents must be complete: constructor defaults do not silently fill omitted
fields. Unknown keys, duplicate keys, unsupported versions, wrong kinds, invalid
base64 or mismatched snapshots are rejected. M8ValidationError identifies context
and a property/index path; M8ReadError identifies malformed JSON/YAML syntax.
Caller exceptions remain unchanged. See [Readers and Errors](contracts.md#readers-and-errors).

YAML accepts bounded aliases, rejecting cycles and unknown tags. Weighted
alias-expansion budgets are 100 for small files and 100,000 for Songs. Accounting
includes anchors and nested expansion, rather than simply counting references.
Both formats use visited-node limits of 10,000 and 2,000,000 respectively. Exceeding either budget
produces M8ReadError with the parser cause. Aliases do not create shared mutable
domain objects. No files are read from or written to disk by these APIs.

JSON rejects duplicate names after decoding escapes: `"a"` and `"\u0061"`
conflict within one object; reuse in separate objects is valid. Syntax failures
retain native SyntaxError causes. Duplicate-key failures have a SyntaxError cause
identifying the decoded key and its zero-based UTF-16 position, wrapped in
M8ReadError with code INVALID_FILE.

Typed readers and readM8 report non-object document roots at path `[]` and use
matching property/index paths for matching-kind field failures. Their contexts
identify the invoked reader; readM8 still dispatches valid documents by kind.

For recognized Instrument and modulator types, structural validation reports the
invalid field in that variant (for example `data.instruments[0].name`), rather than
an unrelated variant's `type` mismatch. Required and extra fields include the
field name in the path. The error retains its structured validation cause;
unknown or missing type choices still reject. This affects diagnostics only,
not authoring limits or acceptance of preserved stored values.
