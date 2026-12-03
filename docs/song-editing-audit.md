# Song editing coverage audit

## Current status — 2026-12-01

The reviewed in-memory editing API and its follow-ups are complete: constructor
and hydration separation, validated replacement with independent copying, stable
fixed collections, enable/disable symmetry, display/storage separation, and the
error-contract consistency fixes. This includes public error-constructor
validation; no error-review implementation item remains open in this audit.

The agreed documentation review pass is complete: navigation,
constructor presentation, enum catalogs and tuples, inherited members, Behavioral
Contracts, all usage guides, and Coverage and Limitations have been reconciled.
Historical README/guide text remains archived. Coverage/status reconciliation
is complete; no navigation or constructor review remains queued here.
This completion describes the reviewed scope, not an exhaustive documentation or
firmware-compatibility claim.

Writers for Scale, Theme, all eight Instrument types and loaded/edited/fresh Songs
are implemented. One constructed Song has 6.6.3C load/play/save/reload evidence.
Constructor-owned defaults are implemented; see
[Constructor Defaults Review](constructor-defaults-review.md). The shared format
and default-data foundation is implemented and packaged privately. Scale consumes
canonical defaults; Theme accepts defaulted roles and partial RGB inputs. Remaining
component, Instrument and complete Song defaults are integrated.
Context-dependent required inputs remain explicit. The nullable enum/FX prerequisite is
implemented; see [Nullable Enum Choices](contracts.md#nullable-enum-choices). Cross-version conversion remains deferred. JSON/YAML serialization and
deserialization are implemented for all four file types, with lossless preservation,
M8-style YAML numeric formatting and validated enum value/label forms. See
[JSON and YAML Files](file-format-guide.md); earlier serialization follow-ups below
are historical and superseded by the completed implementation.
Unknown fields and unresolved firmware research remain open independently of API
review completion. Source bytes are provenance, not serialized edits.

The original audit dates, probes, findings and chronological completion records
below are retained as history. Earlier “next” or “remaining” statements describe
that point in development; the status and completion summary here supersede them.
Completion means the reviewed scope, not exhaustive proof of all runtime inputs
or firmware behavior.

Reviewed 2026-11-16 against reader commit `14c8296` and canonical commit
`44d7fe5`. This is a source/API and regression-coverage review, not new firmware
evidence. The supported evidence remains 6.5.x/6.6.x. Implementation resides in
`src/models.ts`, with public exports in `src/index.ts`; test names below identify
existing regression checks. No API changes are authorized by this audit.

The original findings below are resolved as recorded in the completion summary.

## Finding

The reviewed Song model has editing paths for its exposed musical controls and
fixed-bank resources. There is no remaining obvious scalar-setter slice analogous
to the earlier Mixer, Effects or EQ work. Read-only derived values, fixed owned
references and metadata are not automatically missing editing APIs. At the original audit, remaining
work included construction, naming/ownership and validation consistency; those
reviews are now complete. The agreed documentation pass is complete; Loaded, edited and fresh Song writing is implemented. This does not claim that every stored Song byte
has a public interpretation or that every possible mutation interaction is tested.

## Current coverage

| Area | Available edits | Existing regression evidence |
| --- | --- | --- |
| Song settings | name, tempo, transpose, groove, scaleIndex, key, liveQuantize; selected Scale and note display derive from selection | `song-editing.test.cjs`, `scale-note-display.test.cjs` |
| Song rows | tracks 1–8: chain references, bookmark actions; row bookmarkColor; whole-row replacement with layout compatibility | `song-row-bookmarks.test.cjs`, `song-row-replacement.test.cjs` |
| Chains | Phrase reference and transpose; Chain row replacement; Song Chain replacement | `chain-editing.test.cjs`, `chain-row-replacement.test.cjs`, `song-chain-replacement.test.cjs` |
| Phrases | note/instrument/volume, command/argument bytes, named FX selection; row/FX and Song Phrase replacement | `phrase-editing.test.cjs`, `phrase-row-replacement.test.cjs`, `row-fx-replacement.test.cjs`, `song-phrase-replacement.test.cjs` |
| Tables | transpose/volume/FX; row/FX and Song Table replacement; instrument context remains container-specific | `table-editing.test.cjs`, `table-row-replacement.test.cjs`, `row-fx-replacement.test.cjs`, `song-table-replacement.test.cjs` |
| Grooves | step values, successive supported PPQ transitions, whole-bank slot replacement; swing is computed | `groove-editing.test.cjs`, `song-groove-replacement.test.cjs` |
| Scales | name/tune, interval offset/enablement, whole-slot replacement; selected Scale is derived | `scale-editing.test.cjs`, `scale-tuning-limits.test.cjs`, `song-scale-replacement.test.cjs` |
| Instruments | shared and type-specific controls, owner-bound modulators, chords, tables; Song replacement copies and clears associated instrument mappings | instrument editing tests, `song-instrument-replacement.test.cjs` |
| Mixer | mix, tracks 1–8 volume, sends, analog/USB inputs, limiter, DJ filter, OTT, soft-clip actions | `mixer-editing.test.cjs`, `mixer-input-editing.test.cjs`, `mixer-limiter-editing.test.cjs`, `mixer-dj-filter-editing.test.cjs`, `mixer-ott-editing.test.cjs`, `mixer-soft-clip-editing.test.cjs` |
| Effects | schema-aware ModFX type and controls; Delay and Reverb controls | `modfx-editing.test.cjs`, `delay-editing.test.cjs`, `reverb-editing.test.cjs` |
| EQ | type/mode/frequency/gain/Q in all 128 instrument EQs and four globals; Song instrument-EQ slot replacement | `eq-editing.test.cjs`, `song-eq-replacement.test.cjs` |
| MIDI settings | sync, recording, input mode/program change/tracks, control-map and Song-row cue channels | `midi-sync-editing.test.cjs`, `midi-recording-editing.test.cjs`, `midi-input-editing.test.cjs`, `midi-channel-editing.test.cjs` |
| MIDI mappings | channel/control/range edits; Song-owned destination assignment with duplicate validation; setMIDIMapping/clearMIDIMapping | `midi-mapping-editing.test.cjs`, `midi-mapping-construction.test.cjs` |

All eight resource banks have reviewed Song replacement methods: Instruments,
Scales, Grooves, EQs, Chains, Phrases, Tables and Song rows. MIDI mappings have
set/clear operations. Chain/Phrase/Table rows and Phrase/Table FX now also have
replacement APIs. These are stable fixed collections: retained references reflect replacement. Editing an installed child is different from replacing it.

## Follow-up completion summary

| Order | Classification | Follow-up and completion criteria |
| --- | --- | --- |
| Completed | Constructor gap resolved | Align `SongOptions.eqs` with `EQOptions`/`EQ` and separate public authoring from storage hydration. Add strict numeric option validation and preserve existing EQ-instance outliers/copies. Implemented: SongOptions.eqs accepts EQOptions/EQ; indexed validation and lossless instance copying are regression-tested. |
| Completed | Named FX properties | Implemented replacement of row FX indexing with direct `fx1`, `fx2`, `fx3` properties on PhraseRow/TableRow. Named constructor fields and copied property setters replace the old array/setFX API; container selectors use FXSlot; preserve all three stored slots and byte order. |
| Completed | Chain/Phrase model review | Retain shared definition banks, numeric-or-null chain/phrase references and explicit access. Installed edits affect referencing locations; replacement copies independently without importing/remapping resources. Phrase FX use destination Song instrument context. No navigation helpers or renames. |
| Completed | Row/step addressing | Retain existing numeric indices, fixed collections, method arguments and names. No A–F aliases, new collection types or string selectors. Chain.rows/ChainRow correctly describe Phrase-reference rows. |
| Completed | Cross-cutting symmetry | Stable collections, enable/disable actions, named FX slots, MIDI destination assignment and reviewed owned-component replacements are implemented. Track numbering and resource/step indices retain their reviewed contracts. |
| Completed | API/storage and display cleanup | Generic Mixer/input and Effects snapshots were removed. Effects nesting was flattened; Scale uses tune and hides storage units. Shared formatting and domain-specific labels remain. |
| Completed | Construction and validation consistency | Explicit authoring inputs, lossless hydration/copying, strict constructor and copy validation, metadata and display-width validation are implemented. |
| Completed | Error-contract review | Reader categories, structured paths, nested causes, caller exception identity and public error-constructor validation are implemented. See the completed error reviews and regression records. |
| Completed | Documentation consolidation | Navigation, constructor presentation, catalogs/tuples, inherited members, shared contracts, usage guides, and coverage/status reconciliation are reviewed. Coverage/status reconciliation is complete; TypeDoc size/link gates remain. |

### Historical constructor finding (now resolved)

At audit time, `SongOptions.eqs` declared `(EQ | EQState)[]`; EQState is an internal
storage representation. The fresh Song constructor did not normalize plain
EQOptions through `new EQ` before storage validation. A read-only runtime probe
using the existing 6.6.x DEFAULT fixture as a complete Song input template gave:

- Plain EQOptions with numeric band type/mode: rejected at
  `Song.eqs[0].lowBand.type: expected an object`.
- The same values wrapped in an EQ instance: accepted.

At audit time the workaround was to supply EQ instances. The completed fix accepts
EQOptions as well, without turning stored-outlier preservation into permission to
author invalid new values.

### Deliberate boundaries, not automatic setter requests

- Selected Scale, swing, labels, visibility and source metadata are derived or
  provenance. Original bytes do not represent edits and are not a writer.
- MIDI settings references support validated replacement; their controls
  are editable. Individual EQ-band references now support copied assignment. Global EQ assignment is now supported on
  Mixer, ModFX, Delay and Reverb, with validated independent copying. The reviewed
  whole-component replacement follow-ups are also complete.
- MIDIMapping.destination now supports atomic Song-aware assignment with duplicate
  checks. Song.setMIDIMapping remains explicit slot replacement.
- Instrument type changes use Song.setInstrument, including mapping cleanup.
  Instrument and Song-bank Tables remain separate; only the approved replacement
  behavior copies an instrument Table into its corresponding Song bank slot.
- Unknown stored values remain readable/copyable. Unsupported layout features,
  unknown PPQ conversions and invalid authoring choices remain rejected.
- CTRL SURFACE, device output volume, transient live MIDI V values and playback
  state must not be invented as portable Song controls. Unmapped fields and
  opaque regions remain low-level/schema research concerns.

## Later work and evidence needs

Serialization, save/reload validation on M8, cross-version conversion and complete
fixture-backed defaults for new Songs remain separate work. The constructor
requires complete resource banks; this audit does not approve `new Song()`
defaults. A future writer needs explicit policy for preserved unknown bytes,
new-resource defaults, cached/duplicated records and schema compatibility.

No new fixtures are needed for the constructor, FX naming or symmetry reviews.
Use existing PHRASES/TABLES/CHAINS, EQ, FX_CTX, MIDI_REPL and PPQ fixtures and the
recorded UI observations. Ask for targeted evidence only when a proposed behavior
exceeds those observations (for example new default bytes or import semantics).
The authoring-limits research log remains authoritative about which numeric
bounds are observed versus inferred; storage-width tests alone do not prove UI
limits. Broader device parity and the final error/display reviews are still open.

The row/step addressing review is complete with no API changes; see the
[recorded decision](api-cleanup-backlog.md#completed-review-hexadecimal-row-and-step-addressing).
Cross-cutting API symmetry is next.

Collection symmetry implementation: owned replaceable collections retain identity
and expose current contents after successful edits. Explicit shallow snapshots
remain available with slice/spread/map. Fixed counts, validation, independent
copying and destination context are unchanged. The stable-collection review is
complete; other symmetry decisions remain open.

## MIDI mapping destination assignment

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

## EQ band assignment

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

## Individual Effects replacement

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

The Song.effects reference remains fixed. This is an API contract using existing
fixtures, not a new firmware observation or schema claim.

## Song Mixer replacement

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

## Song Effects replacement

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

## Song MIDI settings naming and replacement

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

## Development API compatibility audit

This unpublished API has no backwards-compatibility obligation to earlier
iterations. Do not add retired-name aliases, forwarding properties, migration
warnings, special obsolete-field errors, or alternate constructor forms solely
to accommodate previous development versions. Update the current API and its
call sites directly. Generic validation of current inputs remains appropriate.

Reviewed the public export allowlist, class constructors/getters/setters,
argument fallbacks, reader/hydration paths, generation and package checks, type
and runtime tests, and API-facing documentation. Findings and cleanup:

- Removed the Song constructor's special-case midi rejection. Public construction
  uses midiSettings with no old-field branch or alias.
- Removed FXOptions.command's named-object alternative and the FX generic that
  existed for that alternate shape. Commands are numeric bytes. Named selection
  uses FX.resolveCommand(...).value or FX.setCommand with its existing validation.
  Phrase/Table authoring validates numeric FX inputs; parsed named-command
  projections are converted at the internal hydration boundary.
- Removed the retired-export inventory and redundant retired-name import tests.
  Exact current runtime/type export inventories still guard the package boundary.
- Replaced misleading legacy/public-adapter comments with internal-adapter
  documentation. These adapters are used by readers, storage validation and
  fixture comparisons; they are not supported compatibility entry points.
- Metadata options, copy constructors, private stored-value hydration, schema
  version checks, enum IDs/labels and unknown-value display fallbacks serve the
  current API/file formats. They are not old API compatibility mechanisms.

No remaining public renamed-property aliases, migration-specific runtime
branches or development-only alternate constructor forms were found in this
review. Current-shape rejection tests and internal-export isolation checks remain
validation tests, not compatibility support. Existing historical research notes
remain evidence, not promises to support superseded APIs. No file-format support
or byte-preservation paths were removed.

## MIDI sync component replacement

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

## MIDI recording component replacement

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

## MIDI input component replacement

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

## Main Mixer sends replacement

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

## Analog, dual-mono and USB send replacement

`AnalogInputParameters.sends`, `AnalogInputParameters.dualMonoSends` and
`USBInputParameters.sends` accept `MixerSendsParameters` instances and install
independent copies of all three levels. Same-instance assignment also copies;
retained old references stay detached. Invalid types, plain options and forged
instances fail atomically with a property-specific `M8ValidationError`.

Dual-mono sends can be replaced while hidden without enabling dual mono or
changing its volume. Hidden levels survive copying and appear when dual mono is
subsequently enabled. Analog/USB volumes (including stored analog outliers),
other sends, Mixer controls and Song source bytes remain unchanged. Display
snapshots derive from current values and visibility. Every send byte remains
valid in the 0–255 range.

Input, Mixer and Song copies remain independent. Existing 6.5.x/6.6.x fixtures
and synthetic analog-outlier checks verify this API contract without new device
or storage claims. This completes main and input send replacement symmetry;
whole input-object replacement remains separate.

## Analog and USB input replacement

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

## Mixer Limiter replacement

`Mixer.limiter` accepts a `MixerLimiterParameters` instance and installs an
independent copy of amount, attack and release. Same-instance assignment also
copies; retained old references stay detached. Plain options, wrong types and
forged instances throw `M8ValidationError` at `Mixer.limiter` before changing
state. All three values retain their validated 0–255 range, covering every stored
byte. Display values derive from the installed Limiter.

Other Mixer controls, hidden sends and Song source bytes remain unchanged.
Mixer/Song clones own independent copies. Existing fixtures for both supported
layouts verify this API ownership contract without new firmware/storage claims.

## Mixer DJ filter replacement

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

## Mixer OTT replacement

`Mixer.ott` accepts a `MixerOTTParameters` instance and installs an independent
copy of amount, time and color. Same-instance assignment copies too; retained old
references remain detached. Plain options, wrong types and forged instances
throw `M8ValidationError` at `Mixer.ott` before changing state. All three controls
retain their validated 0–255 range, covering every stored byte.

Display values derive from the replacement. Other Mixer controls, hidden sends
and Song source bytes remain unchanged; Mixer/Song clones are independent.
Existing fixtures for both layouts verify this API ownership contract without
new firmware/storage claims.

## Instrument table replacement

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

## Instrument amplifier replacement

Supported audio instruments accept `instrument.amplifier = parameters` with an
`AmplifierParameters` instance. Assignment independently copies amount, limiter
code and pan, preserving unknown stored limiter codes. Same-instance assignment
also copies; old references remain detached. Invalid values, plain options and
forged instances fail atomically at the concrete instrument's amplifier property.
NONE and MIDI Out retain read-only null amplifiers in JavaScript and TypeScript.

Fresh construction and direct limiter-code edits still require known choices;
copying read settings preserves unknown codes. Other controls, tables, MIDI
mappings and source metadata remain unchanged. Instrument/Song copies own
independent amplifiers. Fixtures for all six audio instruments and both layouts,
plus synthetic unknown-code checks, verify this API contract without new device
or storage claims.

## Instrument filter replacement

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

## Instrument mixer replacement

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

## Sampler parameter replacement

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

## Wavsynth parameter replacement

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

## Macrosynth parameter replacement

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

## FMSynth parameter replacement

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

## Hypersynth parameter replacement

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

## Remaining named owned-component replacements

External and MIDI Out parameters, all six modulator parameter objects, named
Custom CCs and all thirteen Theme colors support validated instance replacement
with independent copying and atomic rejection. Same-context stored outliers are
preserved; cross-context Custom CC copies validate against the destination policy.
Modulators retain their actual instrument owner, type, destination and amount.
Old references detach; cloning remains independent and provenance stays original.

See [the consolidated review](owned-component-replacement-review.md) for the API
matrix, examples, evidence boundaries and remaining separate review topics.

## Mixer/input display cleanup completed

Mixer, AnalogInputParameters and USBInputParameters no longer expose generic
`display` snapshots. MixerDisplay and AnalogInputDisplay are removed from public
exports without aliases. Use shared display.hex for numeric values. Analog input
now exposes read-only dualMonoSendsVisible: null volume hides the send column;
zero shows it. The dualMonoSends object and all stored values remain accessible
and editable while hidden. Render null volume as `--` at the rendering layer.

Internal fixture adapters derive their comparison records directly from numeric
state. Reads, clones and replacements preserve stored outliers and hidden sends;
source bytes remain original provenance. Effects formatting is unchanged and its
separate decision is deferred. Existing fixtures suffice; no new schema claims.

## Effects display cleanup completed

ModFX, Delay and Reverb no longer expose generic display snapshots. Consumers
format numeric controls with display.hex, compose paired UI text themselves,
and read ModFX type.value/type.label from the existing EnumValue. Unknown type
codes retain numeric fallback. No replacement pair helpers or aliases are added.
Internal validation/fixture adapters reconstruct their comparison records directly
from the numeric controls and enum values. Schema context, authoring validation,
unknown-value preservation, source provenance and independent copying are unchanged.
No public generic display snapshot remains; domain-specific display helpers stay.

## Scale interval storage-unit cleanup completed

ScaleInterval.offsetHundredths is removed from the public API without an alias.
Use offset in semitones and offsetDisplay for signed decimal UI text. Conversion
to integer hundredths is internal to validation, fixture projection and formatting.
The schema remains unchanged. Reads, enable/disable actions and independent copies
preserve stored outliers; fresh authoring/setters retain -24 through +24 limits
and 0.01 precision. Existing fixture and signed-boundary regressions cover standalone
and Song-embedded Scales. The subsequent TUNE cleanup keeps the stored offset internal; use Scale.tune and Scale.tuneDisplay.


## Scale TUNE API cleanup completed

Scale.tune and ScaleOptions.tune use the M8 TUNE name and represent absolute Hz.
Scale.tuneDisplay formats two decimal places. Public tuningHz, tuningHzDisplay
and tuningOffsetHz are removed without aliases. Authoring remains 420–460 Hz
in 0.01 increments. Reading, copying, cloning and unrelated edits retain the
original stored offset privately, including outliers and precision too small to
survive conversion through absolute Hz. Explicit tune assignment replaces that
offset. Existing fixtures and synthetic precision checks provide coverage; no
new device evidence, schema change or writer is introduced.


## Constructor input consistency review completed

Reviewed the public domain constructors and their shared authoring boundaries.
Fresh options use explicit editable-field allowlists. Song and all six modulator
constructors now reject undeclared fields before storage normalization: raw,
schemaVersion, metadata, type and misspelled names are not silently ignored.
Modulator parameter options are checked recursively against the generated shape;
Song liveQuantize has the same field/variant rules as its setter. Song instrument
option conversion retains all own keys for validation instead of dropping hidden
fields while removing the required instrument discriminator.

The shared authoring check includes non-enumerable and symbol own properties.
Declared optional fields still default only where documented; numeric limits,
enum choices, owner/schema context and FX byte semantics are unchanged.
Table and TableRow now have explicit options/copy signatures rather than generic
input types; TableOptions.rows explicitly accepts TableRowOptions or TableRow.
This closes a compile-time/runtime mismatch without introducing a new row model.
TypeScript structural typing can still accept variables with additional properties;
JavaScript runtime validation remains authoritative.

Lossless reading, existing-instance copying and cloning retain their internal
hydration paths. Storage-only extras remain permissible there; removing those
exceptions globally would break fixture adapters and stored-outlier preservation.
Source provenance is supplied through the existing separate metadata argument
where supported, never through SongOptions. This review does not redesign
metadata, errors, FX resolution, numeric authoring limits or file writing.

Regression checks cover both Song layouts, all six modulators, nested and hidden
extra fields, explicit Table declarations, independent copies and source bytes.
The existing full fixture/outlier suite remains the preservation gate. No new
firmware observations, fixtures or schema-layout changes are needed. Remaining
work: the dedicated error-contract review (including forged-instance errors and
metadata diagnostics), followed by documentation consolidation.


## Reader byte-input validation implemented

parseM8, readM8, readSong, readInstrument, readScale and readTheme require an
actual Uint8Array, including Node Buffer and byte views from another realm.
Plain arrays, strings, numbers, ArrayBuffer, DataView, other typed-array kinds,
proxies and forged byte-array prototypes are rejected without coercion.
The error is M8ValidationError with code INVALID_VALUE and the public entry
point's input path (for example readSong.input or parseM8.input).

Once the argument is a byte array, malformed/truncated content retains
M8ReadError INVALID_FILE and its underlying cause; an unreadable detached
buffer also produces INVALID_FILE. Other routing codes, wrong-kind errors and
domain adaptation behavior remain unchanged. Readers copy only the supplied
view, preserve Buffer slice boundaries, and retain independent original bytes.
Unknown stored-value support and lossless copies are unchanged. No public
helper, coercion overload, new error code or schema change is added.

Regression checks exercise all six entry points, both fixture firmware ranges,
wrong argument types, malformed bytes, detached buffers, Buffer/subarray/realm
inputs and independent source retention. Existing routing tests remain the
regression gate for unsupported formats and trailing bytes. Remaining error
review: copy authenticity, nested paths/causes and adapter failure classification.


## Copy-input authenticity implemented

Public domain constructors and clone methods now check genuine completed domain
construction before accessing private state. A private registry records the
constructing domain prototype; prototype lookalikes, copied descriptors,
prototype descendants and proxy-wrapped instances do not acquire copy privileges.
Nested authoring inputs and internal projections enforce the same boundary before
calling instance methods. No public branding API or compatibility alias is added.

Genuine instances, supported subclasses, internal hydration and lossless cloning
retain their existing behavior. Copies stay independent and preserve unknown
codes, stored outliers, exact tuning offsets, source bytes and owner context.
Forged copy inputs fail with M8ValidationError instead of leaking private-field
TypeErrors. Invalid clone receivers also use M8ValidationError. Existing owner
replacement validation remains atomic. Caller getter exceptions are not blanket-
caught; fixed-collection mutation still follows normal JavaScript semantics.

Regressions cover every exported concrete domain class's forged constructor and
clone inputs, nested Song/Scale/Theme inputs, proxy/descriptors/newTarget forgeries,
valid Scale subclasses, getter exception identity and both firmware fixtures.
The existing full fixture/copy tests remain the losslessness gate. No new device
fixtures or schema-layout changes are needed. Next: nested path/cause consistency;
adapter failure classification and metadata diagnostics remain separate reviews.

## Generated navigation review

The consumer site now separates Guides from API reference navigation. Domains
retain their classes/functions and group interfaces and type aliases under
Supporting types. All public exports remain searchable and linked. Maintenance
audits stay in the repository rather than primary site navigation. The landing
page has one title and focuses on usage, without development-status banners.

The presentation-only TypeDoc theme leaves declarations and constructor/member
rendering unchanged. Constructor verbosity, expanded tuple/catalog types and
inherited descriptions remain the next review. Navigation checks cover export
completeness, supporting-type placement, guide order, local destinations and the
single landing-page heading. No schema or firmware behavior changes.

Navigation review refinement: the index is a link-oriented landing page without
an embedded example. Guide titles are alphabetized consistently on the index and
sidebar. File Operations replaces Readers, and Utilities labels low-level parsing;
parseM8 shares the index's Utilities links. Consumer headings use the documented
house title-case rule, preserving exact API identifiers and acronyms. This changes
presentation only; constructor verbosity remains a separate review.

## Constructor Documentation Review

Equivalent authoring/copy overloads are presented once in the generated reference
for 42 classes, including Song and Sampler. Their actual TypeScript overloads are
retained: combining them into source-level unions weakened excess-property
checks for instrument authoring inputs. Constructor bodies, runtime validation,
lossless copying, and cloning behavior are unchanged. The TypeDoc presentation
combines only matching trailing parameter contracts; ModFX, Effects,
HypersynthParameters, and CustomCC retain their distinct context overloads.

MetadataOptions is a named interface with the same optional FileMetadata fields
(excluding kind), so Song and Theme link to the input contract rather than expand
Partial/Omit expressions. Constructor summaries retain copy/provenance and owner
context distinctions. Expanded enum catalogs and tuple formatting remain a
separate documentation review.

## Enum Catalog and Tuple Documentation Review

The TypeDoc presentation now links schema-derived enum catalog tables instead of
repeating their literal entries in property, argument and return signatures.
Tables contain hexadecimal and decimal codes, canonical IDs and exact M8 labels;
identical catalogs are deduplicated. Contextual destinations retain unions of
separate catalogs, including overlapping numeric codes with different labels.
Unknown-value and null/undefined alternatives remain explicit. Catalog pages are
documentation references, not additional package exports.

Homogeneous readonly tuples render as FixedTuple<Element, Length>. Mixed, named,
optional and rest tuples retain their detailed form. Runtime code, TypeScript
declarations, schema-defined sizes and validation are unchanged. Generated-doc
checks verify table contents against generated catalogs, links, catalog navigation,
representative tuple lengths, and contextual/nullable enum contracts. Catalog and
tuple expansion is complete; broader prose and inherited-member presentation can
be reviewed separately.

## Inherited-Member Documentation Review

Inherited public methods and their overload signatures remain visible on concrete
classes. Their summaries appear once, with a link to the defining public class
for the shared contract. Identical overload descriptions on defining classes are
also shown once; distinct descriptions and concrete overrides remain intact.
None explicitly documents its unsupported modulator and transpose operations,
and read-only restrictions on None and MIDIOut remain visible. Internal
DomainObject inheritance is omitted from the consumer reference.

This changes documentation presentation only, not public declarations, runtime
validation, copying, or schema behavior. Generated-document checks cover inherited
method availability, overload counts, shared-contract links, concrete restrictions,
and removal of internal inheritance details.

## Behavioral Contracts Consolidation

The downstream consumer guide now groups current rules by construction,
copying/replacement, fixed collections, context, presentation, metadata, and
errors. Repeated per-component implementation summaries are consolidated into
shared contracts and an exceptions table. Schema compatibility, instrument MIDI
mapping cleanup, separate table ownership, unknown-value preservation, hidden
sends, and diagnostic boundaries remain explicit. Public APIs and schema
behavior are unchanged.

The complete previous guide is retained in the reader repository at
`docs/history/behavioral-contracts-before-consolidation.md`, with its original
section bodies, fixture references, and superseded implementation notes. It is
historical evidence, not the current consumer contract, and is excluded from
primary generated navigation. Audit links to current rules have been retargeted;
links from the older README archive point to the historical headings.

[Current Behavioral Contracts](contracts.md) · [Preserved review history](history/behavioral-contracts-before-consolidation.md).

## Song Usage Guide Consolidation

The downstream Song guide now groups examples by loading/settings, arrangement,
Groove timing, mixing/inputs, Effects/EQ, MIDI routing, and MIDI mapping workflows.
Construction, editing, and replacement examples sit with the relevant task.
Shared validation, ownership, metadata, and error rules link to Behavioral
Contracts; contextual exceptions remain beside the relevant examples.

All 52 JavaScript/TypeScript example blocks are retained unchanged. Executable
JavaScript examples remain checked in page order. The full earlier guide is
preserved at `docs/history/song-guide-before-consolidation.md` in the reader
repository, including fixture evidence and superseded implementation notes.
No API, schema, or firmware behavior changes are introduced.

[Current Song guide](song-guide.md) · [Preserved guide history](history/song-guide-before-consolidation.md).

## Instrument Usage Guide Consolidation

The downstream Instrument guide groups common controls, context-aware lookup,
and copying first, followed by cohesive per-instrument construction, editing,
and replacement workflows. Shared rules link to Behavioral Contracts. Filter
catalog restrictions, MIDI Out/None unsupported components, CustomCC policies,
Hypersynth schema/chord synchronization, and verified-versus-inferred evidence
remain explicit. Stale tuple-presentation and fixed External CC reference prose
is replaced with the current contract.

All 20 executable example blocks are retained unchanged; their reordered
execution remains covered by documentation tests. The full earlier guide is
preserved in the reader's `docs/history/instrument-guide-before-consolidation.md`,
including source links, fixture references, and superseded implementation notes.
No public API, runtime behavior, or schema changes are introduced.

[Current Instrument guide](instrument-guide.md) · [Preserved guide history](history/instrument-guide-before-consolidation.md).

## Scale Usage Guide Cleanup

The Scale guide consolidates interval/tuning limits into the edit workflow,
corrects enabled to read-only state edited with enable()/disable(), and separates
M8 authoring bounds from storage capacity. Constructor boolean inputs, outlier
preservation, source provenance, key-aware labels, and hidden-offset display
remain explicit. Shared validation/copy/error rules link to Behavioral Contracts.
All six executable examples remain unchanged and in their original order.

The previous guide is preserved in the reader repository at
`docs/history/scale-guide-before-consolidation.md`, including historical naming,
UI observations, and superseded enablement prose. This is a documentation-only
correction; no public API, authoring bounds, or schema behavior changes.

[Current Scale guide](scale-guide.md) · [Preserved guide history](history/scale-guide-before-consolidation.md).

## Theme Usage Guide Cleanup

The Theme guide now groups RGB editing, color copying/replacement, and HSV
conversion into focused workflows. Shared validation, copying, error, and
provenance rules link to Behavioral Contracts. Internal adapter details,
repeated writer-status notes, and unrelated component replacement prose are
removed from the consumer guide. All three executable examples are unchanged
and retain their original order.

HSV quantization, frozen snapshots, transient M8 editor state, and the limits
of the 6.6.3C fixture evidence remain explicit, including synthetic achromatic
coverage and the absence of a programmatic-output device round trip. The full
previous guide is preserved in the reader's
`docs/history/theme-guide-before-consolidation.md`. No API, runtime, or schema
behavior changes are introduced.

[Current Theme guide](theme-guide.md) · [Preserved guide history](history/theme-guide-before-consolidation.md).

## Modulator Usage Guide Cleanup

The Modulator guide groups editing, installation/replacement, named lookup, and
copying by workflow. Both executable examples remain unchanged and in order.
Owner-derived destinations, fixed slot behavior, parameter-class restrictions,
uninstalled clone context, and TRACKING endpoint evidence remain explicit.
Shared validation, copying, collection, and provenance rules link to Behavioral
Contracts. Unrelated instrument/Theme replacement prose and retired API notes
move out of the consumer guide; their original text is preserved in the reader's
`docs/history/modulator-guide-before-consolidation.md`.

This is documentation cleanup only. No public API, authoring bounds, FX behavior,
or schema changes are introduced.

[Current Modulator guide](modulator-guide.md) · [Preserved guide history](history/modulator-guide-before-consolidation.md).

## Table Usage Guide Cleanup

The Table guide now groups row/FX editing, construction/replacement, context,
display, named lookup, and copying by workflow. All five examples (four JavaScript
and one TypeScript) remain unchanged and in order. Shared validation, collection,
copying, provenance, and error rules link to Behavioral Contracts.

The copying section distinguishes table.clone() retaining context from
new Table(table) having no default instrument, explicit constructor context,
and destination-bound replacement/Instrument cloning. Phrase inference limits,
unknown versus unset commands, numeric versus named lookup, and FX_CTX_A/B/C
observations and limitations remain explicit. Retired API and adapter commentary
is preserved in the reader's `docs/history/table-guide-before-consolidation.md`.
No API, runtime, or schema behavior changes are introduced.

[Current Table guide](table-guide.md) · [Preserved guide history](history/table-guide-before-consolidation.md).

## Shared Display Helpers Guide Cleanup

The display guide consolidates numeric/boolean input rules and runtime width
errors, preserves its executable example unchanged, and links shared contracts.
It distinguishes generic helpers, EnumValue labels, and domain-specific/contextual
formatting, including unknown labels and disabled interval offsets. Internal
adapter and retired-getter commentary is preserved in the reader's
`docs/history/display-guide-before-consolidation.md`.

The padding RangeError contract remains explicit: M8ValidationError uses the
helper context and width path, retains the original cause, and imposes no
arbitrary M8 width cap. Other exceptions propagate unchanged. No public API,
runtime, or schema behavior changes are introduced.

[Current Display guide](display-guide.md) · [Preserved guide history](history/display-guide-before-consolidation.md).

## Coverage and Documentation Review Reconciliation — 2026-11-20

Coverage and Limitations now separates registered layouts and firmware evidence,
in-memory editing coverage, and deferred work. Domain guides supply workflows;
shared contracts define validation, context, and provenance. No new firmware
support, writing capability, defaults, or API behavior is claimed.

Current status and completion summaries now reflect the completed navigation,
constructor, catalog/tuple, inherited-member, contract, and guide reviews.
Historical dated entries below/above retain their original next-step wording;
those statements describe their checkpoints, not remaining tasks. The prior
Coverage page is preserved in the reader at
`docs/history/coverage-before-reconciliation.md`.

### Superseded Current-Status Wording (2026-11-19)

Documentation status reconciliation is committed. README examples and guide
prose are now reconciled against the current API; the former reader README is
retained as historical evidence. **Next:** review generated API organization and
constructor verbosity. This slice changes documentation and example verification,
not runtime behavior or the generated-reference organization.

[Current coverage](coverage.md) · [Preserved coverage history](history/coverage-before-reconciliation.md).


## Standalone Scale Writing

Implemented writeScale using generated Kaitai layout descriptors and a reviewed
schema-specific default fixture. Private encoding preservation follows standalone
and embedded Scales through copying, cloning, and replacement independently of
metadata. Fixture and synthetic checks cover exact round-trips, padding, mask bits,
float precision, stored outliers, and invalid inputs. Installed-package checks
exercise the writer. Conversion and other file writers remain deferred; authored
output still requires an M8 reload review. Historical writer deferrals above are
superseded only for standalone Scale output.


## Scale Fixture Authoring Checks — 2026-11-24

Added independent public-constructor and setter recipes for SCALE_A, SCALE_B,
and MODIFIED. Inputs are recorded values, not values read from expected output
by the library. A/B output is byte-exact, including the public A-to-B edit path.
MODIFIED matches every byte except 0x38: original tuning offset `80 C2 F5 BC`
versus authored `8F C2 F5 BC`, both displayed as 439.97 Hz. The test asserts this
specific mismatch rather than claiming exact recreation or silently ignoring
floats. Lossless read/copy/clone output remains exact. No conversion change or
fixture modification was made; M8 arithmetic/edit history remains unproven.

At the user's request, tuning arithmetic was investigated before closing this
slice. Both float32 recomposition and an up/down whole-Hz edit sequence reproduce
the MODIFIED encoding; existing fractional evidence cannot distinguish them.
The proposed controlled TUNE_A/B experiment is documented in canonical
`docs/WRITE_SCALE.md`. No implementation change is justified yet, and the
investigation remains open pending those fixtures.

TUNE_A/B Songs imported on 2026-11-24 complete the proposed controlled
whole-Hz experiment. A stores 8F C2 F5 BC; B stores 80 C2 F5 BC at the same
displayed 439.97 Hz. This establishes edit-history dependence for the observed
6.6.3C sequence. Regression checks compare fresh authoring to A's full embedded
record, preserve both through read/copy/clone, and distinguish explicit tune
assignment from lossless copying. Existing writer arithmetic stays unchanged.


## Theme Writing — 2026-11-24

Implemented writeTheme with schema-generated RGB layout, private encoding
preservation independent of provenance, and no HSV normalization. All thirteen
constructor colors remain required. Six existing fixtures cover exact read,
copy, and clone round-trips and independent constructor/setter reconstruction.
Recorded HSV A/B/C edits compare complete files, retaining B's unchanged cursor.
Regression checks cover all byte channel values, isolated edits, forged inputs,
source/output isolation, installed-package use and TypeScript signatures.
Song/Instrument writers and conversion remain deferred. No new device observation
or authored-output M8 reload is claimed. Earlier Theme-writer deferrals are
superseded by this entry; historical evidence remains intact.

## Initial Instrument Writer — 2026-11-24

Implemented writeInstrument for Sampler schemas 6.0.1/6.0.2, including schema-derived
layouts, original record/header preservation, path and modulation-payload
preservation through component copies, and exact fixture reconstruction. All ten
standalone Sampler fixtures round-trip through read/copy/clone paths. New
constructors and setters reproduce default, parameter, Table and modulation
fixtures. Embedded export and synthetic unknown-byte tests supplement those
firmware observations. Other Instrument writers, Song output and conversion
remain deferred. No new device validation was performed. Earlier writer-deferred
entries remain historical checkpoints.

## Wavsynth Writer — 2026-11-24

Extended writeInstrument to Wavsynth in both Instrument schemas. Six original
standalone fixtures round-trip exactly through read/copy/clone paths. Public
constructor and setter inputs transcribed from the original fixture records
reconstruct defaults, parameters, all six modulation types and Table FX.
Synthetic preservation tests and MIDI_WAV_A embedded export supplement those
checks. Modified Wavsynth fixtures remain 6.5.2C-created evidence reviewed on
6.6.3C; no separate 6.6.3C export of each variant or new device reload is claimed.
No new fixtures were needed. Other Instrument writers remain deferred.

## Macrosynth Writer — 2026-11-24

Extended writeInstrument to Macrosynth schemas 6.0.1/6.0.2. All six standalone
fixtures round-trip through read/copy/clone paths. Independently transcribed
public constructor/setter inputs recreate defaults, parameters, all six
modulation types and Table FX. MIDI_MAC_A verifies embedded output and Song
cloning; synthetic checks cover unknown codes and opaque bytes. The modified
fixtures remain 6.5.2C-created evidence reviewed on 6.6.3C. No new fixtures or
device reloads were needed or claimed. Other Instrument writers remain deferred.

## FMSynth Writer — 2026-11-24

Extended writeInstrument to FMSynth schemas 6.0.1/6.0.2. Six standalone
fixtures round-trip exactly. Public authoring independently reconstructs the
defaults, algorithm, every operator field, MOD values, common controls,
modulators and Table FX. MIDI_FM_A checks embedded export and Song cloning;
synthetic checks preserve unknown codes, ratio outliers and opaque bytes.
Modified fixtures remain 6.5.2C-created evidence reviewed on 6.6.3C. No new
fixtures or device reloads were needed or claimed. Other Instrument writers
remain deferred.

## Hypersynth Writer — 2026-11-24

Extended writeInstrument to Hypersynth in both schemas. Twelve existing
standalone fixtures round-trip and are reconstructed via public authoring,
including SHAPE, the full parameter bank and HYP_CHORD_A/B/C. The writer
uses private stored current-chord and bank values independently, preserving
mismatches and upper enablement bits. Shape is schema-aware. Synthetic tests
cover outliers and isolated synchronization edits; HYP_EMB_A/B Songs verify
slot 7F exports and cloning without replacing embedded bytes with standalone
values. No new fixtures or device reloads were needed or claimed.

## External Writer — 2026-11-24

Extended writeInstrument to External schemas 6.0.1/6.0.2. Six standalone
fixtures round-trip and reconstruct through public authoring, including input,
port, channel, bank/program change, CC pairs, common controls, modulation and
Table FX. Additional tests distinguish zero/unset and preserve unknown codes,
numeric outliers and opaque bytes. MIDI_EXT_A verifies embedded export and
Song cloning. Modified standalone fixtures remain 6.5.2C-created evidence
reviewed on 6.6.3C. No new fixtures or device reloads were needed or claimed.

## MIDI Out Writer — 2026-11-24

Extended writeInstrument to MIDI Out schemas 6.0.1/6.0.2. All six standalone
MID fixtures round-trip through reading, copying and cloning, and are recreated
through public authoring. Tests cover all ten CC pairs, zero/unset distinctions,
modulators, Table FX, stored outliers and embedded MIDI_MID_A export.
Five unknown bytes inside the parameter block follow parameter copies and
replacement; fresh parameter objects use the reviewed default bytes. Unsupported
Filter, Amplifier and Mixer components remain absent. No new fixtures or device
reloads were needed or claimed. None and Song writing remain deferred.

## None Instrument Writer — 2026-11-24

Completed writeInstrument support for all eight Instrument types in both
supported schemas. None preserves its opaque body, hidden common fields and
standalone Table bytes through reads, copies and clones. Fresh and embedded
None output uses reviewed standalone defaults for unavailable bytes; embedded
None does not acquire a Song Table association. Both default fixtures and the
historical NONE_TABLE artifact verify preservation, with the latter explicitly
limited to structural evidence. Unknown-byte and embedded regressions require
no new fixtures. Song writing and conversion remain deferred.

## Shared Song and Instrument Table Ownership — 2026-11-25

Supersedes earlier entries describing independent Song-bank and instrument-owned
Tables. Active instruments in slots 00–7F now share their corresponding Song
Table, including default editing context. Either replacement path copies inputs
independently and updates both access paths atomically. Retained collections
remain stable; old instruments and Tables detach after replacement. None keeps
its null Table API; installing None preserves bank contents without an owner.
Song construction takes shared contents from its Table bank. Instrument
installation takes contents from the supplied instrument. Copies/clones preserve
aliases only within their new Song, never across Songs or standalone instruments.
Existing fixtures and regressions cover ownership, stored outliers, context,
invalid inputs, replacement, and Instrument output. No binary schema change or
new firmware observation is claimed. Song writing remains deferred.

## Song Directory and Writer Contract — 2026-11-25

Added Song.directory and optional SongOptions.directory with /Songs/ as an
explicit authoring default. Empty loaded paths remain empty. Schema-derived
capacity controls validation; private original bytes survive copies/clones and
metadata omission. Tests cover malformed arguments, boundaries, roots, stored
paths and empty-path device-test input. Canonical WRITE_SONG.md records the
future writer contract and evidence limits. No writeSong export was added.


## Loaded Song Preservation Writer

Added writeSong for unchanged loaded Songs in schemas 6.5.0 and 6.6.2, including
constructor copies and clones. Private complete-file encoding is independent of
public metadata. A schema-reader baseline and current domain/component encoding
comparison reject edits rather than returning stale bytes. Unknown bytes,
inactive mapping records and string tails remain exact. This is a preservation
path, not yet a field encoder for changed or fresh Songs. Existing fixtures
provide byte-for-byte regression evidence; no new device behavior is claimed.


## Edited Loaded Song Writing

Extended writeSong to encode current loaded-Song settings and every bank using a
compact schema-generated layout tree. Physical offsets, widths, counts and primitive
types come from Kaitai; the domain projection only translates public meanings.
Embedded Instrument and Scale records reuse their reviewed writers without headers.
Tables are written once from the shared Song bank. Unknown root spans, including
unknown bytes between Effects records, remain with the destination Song. Copies
and clones retain private encodings independently of public metadata.

MIDI_REPL_A/B/C directly verify that instrument replacement clears channel,
control, destination group and destination index, retaining source parameter/range.
The same clear policy is used for explicit slot clearing (library policy inferred
from those replacement captures). Already-inactive records are preserved whole;
no stale mapping can become active. Changed name/directory text is zero padded;
unchanged strings keep full original tails. This is a library output policy,
not a claim that firmware always zero fills on save.

Verification covers exact unchanged fixture round-trips, edited field byte bounds,
public bank/component reconstruction against existing fixtures, replacement mapping
bytes, shared Tables, copies/clones and stored outliers/unknown spans. No fixtures
or device checks were added. Fresh Song output and firmware conversion remain deferred.


## Fresh Song Writing

writeSong now accepts newly constructed Songs with complete inputs and existing
schema context. The API signature and constructor requirements are unchanged.
Generation validates the schema-specific DEFAULT fixtures with Kaitai and emits
only their headers and schema-classified unknown spans, with source paths and
SHA-256 provenance. Known settings, banks, strings and mappings are never copied
from the Song baseline. Unknown bytes are reviewed library defaults, not inferred
firmware semantics. Fresh None/Instrument/Scale objects retain their separately
reviewed component defaults; copied components retain their original encodings.

Fresh strings are zero padded, the directory defaults to /Songs/, and inactive
mapping records are zero. Names without original encodings must be ASCII. Writing
does not attach source metadata or mutate the Song; repeated output and copies
are deterministic. Existing loaded-file preservation remains intact.

Regression checks reconstruct DEFAULT files in both schemas using public Song
constructors, both with copied components and all-plain inputs. Exact comparisons
account explicitly for directory/Scale name padding and fresh None record baselines. Existing
fixtures also verify active mappings and copied component encoding preservation.
No new fixtures or device reload evidence are claimed. Convenience/defaulted Song
construction and firmware conversion remain separate work.


## Fresh Song Device Integration

The WRITE_NEW / WRITE_BACK pair verifies one freshly constructed Song on 6.6.3C.
Project, Phrase and Wavsynth captures match the authored controls; playback and
reload success are user-reported. A full schema-grouped diff accounts for all
1649 changed bytes: name/path, opaque directory capacity, one unknown Project
byte and names of unused None slots. Musical banks and the active instrument
remain byte-identical. Regression coverage recreates the synthetic input through
public constructors/setters and preserves the M8-saved output through reading,
writing, copies and clones. The synthetic input is explicitly distinguished from
firmware output. No new writer rule or exhaustive device-compatibility claim is
introduced. See the Song guide's Device Integration section.


## Constructor Defaults Inventory

Completed the existing-fixture inventory and documented the constructor-owned
defaults approach in [Constructor Defaults Review](constructor-defaults-review.md).
The canonical inventory covers all file types, both supported layouts and nested
role-specific defaults. Names, role-free helper policies and inferred older
selected-modulator defaults remain explicit review items. Runtime constructors,
writers and schemas are unchanged.

## Requested Future Work: JSON/YAML Serialization and Deserialization

Requested during constructor-defaults review on 2026-11-30. Design a versioned,
language-agnostic interchange format for M8 domain objects, with JSON/YAML export
and validated reconstruction. Review M8 schema context, enums, references, fixed
collections, ownership, and consistent errors. Decide explicitly how unknown
stored values and private encoding bytes are represented, if supported; semantic
exports alone must not imply lossless binary round-trips. Exclude cyclic owner
links and reconstruct real validated domain objects rather than casting plain data.

Accepted clarification: default storage and consumer interchange use the same
object representation. Maintain default objects in canonical YAML and generate
equivalent JSON, with evidence/role annotations that need not burden consumer
documents. Public API names and implementation remain deferred; no constructor
or writer changes are made.
