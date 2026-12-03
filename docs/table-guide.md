---
title: Editing Instrument Tables
---

# Editing Instrument Tables

Each active instrument owns a Table with sixteen TableRow objects. Each row owns
three FX objects named fx1, fx2, and fx3. None.table is null and read-only. These
examples use CommonJS from the built repository root; JavaScript examples run in
page order. Shared rules are in [Behavioral Contracts](contracts.md).

## Edit Rows and FX Bytes

```js
const {readInstrument, LFOParameters, display} = require('./dist/src');
const fs = require('node:fs');
const instrument = readInstrument(fs.readFileSync('SAM_PARAMS.m8i'));
const row = instrument.table.rows[0];
row.transpose = 0x0C;
row.volume = 0x60;
const fx = row.fx1;
fx.command = 0x83;
fx.value = 0x10;
console.log(instrument.table.resolveFX(0, 'fx1').command.label); // PLY, from this Sampler
console.log(display.hex(fx.value)); // 10
row.volume = null; // Unset, stored as FF
```

Table N (transpose) accepts integers 0–255 and has no unset state. Volume accepts
0–127 or null; use null instead of the FF storage sentinel. These authoring limits
were user-confirmed on 6.6.3C. Reads and copies preserve stored volume outliers;
editing transpose or FX does not normalize them. Explicit volume assignment must
satisfy the authoring limits.

FX.command and FX.value accept every integer byte 00–FF. Numeric construction,
editing, and cloning do not reject unknown commands or missing instrument context.
This storage contract does not establish UI selectability or meaningful execution.
Changing context never clears FX. See
[Construction and Validation](contracts.md#construction-and-validation).

## Construct and Replace Rows

Table accepts TableOptions or an existing Table; TableOptions.rows requires
sixteen complete row options or TableRow instances. TableRow accepts TableRowOptions
or an existing TableRow. Row options require transpose, volume, fx1, fx2, and fx3.
Each FX input accepts FXOptions or an FX instance and is independently copied.
FXOptions.command is a numeric byte, not a command-choice object. Fields are
required and unknown option names are rejected.

Use table.setRow(index, row) with a TableRow instance to replace a row. Edit
row.fx1/fx2/fx3 directly, or assign an FX instance to replace one with an independent
copy. Replacements preserve stored bytes and outliers; invalid inputs leave the
container unchanged. Resolution uses the destination Table's context, never a
source row's owner.

Rows are indexed 0–15. FXSlot is 'fx1' | 'fx2' | 'fx3'; numeric FX slot selectors
are rejected. For iteration, use [row.fx1, row.fx2, row.fx3]. The rows collection
is fixed and stable, and the three named FX properties cannot be removed or
extended. See [Fixed Collections and Addressing](contracts.md#fixed-collections-and-addressing).

## Command Context

FX stores numeric command and value bytes, without an instrument reference or cached
label. Use Table.resolveFX(row, slot, instrument?) or Phrase.resolveFX(row, slot,
instrument?) to interpret a command. Indices are zero-based. Omit the optional
instrument to use the container's available editing context; null is invalid.
An explicit active Instrument overrides that context for this call only.

The immutable result is one of:

- status: unset, with no named command.
- status: resolved, with command containing value, id, label and known: true.
- status: requires_instrument, with the original command byte in value.
- status: unrecognized, with the original command byte in value.

Shared commands resolve without an instrument, even if their execution affects the
current instrument (for example EQI). Instrument-specific and modulator commands
require an instrument. Missing context does not establish that stored bytes are
invalid. Unknown commands are preserved without invented labels. The FF unset
byte is exposed as null; container resolution returns status: unset without an instrument.

An Instrument's dedicated Table exposes its instrument as default editing context.
Song slots 0–127 with an active instrument share that instrument’s Table and
default context. None slots and slots 128–255 have no default. A Table can be used with a different effective
instrument during playback; its default is not a guaranteed execution target.
Resolution reads the supplied/default instrument's current modulator types, so
replacing a modulator changes the resolved label without rewriting either byte.

A Phrase in a Song uses that Song's actual instruments. Starting with unknown
incoming state, it follows explicit instrument cells and local carry through empty
cells. INS, CHA, NTH, RND, RNL, HOP, SNG, DEL and REP conservatively invalidate
inference for their row and following rows until a later unconditional explicit
instrument cell. A detached Phrase without a bank cannot resolve instrument
indices. Explicit context can still be supplied. These are bounded editing rules,
not playback simulation: jumps into a Phrase, cross-track state, FX execution
ordering and runtime changes are not inferred. No resolution call executes FX or
modifies saved instrument settings.

Named command selection belongs to FX; containers determine display context, not permanent FX ownership.


## Display Commands and Arguments

Use Table.fxCommandDisplay(row, slot, instrument?) or the equivalent Phrase
method for the command label only. Both delegate to FX.commandDisplay using
available container context. Format the argument separately with display.hex.

```js
console.log(instrument.table.fxCommandDisplay(0, 'fx1')); // PLY
const {Table} = require('./dist/src');
const detachedTable = new Table(instrument.table);
console.log(detachedTable.fxCommandDisplay(0, 'fx1')); // ---: no default instrument
console.log(detachedTable.resolveFX(0, 'fx1').status); // requires_instrument
console.log(detachedTable.rows[0].fx1.command); // 131 (83 hex), unchanged
```

Unresolved and unrecognized commands display as ---, as does the actual FF unset
command. Inspect resolveFX or test command === null to distinguish unset from unavailable labels.
Formatting never substitutes FF for an unavailable label. Dashes for arbitrary
unknown codes are an API fallback, not a claim of exhaustive hardware parity.

The 6.6.3C FX_CTX_A/B/C fixtures retain command/argument pairs 83 01 and 93 10
when the instrument reference is cleared and instrument 00 is reset to None.
C's capture shows ---01 and ---10. B's device labels were inconsistent; the API
resolves deterministically from available context without emulating transient
editor state. A resolves PLY/AT1; B and C require instrument context. Supplying a
Sampler with AHD ENV resolves those labels for that call without retaining context.
This evidence establishes neither playback behavior nor file writing.

## Select Commands by Name or Inspect Bytes

FX.commandDisplay(instrument?) returns a label such as PLY, AT1, or ---, retaining
no context. An actual Instrument supplies its type and current modulator types;
a type string is insufficient. Omit context for shared commands. Null and None
are not active-instrument overrides.

```js
const {FX} = require('./dist/src');
const namedCommand = FX.resolveCommand('PLY', instrument);
const selectedFX = new FX({command: 0xFF, value: 0x10});
selectedFX.setCommand('play', instrument);
console.log(selectedFX.command); // 131 (83 hex)
console.log(selectedFX.commandDisplay(instrument)); // PLY
console.log(selectedFX.commandDisplay()); // ---: no retained context
console.log(display.hex(selectedFX.value)); // 10
```

FX.resolveCommand(name, instrument?) accepts exact, case-sensitive M8 labels or
canonical IDs. It does not trim whitespace, fold case, or accept numeric strings
or help-text aliases. Shared names, including EQI and unset/---, work without
context. Instrument and modulator names require context and search only the
applicable catalogs.

FX.setCommand uses the same lookup and changes only the command byte. Missing
context, unknown names, ambiguous matches, and invalid inputs throw M8ValidationError
without changing either byte. The current catalogs contain no collisions; a
canonical ID can disambiguate a label collision. These methods validate name
selection, not argument semantics or playback. See
[FX Commands](contracts.md#fx-commands) and
[Validation Paths and Causes](contracts.md#validation-paths-and-causes).

FX.resolveCommand(byte, instrument?) preserves non-sentinel numeric codes; FF, null,
and the canonical unset name/label resolve to null. Clearing preserves FX.value.
Unknown commands and commands lacking required context return known: false with
undefined id/label. FXCommandValue describes this known-or-unknown result;
FXCommand describes a known selection, while FXCommandResolution adds container
context outcomes. setCommand accepts names or null; direct command assignment accepts numeric bytes or null.
For a named constructor input, use FX.resolveCommand(name, instrument)?.value ?? null.

For a Phrase renderer, keep command and argument cells separate:

```ts
const phrase = song.phrases[0];
const fxCells = (['fx1', 'fx2', 'fx3'] as const).map(slot => ({
  command: phrase.fxCommandDisplay(rowIndex, slot),
  argument: display.hex(phrase.rows[rowIndex][slot].value),
}));
```

Use the container for its conservative inferred/default context, or call
fx.commandDisplay(instrument) when the effective instrument is already known.
Named selection belongs to FX; it does not retain that instrument or rewrite
saved instrument settings.

## Copy, Clone, and Replace a Table

```js
const copy = instrument.table.clone();
copy.rows[0].fx1.value = 0x20;
console.log(fx.value); // 16 (0x10), unchanged
console.log(copy.instrument === instrument); // true
const clonedInstrument = instrument.clone();
console.log(clonedInstrument.table.instrument === clonedInstrument); // true
```

All copies own independent rows and FX, including preserved stored outliers.
Their default editing context depends on the operation:

| Operation | Default instrument context |
| --- | --- |
| table.clone() | Retains the original Table's context; does not install the clone |
| new Table(table) | None, even when the source Table has an instrument |
| new Table(table, instrument) | Uses the explicitly supplied instrument |
| instrument.table = table | Binds the installed copy to the destination instrument |
| instrument.clone() | Binds the copied Table to the cloned instrument |

TableRow and FX clones carry no instrument context. Table replacement copies all
sixteen rows and their FX without rewriting bytes for the destination's labels.
Subsequent modulator changes affect resolution, not stored commands.

Instrument.table assignment requires a genuine Table instance; plain options and
invalid instances are rejected atomically. None remains null and read-only.
Same-instance assignment also copies, and old table/row references detach.
For a Song-owned instrument, this assignment also replaces its Song bank slot;
MIDI mappings and other controls remain unchanged. See
[Copying and Replacement](contracts.md#copying-and-replacement).

Original source bytes remain provenance, not serialized edits; see
[Metadata and Schema Versions](contracts.md#metadata-and-schema-versions).


## Construct Default Tables

`new Table()` creates sixteen independent default rows. `new TableRow()` starts
with transpose zero, unset volume, and three empty FX objects. `new FX()` starts
with an unset command and argument zero. These values come from the canonical
M8 defaults shared by both supported layouts.

Options may override individual controls, for example
`new TableRow({volume: 0, fx1: {value: 32}})`. Omitted or undefined fields use the
default; explicit null clears nullable controls and is rejected elsewhere. Setters
retain their existing validation and do not treat undefined as a reset.

If supplied, `TableOptions.rows` must contain exactly sixteen present options or
TableRow instances; an empty row options object uses defaults. Sparse collections
and undefined entries are rejected. Existing objects are independently copied,
preserving stored outliers and the destination Table's FX context. Phrase and PhraseRow provide the same default-construction conventions.
