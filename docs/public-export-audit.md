# Public export audit

Current status: [Song editing audit](song-editing-audit.md). The current export
inventory is enforced by `scripts/public-exports.json`; counts below are dated
history, not the current total.

Historical inventory updated 2026-11-05 for the EQ authoring follow-up. The original
audit inventory below is retained as a before-change record. The root then had 149
exports after adding EQOptions and EQBandOptions; `scripts/public-exports.json` is the reviewed inventory enforced by
source, runtime and documentation checks.

Removed the 43 legacy root exports, `DeepReadonly`, `InstrumentCommonProperties`,
seven instrument-specific modulator collection aliases and `TableCommand`. Added
`ModulatorSlots` and `FXCommandValue`. Internal adapters and their regression
assertions remain. The subsequent 2026-11-05 construction/hydration split
internalizes HypersynthCurrentChord; public inputs use currentChordIndex and the
chord bank. Reads and copies preserve both stored records independently.

The audit incorrectly described the existing EQ-index getter as numeric-or-null
for unknown bytes. Tests and implementation still return an unknown wrapper in
that case. Export cleanup preserves that behavior; correcting the contract is
tracked in [the prioritized backlog](api-cleanup-backlog.md), along with remaining constructor inputs,
package distribution boundaries and documentation organization.

## Findings

Before cleanup, the root entry point exported **194 symbols**: 61 classes, 66 interfaces, 47 type
aliases, 18 functions, one enum and one value object. TypeDoc previously made one
page for each, plus nine guides and three navigation pages: 206 HTML pages.
An interface page is not another domain object.

Retain the reviewed domain API and its usable input/result types. Retire the
parallel legacy snapshot API from the package root, while retaining the adapters
needed to build domain objects and verify fixtures. Do not delete working parsing,
label resolution, raw preservation or regression evidence to reduce page count.

| Disposition | Existing exports | Meaning |
| --- | ---: | --- |
| Keep domain classes | 61 | Concrete resources, owned components, base classes and errors |
| Keep functions | 7 | Five domain readers, low-level parsing and schema lookup |
| Keep runtime values | 2 | `display` and `Ppq` |
| Keep supporting types | 70 | Named inputs, results, choices, metadata and fixed collections |
| Retire legacy root exports | 43 | Snapshots and adapter-specific types, not implementation deletion |
| Internalize supporting types | 2 | One unused public utility and one implementation contract |
| Consolidate equivalent collections | 7 | Replace seven names with one shared named collection |
| Replace FX legacy dependency | 1 | Current FX methods still expose `TableCommand` |
| Keep pending hydration-input redesign | 1 | Stored current-chord input remains part of a public constructor |
| **Total accounted for** | **194** | Each export appears once in the inventory below |

With these recommendations, and assuming one common modulator collection type,
a one-for-one replacement of `TableCommand`, and retention of the current chord
input for now, the root would have 143 exports. That is a consequence, not a target:
usefulness and correct contracts take priority over reducing the count.

## Legacy surface: remove the public route, preserve the machinery

The eleven functions are the eight instrument `*View` helpers plus `songView`,
`scaleView` and `themeView`. Their application-facing replacements are the domain
readers and classes. Low-level inspection remains available through `parseM8` and
`ParsedM8File`; there is no need to retain a third public object model solely to
expose parser records or historical display snapshots.

The other 32 candidates are eight legacy instrument snapshot types, seven legacy
instrument-specific modulator snapshot types, fourteen component view types, and
`InstrumentTable`, `ScaleInterval` and `ThemeColor`. The complete names are below.
These differ from the current classes, parameter classes, constructor inputs and
`AnyModulator`; do not remove the latter by matching a name suffix.

**Dependencies that must survive:**

- `src/readers.ts` calls `songView`, `scaleView`, `themeView` and `createInstrument`
  internally. `src/song.ts` composes the lower-level adapters.
- `src/models.ts` derives `S`, `I`, `Active` and constructor/filter/FX types from
  adapter results. Internal types can remain available to these modules, but
  public signatures must have clean named boundaries before removing their root
  re-exports. Merely suppressing TypeDoc warnings would not fix those boundaries.
- A bounded source scan found legacy-name references in 23 source files and 36
  test files (identifier mentions, not a precise import graph). In particular,
  `test/documents.test.cjs` uses legacy snapshots as comparison values across
  fixtures, and `test/types.ts` checks adapter contracts. Move implementation tests
  to explicit internal imports and retain their assertions. Keep application API
  tests importing the root. Neither suite proves the other is unnecessary.
- `docs/song-guide.md` and `docs/theme-guide.md` explicitly discuss retained legacy
  behavior; update those statements when the root API changes. The current
  `examples/hypersynth.cjs` already uses `readInstrument`.

The package is currently `private: true`, version `0.0.0`. No published compatibility
promise was found locally. That supports removing provisional root exports without
adding a permanent deprecated API, but it does not prove that no external working
copy consumes them. Record the removals in the slice summary.

## Supporting types: keep useful contracts, remove accidental duplicates

### Keep named inputs and result types

`*Values` and `*Options` let TypeScript callers declare reusable constructor inputs,
wrapper functions and configuration values. They are not redundant just because
JavaScript callers use object literals. Keep the newly named `FXOptions`,
`TableOptions`, `TableRowOptions`, `PhraseOptions`, `PhraseRowOptions`, `EffectsOptions`,
`ModFXOptions`, `DelayOptions`, and `ReverbOptions`; inlining them again would reverse
the documentation fix.

Keep the six modulator input types and six parameter input types while their
constructors remain public. The preferred owner API (`instrument.setModulator`)
does not make those constructor signatures disappear. Constructor visibility
would require a separate contract decision.

Keep `M8File` (domain union) and `ParsedM8File` (low-level schema records),
`AnyInstrument`, `AnyModulator`, `EnumValue`, `KnownEnumValue`, `UnknownEnumValue`,
`FXCommand`, `FXCommandResolution`, `PhraseNote`, `LiveQuantize`, metadata types,
`Firmware`, `ReadErrorCode`, `HypersynthSchemaVersion`, and `FixedTuple`. These
express distinct contracts, narrowing or provenance. Do not merge the two M8 file
representations or erase unknown enum cases to simplify the export list.

`AudioInstrumentType` and `InstrumentTypeWithModulators` are also distinct: MIDI
Out has modulators but no audio filter/amplifier/mixer components. They constrain
existing signatures, so retain them for now. `MetadataOptions` is still accepted
by Song and Theme constructors; hiding it without changing those contracts would
make those constructors harder to describe and consume.

### Internalize DeepReadonly

`DeepReadonly` implements `immutableSnapshot` in `src/immutable.ts`. Its root and
`src/readers.ts` re-exports provide no documented domain operation. Remove those
re-exports, retaining the internal utility. Its name is also misleading as a
consumer contract for editable domain objects whose property descriptors are
frozen but whose validated setters still mutate private state.

### Internalize InstrumentCommonProperties after removing signature dependence

This interface describes a common implementation shape. Consumers already have
`Instrument` and narrowed concrete classes. Concrete getter signatures now refer
to the base `Instrument` contract instead of this internal interface. The cleanup
preserves unknown stored transpose and EQ-index wrappers on read, boolean-only
transpose editing, and numeric-or-null EQ assignments. The earlier assumption
that the EQ getter was already numeric-or-null was incorrect; see the backlog.
No cast or export change silently alters that runtime contract.

### Consolidate seven identical modulator collections

`SamplerModulators`, `WavsynthModulators`, `MacrosynthModulators`,
`FMSynthModulators`, `HypersynthModulators`, `ExternalModulators`, and
`MIDIOutModulators` all resolve to a read-only four-slot tuple of `AnyModulator`.
The generated schema counts confirm four slots for every supported active
instrument. They do not provide instrument-specific destination typing: actual
owner references and resolution enforce that behavior.

Use one named type, provisionally `ModulatorSlots`, on the common and concrete
APIs. Retain the fixed count, readonly collection, editable members and owner
validation. Keep count checks tied to every instrument schema; do not replace
schema evidence with an unchecked hard-coded assumption. If future layouts
actually differ, introduce that distinction then.

### Replace TableCommand's public role rather than simply deleting it

At the time of this historical audit, `TableCommand` was used by `FXOptions.command`,
`FX.resolveCommand` overloads, and the known-only `FXCommand` alias in
`src/models.ts`. It covers shared, instrument and modulator command catalogs.

Introduce a domain-owned command choice type, provisionally `FXCommandValue`,
that preserves the current correlated code/ID/label unions and unknown-byte
branch. Retain `FXCommand` for known selections and `FXCommandResolution` for
container context outcomes. Change public FX signatures to the domain type,
then remove the root `TableCommand` export. The internal table resolver can
continue to use its adapter type. Do not weaken argument validation or change
numeric FX argument storage as part of this cleanup.

### Original deferral of HypersynthCurrentChord (now completed)

The following records the original audit rationale; the separately approved
construction/hydration split has now resolved it.

This is the stored current-chord record, not the editable `Chord` class.
`HypersynthParametersOptions.currentChord` currently requires it for construction.
The implementation preserves a stored current record independently of the chord
bank during reading/copying; selection/editing performs the reviewed synchronization.

It is a candidate for an internal hydration type once public construction is
separated from stored-record hydration. Removing it now would strand a public
input or silently change preservation behavior. Keep it until that contract is
reviewed; preserve original unknown bytes and A/B/C fixture behavior throughout.

## Original implementation plan (steps 1–4 completed)

1. Remove the `DeepReadonly` root/readers re-exports; add negative root-export
   checks. Prepare named public signature boundaries for legacy retirement.
2. Move the FX choice contract out of the legacy table API. Verify named command
   resolution, instrument/modulator contexts and unknown bytes before removing
   `TableCommand` from the root.
3. Retire the 43 legacy root exports. Keep adapters internal; migrate comparison
   and adapter tests to internal imports, retain root-reader/type tests, and
   update guides and TypeDoc validation accordingly. No fixture deletion.
4. Consolidate modulator collection aliases and internalize
   `InstrumentCommonProperties` after removing public signature dependencies.
5. Review constructor-versus-hydration inputs separately, including
   `HypersynthCurrentChord`. Do not make that larger API change part of a docs fix.
6. Reorganize documentation around the agreed public surface.

Package-boundary follow-up completed: package.json now defines only the root
export with runtime and declaration targets. Unsupported package-name subpaths
are rejected; internal relative dependencies remain packaged. An isolated
installed-tarball consumer checks CommonJS, ESM and TypeScript NodeNext resolution,
all six file layouts, and rejected internal imports. This is an API boundary,
not protection against absolute filesystem access. The package remains private,
with no split or public legacy subpath. See [contracts](contracts.md#package-access).

## Verification for the eventual implementation

- Compare the public export list against the approved disposition; do not use
  documentation hiding to disguise an exported API.
- Keep runtime reader/fixture comparisons, constructor validation, independent
  clones, owner-aware resolution, and unknown-value preservation checks.
- Type-check root imports and negative imports for removed names. Preserve tuple
  lengths and discriminated enum correlations; test the shared modulation type.
- Check emitted declarations and a consumer build, not just source compilation.
- Regenerate docs, validate all links/export coverage, and retain the existing
  page-weight limits. Update intentionally-not-exported entries deliberately.
- Run `npm run verify` in both repositories. Do not commit without authorization.

## Complete export inventory

Each pre-cleanup root export appears in exactly one group. This inventory was checked
against the pre-cleanup `docs/api-model.json` and `src/index.ts`; it is a historical snapshot,
not a replacement for the source entry point.

### Keep domain classes (61)

`ADSREnvelope`, `ADSREnvelopeParameters`, `AHDEnvelope`, `AHDEnvelopeParameters`, `AmplifierParameters`, `Chain`, `ChainRow`, `Chord`, `ChordInterval`, `Color`, `CustomCC`, `Delay`, `DrumEnvelope`, `DrumEnvelopeParameters`, `EQ`, `EQBand`, `Effects`, `External`, `ExternalParameters`, `FMSynth`, `FMSynthOperatorParameters`, `FMSynthParameters`, `FX`, `FilterParameters`, `Groove`, `Hypersynth`, `HypersynthParameters`, `Instrument`, `LFO`, `LFOParameters`, `M8ReadError`, `M8ValidationError`, `MIDIMapping`, `MIDIOut`, `MIDIOutParameters`, `MIDISettings`, `Macrosynth`, `MacrosynthParameters`, `Mixer`, `MixerParameters`, `ModFX`, `Modulator`, `None`, `ScaleInterval`, `Phrase`, `PhraseRow`, `Reverb`, `Sampler`, `SamplerParameters`, `Scale`, `Song`, `SongRow`, `SongRowTrack`, `Table`, `TableRow`, `Theme`, `Tracking`, `TrackingParameters`, `TriggerEnvelope`, `TriggerEnvelopeParameters`, `Wavsynth`, `WavsynthParameters`.

### Keep functions (7)

`findSchemaVersion`, `parseM8`, `readInstrument`, `readM8`, `readScale`, `readSong`, `readTheme`.

### Keep runtime values (2)

`Ppq`, `display`.

### Keep supporting types (70)

`ADSREnvelopeParametersOptions`, `ADSREnvelopeOptions`, `AHDEnvelopeParametersOptions`, `AHDEnvelopeOptions`, `AmplifierParametersOptions`, `AnyInstrument`, `AnyModulator`, `AudioInstrumentType`, `ChordIntervalOptions`, `ChordOptions`, `ColorOptions`, `CustomCCOptions`, `DelayOptions`, `DrumEnvelopeParametersOptions`, `DrumEnvelopeOptions`, `EffectsOptions`, `EnumValue`, `ExternalParametersOptions`, `ExternalOptions`, `FMSynthOperatorParametersOptions`, `FMSynthParametersOptions`, `FMSynthOptions`, `FXCommand`, `FXCommandResolution`, `FXOptions`, `FileMetadata`, `FileSource`, `FilterParametersOptions`, `Firmware`, `FixedTuple`, `HSVValues`, `HypersynthParametersOptions`, `HypersynthSchemaVersion`, `HypersynthOptions`, `InstrumentMetadata`, `InstrumentTypeWithModulators`, `KnownEnumValue`, `LFOParametersOptions`, `LFOOptions`, `LiveQuantize`, `M8File`, `MIDIOutParametersOptions`, `MIDIOutOptions`, `MacrosynthParametersOptions`, `MacrosynthOptions`, `MetadataOptions`, `MixerParametersOptions`, `ModFXOptions`, `NoneOptions`, `ScaleIntervalOptions`, `ParsedM8File`, `PhraseNote`, `PhraseRowOptions`, `PhraseOptions`, `ReadErrorCode`, `ReverbOptions`, `SamplerParametersOptions`, `SamplerOptions`, `ScaleOptions`, `SongOptions`, `TableRowOptions`, `TableOptions`, `ThemeOptions`, `TrackingParametersOptions`, `TrackingOptions`, `TriggerEnvelopeParametersOptions`, `TriggerEnvelopeOptions`, `UnknownEnumValue`, `WavsynthParametersOptions`, `WavsynthOptions`.

### Retire legacy root exports; retain adapters internally (43)

`EffectsView`, `EqBandView`, `EqView`, `ExternalInstrument`, `ExternalModulator`, `FmSynthInstrument`, `FmSynthModulator`, `HypersynthInstrument`, `HypersynthModulator`, `InstrumentTable`, `MacrosynthInstrument`, `MacrosynthModulator`, `MidiMappingView`, `MidiOutInstrument`, `MidiOutModulator`, `MidiSettingsView`, `MixerView`, `NoneInstrument`, `PhraseView`, `ProjectView`, `SamplerInstrument`, `SamplerModulator`, `ScaleInterval`, `ScaleView`, `SongEqsView`, `SongRowView`, `SongTableView`, `SongView`, `ThemeColor`, `ThemeView`, `WavsynthInstrument`, `WavsynthModulator`, `externalView`, `fmSynthView`, `hypersynthView`, `macrosynthView`, `midiOutView`, `noneView`, `samplerView`, `scaleView`, `songView`, `themeView`, `wavsynthView`.

### Internalize supporting types (2)

`DeepReadonly`, `InstrumentCommonProperties`.

### Consolidate equivalent collections (7)

`ExternalModulators`, `FMSynthModulators`, `HypersynthModulators`, `MIDIOutModulators`, `MacrosynthModulators`, `SamplerModulators`, `WavsynthModulators`.

### Replace legacy dependency in current FX signatures (1)

`TableCommand`.

### Keep pending hydration-input redesign (1)

`HypersynthCurrentChord`.


Grouped MIDI input adds public MIDIInputParameters and MIDIInputParametersOptions.
MIDISettingsOptions now owns input; the old flat member paths are removed.
MIDIInputParametersState remains internal. Existing MIDITrackInputs and
MIDITrackInputParameters exports remain useful for the fixed input.tracks bank.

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
