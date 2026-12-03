# Table Guide Before Consolidation

Historical review record from reader commit d52251b. Use the
[current Table guide](../table-guide.md) for usage.

Each active instrument owns a Table with exactly 16 TableRow objects. Each row
owns exactly three FX objects. NONE.table is null. Collections cannot be resized.
Row controls and FX are editable; Table.setRow, row.fx1/fx2/fx3 assignment and
Instrument.table assignment install independently copied replacements with
destination context.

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

Transpose, command and argument assignments accept integer bytes (0–255).
Volume authoring accepts 0–127 or null; use null instead of assigning the FF sentinel.
Invalid assignments throw M8ValidationError before changing state. TableRow constructors
accept explicit TableRowOptions: transpose, volume and exactly three FX inputs
(or existing FX objects). TableOptions requires sixteen rows. All fields remain
required; new defaults are outside this slice. Unknown option names are rejected.
Passing an existing TableRow copies it independently and preserves stored volume
outliers, as do reading and cloning. Fresh options enforce the authoring limits.
Table clones retain their editing instrument context without installing themselves
on that instrument.

## Command Context

FX stores numeric command and value bytes, without an instrument reference or cached
label. Use Table.resolveFX(row, slot, instrument?) or Phrase.resolveFX(row, slot,
instrument?) to interpret a command. Indices are zero-based. Omit the optional
instrument to use the container's available editing context; null is invalid.
An explicit active Instrument overrides that context for this call only.

The immutable result is one of:

- status: resolved, with command containing value, id, label and known: true.
- status: requires_instrument, with the original command byte in value.
- status: unrecognized, with the original command byte in value.

Shared commands resolve without an instrument, even if their execution affects the
current instrument (for example EQI). Instrument-specific and modulator commands
require an instrument. Missing context does not establish that stored bytes are
invalid. Unknown commands are preserved without invented labels. The FF unset
byte resolves to the shared unset entry (label ---), without an instrument.

An Instrument's dedicated Table exposes its instrument as default editing context.
Song bank tables have no default. A Table can be used with a different effective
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

## Stored Validity and Display

Every integer command and argument byte in 00–FF is valid storage. Constructors,
numeric setters and clones do not reject an FX because its instrument context is
missing or its command is unrecognized. This storage guarantee does not assert
UI selectability or meaningful execution. Changing context never clears FX.

Use Table.fxCommandDisplay(row, slot, instrument?) or Phrase.fxCommandDisplay(row, slot,
instrument?) for the command label only. These delegate to FX.commandDisplay
using the available container context. Format the argument separately:

```js
console.log(instrument.table.fxCommandDisplay(0, 'fx1')); // PLY
const {Table} = require('./dist/src');
const detachedTable = new Table(instrument.table);
console.log(detachedTable.fxCommandDisplay(0, 'fx1')); // ---: no default instrument
console.log(detachedTable.resolveFX(0, 'fx1').status); // requires_instrument
console.log(detachedTable.rows[0].fx1.command); // 131 (83 hex), unchanged
```

Unresolved and unrecognized command names display as ---. The argument remains
a separate numeric field, formatted with `display.hex(fx.value)`.
An actual FF unset command also has the --- label. Display text alone cannot tell
these states apart: inspect resolveFX and the numeric command instead. Formatting
never substitutes FF for an unavailable command name. Dashes for arbitrary unknown
codes are an API fallback; exhaustive hardware parity is not claimed.

The 6.6.3C FX_CTX_A/B/C fixtures retain command/argument pairs 83 01 and 93 10
when the instrument reference is cleared and instrument 00 is reset to None.
C's capture shows ---01 and ---10. B's device labels were inconsistent; the API
intentionally resolves deterministically from available context without emulating
transient editor state. No playback behavior or file writing is established.
A resolves PLY/AT1; B and C require instrument context. Explicitly supplying a
Sampler with AHD ENV resolves the labels for that call without retaining context.

## FX-Level Display and Named Selection

FX.commandDisplay(instrument?) returns only a label (PLY, AT1 or ---). It never
retains context. Passing an actual Instrument supplies its type and its current
four modulator types; a type string is insufficient. Omit context for shared
commands. Null and None are not active-instrument overrides.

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

FX.resolveCommand(name, instrument?) is a static lookup returning an immutable
FXCommand named value. Names are exact, case-sensitive M8 labels or canonical
IDs: no whitespace trimming, case folding, numeric strings or help-text aliases.
Shared names work without context, including EQI and unset/---. Instrument and
modulator names require context. Lookup searches only the applicable catalogs;
it never borrows meanings from another instrument or modulator type.

FX.setCommand uses the same lookup and atomically changes only the command byte.
Missing context, unknown names, ambiguous matches or invalid inputs throw
M8ValidationError with path and expected guidance; both bytes remain unchanged.
The current catalogs contain no collisions, but ambiguous matches are rejected
rather than selecting the first. A canonical ID can disambiguate a label collision.
Replacing a modulator changes subsequent name resolution, not stored FX bytes.
These methods validate name selection, not argument semantics or playback.

For a Phrase renderer, keep command and argument cells separate:

```ts
const phrase = song.phrases[0];
const fxCells = (['fx1', 'fx2', 'fx3'] as const).map(slot => ({
  command: phrase.fxCommandDisplay(rowIndex, slot),
  argument: display.hex(phrase.rows[rowIndex][slot].value),
}));
```

Use the container when you want its conservative inferred/default context, or
call fx.commandDisplay(instrument) directly when the effective instrument is
already known. resolveFX remains available for distinguishing unresolved,
unrecognized and unset commands. There is no container named setter in this slice.
Losing context never invalidates the stored bytes.

## Independent Copies

```js
const copy = instrument.table.clone();
copy.rows[0].fx1.value = 0x20;
console.log(fx.value); // 16 (0x10), unchanged
console.log(copy.instrument === instrument); // true
const clonedInstrument = instrument.clone();
console.log(clonedInstrument.table.instrument === clonedInstrument); // true
```

Table, TableRow and FX each support clone(). Copies own independent editable
objects. A Table copy retains its default editing instrument; rows and FX carry
no instrument context. Cloning an Instrument binds its copied table to the copied
instrument.
Original source bytes remain unchanged. This is editing support, not file writing.

Numeric FX lookup also accepts FX.resolveCommand(byte, instrument?). It validates
the byte, preserves it without clamping, and returns an immutable named value.
Unknown commands and commands lacking required instrument context return
known: false with undefined id/label. String lookup still requires a recognized,
unambiguous name and throws when context is missing. setCommand remains a
name-only convenience; direct command assignment remains numeric.

`FXCommandValue` is the public known-or-unknown command choice returned by numeric
resolution. `FXCommand` describes a known selection; `FXCommandResolution` adds
container-context outcomes. These types replace the internal adapter's
`TableCommand` as the public contract, without changing command or argument bytes.


Table N (`transpose`) is a required integer byte, 0–255; it has no unset state.
Volume accepts 0–127 or null through options and setters. These limits were
user-confirmed on 6.6.3C. Reading and copying tables retain volume bytes outside
that authoring range. Editing transpose or FX does not normalize stored volume;
explicit volume assignment must satisfy the authoring bounds.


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

FXOptions.command is a numeric byte. For a named command, use
FX.resolveCommand(name, instrument).value or call fx.setCommand(name, instrument).
The constructor does not accept command-choice objects. Internal parsed adapters
are converted to numeric bytes during hydration.

## Instrument Table Replacement

Active instruments accept `instrument.table = table` with a `Table` instance.
Assignment independently copies all sixteen rows and every FX byte, preserving
stored outliers, and binds the default FX context to the destination instrument.
The source owner is not retained. Instrument and modulator command labels resolve
against the destination, including subsequent modulator replacements; bytes are
not rewritten or rejected merely because a command lacks a recognized label.

Invalid values, plain options and forged instances fail atomically at the concrete
instrument's table property. NONE remains null and read-only. Same-instance
assignment copies too; old table/row references remain detached. Cloned instruments
bind their copied tables to themselves. Song table banks remain separate and are
not synchronized by this assignment; MIDI mappings and other controls/provenance
remain unchanged. Existing fixtures and synthetic outlier checks verify the API
contract; no playback simulation or file writing is introduced.


### Explicit Constructor Inputs

Table accepts TableOptions or an existing Table; TableRow accepts TableRowOptions
or an existing TableRow. TableOptions.rows can mix row options and row instances.
Copies are independent, preserve stored values, and retain the established FX
context rules. Extra option fields are rejected at runtime; the public signatures
no longer infer generic extensions of these options.
