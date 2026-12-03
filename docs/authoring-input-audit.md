# Authoring inputs, stored state, and M8 terminology

Current status (2026-11-19): [Song editing coverage audit](song-editing-audit.md).
The constructor, symmetry, storage/display and error-contract follow-ups are
complete. Documentation reconciliation is active. The dated inventory and
completion records below retain historical proposals and former API spellings;
they are not a current consumer guide or an outstanding-work list.

Reviewed 2026-11-05 after the ChordInterval change. This is a source review of
public domain objects and their constructor dependencies, not new hardware
research. Follow-up proposals below do not change those APIs yet.

## Completed chord correction

`ChordInterval` has validated `value` and `enabled` setters. `ChordOptions` takes
exactly six `intervals`, each with those two inputs. `Chord` owns independent,
fixed entries accessible through `chord[0]` through `chord[5]` and iteration.
`HypersynthParametersOptions.chords` uses these authoring inputs. It does not ask
callers to encode masks or provide a second copy of the selected intervals.

The internal `ChordState` holds `enabledIntervals` and six numeric intervals.
Hydration validates the storage shape and retains the full byte, including bits
6–7; new authoring retains those unexposed bits as 0xC0, matching all 16
chords in both 6.5.x and 6.6.x HYP_DEFAULT fixtures. Their meaning is still unknown. Copy construction and cloning retain them.
Disabled intervals retain their values. Selected interval editing updates only
the corresponding current-interval byte; selecting a chord synchronizes all six.
Reads and copies never normalize mismatched stored records.

The canonical Kaitai names are now `chord_intervals`, `interval_1` through
`interval_6`, `intervals`, and `enabled_intervals`. Generated parser properties
and internal adapters use the corresponding interval names. No offsets, sizes,
or fixture bytes changed. Old public `ChordNote`/`ChordNoteValues` exports are
removed rather than retained as competing vocabulary.

The [official manual](https://cdn.shopify.com/s/files/1/0455/0485/6229/files/m8_operation_manual_v20260421.pdf?v=1776791699),
printed page 60, calls the Hypersynth chord entries intervals. The existing
HYP_CHORD_B/C exports directly verify independent enablement bit 0; the schema
and repeated structure generalize to six entries. Upper-bit meaning remains
unverified. Interval values remain bytes, without inventing signed/semitone
semantics from terminology alone.

## Prioritized follow-ups

| Priority | Public boundary | Finding and proposed review |
| --- | --- | --- |
| Completed | `SongOptions.scales` | Now accepts exactly 16 `Scale` instances or `ScaleOptions` objects. Each entry is copied independently; storage masks, exact tuning offsets and derived fields stay in internal hydration. Both firmware-range regressions cover preservation. |
| Completed | `SongRow` bookmarks | SongRowOptions takes keys 1–8 with chain/bookmarked inputs; SongOptions.rows accepts row instances or these inputs. Owned SongRowTrack objects edit chains/bookmarks; SongRow.bookmarkColor validates row colors. Mask hydration is internal and source bytes remain original. |
| Completed | `EQBand` and `EQ` | Named numeric authoring inputs use decimal gain once. Stored hundredths and display are derived; internal hydration and cloning preserve unknown values. Decimal gain editing uses -40 through 40 authoring bounds; storage/display fields are internal. Type, mode, frequency and Q now also support validated editing; see EQ band editing below. |
| Completed | `Groove` | Explicit step tick counts and PPQ; swing is derived. Unknown selectors remain lossless on copies. |
| Completed | `Effects`, `ModFX`, `Delay`, `Reverb` | Explicit owned Parameters classes and numeric constructor inputs; display is derived. ModFX retains schema context for lossless copies. See completion and access-path review below. |
| Completed | `MIDISettings` | Explicit numeric/boolean options and owned parameter classes; fixed track keys 1–8, strict authoring limits, and lossless hydration/copies. See the MIDI review below. |
| Completed | `MIDIMapping` | Numeric options, Song-owned destination context, fixed slots with atomic installation/clearing, derived named values, and lossless hydration/clones. |
| Completed | `Sampler`, `Wavsynth`, `Macrosynth`, `FMSynth`, `External` and `MIDIOut` constructors | Explicit shared InstrumentOptions/AudioInstrumentOptions and numeric-or-instance parameters. Four owner-bound modulator slots and table context are copied independently; hydration remains separate. |
| Completed | Whole Instrument constructors | None name-only construction and Hypersynth shared-field alignment are complete. Version-aware Hypersynth parameters remain independently owned. |
| Completed | `Phrase`, `PhraseRow` | Numeric note authoring, derived labels/static resolver, separate stored hydration and independent copies; FX behavior retained. |
| Completed | `TableRow` | Explicit row controls, strict fresh inputs, and independent lossless copies. |
| Completed | `ChainRow`, `Chain` | Named options, schema-sized row collections, strict fresh inputs, and independent copies. |

Completed: Instrument EQ indices are numeric or null, with unknown stored codes
preserved on reads/copies and authoring restricted to valid indices or null.

## Objects already following the intended direction

- Standalone `Scale`/`ScaleInterval`: authoring uses enabled/offset options; storage masks,
  tuning precision and display fields stay in internal state. The manual also
  calls Scale entries note intervals. The naming review now uses `ScaleInterval`
  and `ScaleIntervalOptions`, retaining tuning-offset semantics separately from
  `ChordInterval.value`.
- `Theme`/`Color`: direct RGB inputs; HSV is a conversion API, not a second stored
  representation that callers must keep synchronized.
- Reviewed instrument parameter classes (`SamplerParameters`, Wavsynth,
  Macrosynth, FM, Hypersynth, External and MIDI Out), `CustomCC`, and common
  Filter/Amplifier/Mixer parameters: explicit numeric inputs and validation;
  enum labels are derived. The whole-instrument constructor review is complete. FM operator records and modulation amounts are distinct controls, not
  duplicate copies of one setting.
- The six modulator parameter classes use typed inputs; instrument ownership
  supplies destination context. No enablement-mask authoring leak identified.
- `FX` preserves command and argument bytes and resolves command labels using
  explicit context. Raw numeric commands are deliberate, not an accidental
  storage-shaped input. Do not reopen that contract during a naming cleanup.
- Metadata/source bytes and low-level `parseM8` deliberately describe storage.
  They are not editable domain authoring inputs.

## Consistency rule for subsequent reviews

Use the M8 manual and captured UI terminology for domain concepts. Distinguish
an interval from a played note, a tick count from a row, and stored values from
rendered labels. A constructor should request editable state once; derived
labels, masks and display strings belong to implementation. Any semantic rename
must include schema names/documentation where applicable, generated bindings,
validation mappings, public types, examples and regressions. Evidence remains
firmware-specific; naming changes do not establish new numeric semantics.


Completed Groove input cleanup: `GrooveOptions` contains only sixteen TIC `steps`
and a supported numeric `Ppq`; swing is computed internally with the existing
fixture-verified formula. `SongOptions.grooves` accepts 32 options or instances.
Inputs reject derived swing and unsupported PPQ authoring. Read/copy hydration
retains unknown selector bytes privately, including parent Song copies, while
public ppq stays undefined. Fixed read-only collections and independent clones
are retained. Step editing is now available through setStep (see below); file writing remains deferred.


Completed Mixer constructor cleanup: explicit MixerOptions and named nested
inputs take settings once; DJ-filter labels, display strings and input visibility
are derived. Numeric scalar limits remain schema-width checks pending UI review.
Known type codes and boolean softClip are required for new options. Existing
Mixer instances copy losslessly, including unknown choices and EQ outliers.
Song accepts MixerOptions or Mixer instances. Nested resources are independent;
Mixer settings remain read-only. Effects constructor review is now complete; MIDI constructor inputs remain next.


Naming correction: Mixer now owns MixerSendsParameters, MixerInputParameters,
MixerLimiterParameters, MixerDJFilterParameters and MixerOTTParameters, using
matching *ParametersOptions inputs. Every group is independently copied and
cloned, including input sends. Mixer determines input-role visibility when taking
ownership. Read-only settings, lossless unknown-value copies and numeric ott are
unchanged. The old group *Options names are removed, not aliased.


Completed Effects constructor cleanup: Effects owns ModFX/Delay/Reverb, each with
an independently owned *Parameters class and EQ. Matching *ParametersOptions use
numeric controls; display is derived. ModFXParameters uses explicit Song schema
context for authoring and retains it through lossless copies. Plain inputs reject
unknown types; reads/copies preserve them. Numeric bounds remain schema-derived
pending UI evidence. Control editing is not introduced. MIDI constructor inputs
remain a separate next review.

Follow-up after constructor consistency: review `.parameters` access across
applicable objects. The user identified `effects.delay.feedback` as potentially
preferable to `effects.delay.parameters.feedback`. Assess whether each grouping
adds value before settling the final API; no flattening or aliases are added in
this slice.


Reasoning for this review: whenever there are multiple parameter types for a
single type, as with instruments, `.parameters` makes sense. For objects without
multiple parameter types, `.parameters` seems unnecessary. Use this distinction
to evaluate each access path during the follow-up; it is not an instruction to
flatten the current API before that review.

## MIDI Settings constructor review (2026-11-09)

Approved track addressing: trackInput is a fixed object keyed 1–8, using
SongTrackNumber consistently with SongRow.tracks. Each entry owns a
MIDITrackInputParameters object; this does not change the two stored arrays.
The constructor uses MIDISettingsOptions, with owned MIDISyncParameters
and MIDIRecordingParameters and matching ParametersOptions inputs. Keep fields
under song.midiSettings without another parameters wrapper. MIDI mappings are a separate
review, not part of this constructor slice.

The manual's MIDI Settings View / Track MIDI Input sections (printed 44–45)
explain the roles but omit complete channel and instrument-selection boundaries.
The user reports 6.6.3C ranges: REC.NOTE CHAN and SONGROW CUE CH OFF–16,
track CHAN decimal 00–16, and INST# hex 00–7F. Numeric constructors enforce
channels 0–16 and instruments 0–127. OFF-to-zero for recording/cue remains
inferred, with numeric zero provisionally accepted and no OFF label exposed.
Do not reuse controlMapChannel's verified OFF/ALL catalog for those fields.
These are text UI observations without new saved fixtures or screenshots.

Known enums use strict authoring validation and static resolvers. Internal
hydration and independent copies retain unknown toggles, enum codes and
channel/index bytes. The sync clock and transport components remain separate;
no unverified combined display labels or CTRL SURFACE field are introduced.


Completed MIDISettings construction: explicit numeric/boolean inputs and owned
sync/recording/track-input classes, exact keys 1–8, static resolvers, strict
choice/toggle checks and independently preserved stored outliers. MIDIMapping
construction is completed below.


## MIDI mapping constructor completion (2026-11-09)

Explicit MIDIMappingOptions replaces snapshot-shaped inputs. Song owns context
and revalidates mapping installation; static fixed-catalog resolvers and contextual
parameter resolvers derive labels. Channel/control are named values, generic
display is removed, and V remains excluded. Reversed/equal endpoints are valid.
Stored unknowns survive reading and cloning; Song clones bind to their own
instruments. Sampler, Wavsynth, Macrosynth, FMSynth, External and MIDI Out are now converted; Hypersynth shared-field alignment is now complete.


## Wavsynth constructor completion

WavsynthOptions now shares InstrumentOptions and AudioInstrumentOptions with
Sampler. Numeric WavsynthParametersOptions or existing parameters, filters,
amplifiers, mixers, modulators and tables are copied into independent ownership.
Wavsynth catalogs validate new choices and foreign component context; same-type
stored unknowns survive hydration and copies. Song accepts discriminated numeric
Wavsynth inputs. No defaults, writing or instrument replacement are introduced.
Hypersynth shared-field alignment is now complete.


## Macrosynth constructor completion

MacrosynthOptions now uses shared InstrumentOptions/AudioInstrumentOptions with
numeric parameter options or existing component instances. The receiving
Macrosynth validates its shape/filter/destination catalogs and owns independent
components, all four modulators and table rows. Internal MacrosynthState separates
lossless hydration/copies from strict authoring. Song accepts discriminated
numeric inputs. Existing limits and fixtures are unchanged. Hypersynth shared-field alignment is now complete.


## FMSynth constructor completion

FMSynthOptions uses shared InstrumentOptions/AudioInstrumentOptions with numeric
FM parameter options or an existing parameter instance. Four operators and four
modulation values are independently copied. Strict authoring validates existing
algorithm/operator choices and ratio limits; internal FMSynthState retains stored
outliers during reading and copying. Receiver-aware filter/destination validation,
owned table/modulators and discriminated Song inputs match the reviewed types.
No schema or fixture changes are needed. Hypersynth shared-field alignment is now complete.


## External constructor completion

ExternalOptions now uses shared numeric authoring inputs or existing parameter
instances. Named cca–ccd remain independently owned CustomCC objects. Existing
MIDI authoring limits and receiving filter/destination catalogs apply; internal
ExternalState keeps lossless hydration and copies separate. Song accepts numeric
discriminated External inputs. No schema/fixture changes or new limits were
introduced. Hypersynth shared-field alignment is now complete.


## MIDI Out constructor completion

MIDIOutOptions extends InstrumentOptions, not AudioInstrumentOptions: unsupported
filter/amplifier/mixer inputs are rejected and the instance properties stay
read-only null. Numeric parameters or existing MIDIOutParameters are copied with
all ten named CCs independently owned. Nullable CC numbers retain MIDI Out's
policy, with the existing port/channel/MIDI bounds. Internal MIDIOutState
preserves outliers for reads and copies. Shared modulator/table ownership and
Song discriminated inputs match the other reviewed instruments. None and
Hypersynth shared-field alignment are now complete.


## None constructor completion

NoneOptions is explicit and contains only a required ASCII name, read-only on the
result. Unsupported fields are rejected. Internal NoneState preserves null
uninterpreted names on reads/copies; source record bytes stay in metadata.
No binary defaults or writer support are inferred. Song accepts name-only
None inputs with a type discriminator or existing instances. Hypersynth's
shared fields are the remaining whole-Instrument alignment work.


## Hypersynth shared constructor completion

HypersynthOptions now extends AudioInstrumentOptions with an existing version-aware
HypersynthParameters instance. Shared numeric fields and owned components use the
same strict authoring path as the other active instruments. Parameter copies retain
layout, unknown codes and mismatched chord regions, with independent callbacks.
Song accepts discriminated explicit inputs. All whole-Instrument constructor
alignments are now complete; the separate API consistency and parameter-access
reviews remain, along with future instrument replacement/MIDI invalidation work.


## Sequencing constructor review after Instrument completion

Source review on 2026-11-09; Phrase/PhraseRow is now implemented below.
TableRow and Chain contracts remain proposals. No new
hardware interpretation is required. Existing evidence is in canonical
`docs/research/AUTHORING_LIMITS_AUDIT.md` (Chain, Table and Phrase controls),
`schemas/file-versions/6.5.0/song/sequencing.ksy`, PHRASES/NOTE_OFF captures and
fixtures, and the approved FX_CTX regressions.

| Order | Slice | Current issue | Proposed authoring boundary |
| --- | --- | --- | --- |
| 1 | Phrase / PhraseRow | PhraseRowOptions.note requires a caller-built EnumValue; constructor validation shares the readable snapshot shape. | Numeric note code; existing PhraseNote getter derives labels. Static PhraseRow.resolveNote accepts numeric code, canonical ID or exact label. Explicit PhraseRowState/PhraseState keep stored outliers separate. |
| 2 | Table / TableRow | TableRowOptions references instrument/Song adapter rows rather than declaring the reviewed controls. | Explicit transpose:number, volume:number or null, and three FXOptions/FX inputs. Preserve current editing and owner-aware FX behavior. |
| 3 | Chain / ChainRow | Generic model-generated constructors expose snapshot-shaped inputs without named ChainOptions/ChainRowOptions. | Explicit phrase:number or null, transpose:number, and sixteen owned rows; separate internal hydration and independent copying. |

First-slice proposal: PhraseRowOptions.note is a numeric catalog code. Authoring
accepts pitched notes 00–7F, note-off 80, and unset FF; 81–FE remain read/copy-only.
The note property remains PhraseNote (EnumValue); this is not a new null spelling
for unset. Resolve by label through PhraseRow.resolveNote(...).value, consistent
with reviewed enum controls. The resolver may expose unknown numeric bytes for
inspection, but fresh constructor inputs reject them.

Instrument references retain 0–127/null; volume retains 0–127/null. PhraseOptions
accepts exactly sixteen PhraseRowOptions or existing PhraseRow instances; each
row owns three independent FX objects. Add explicit independent clone methods
for Phrase and PhraseRow, with Phrase retaining its context references and parent
Song copies rebinding to the copied instrument bank. Confirm the 0–127 instrument
bound against the existing bank rule; do not infer a new UI range from byte width.

Separate fresh input validation from internal reads/copies throughout the parent
Song path. Preserve unknown note bytes, volume outliers, original source bytes,
and independent mutable FX. No new Phrase note/instrument/volume setters, bank
replacement, playback simulation or firmware conversion is included. Keep FX
numeric bytes, named selection, explicit instrument arguments, and conservative
container resolution unchanged. Do not narrow FX commands based on note choices.

Checks for the proposed implementation: both fixture ranges; NOTE_OFF/PHRASES;
known and unknown notes; wrong JavaScript types/extra fields; sparse/wrong-sized
collections; type-level input checks; independent FX copies; Song context rebound;
and the existing FX_CTX behavior. No new fixture request is identified.


## Phrase / PhraseRow constructor completion

Implemented the first sequencing slice: numeric note choices with derived
PhraseNote, static resolveNote, explicit stored-state validation and independent
clone methods. Strict authoring requires known notes, instrument 0–127/null,
volume 0–127/null, sixteen rows and three FX slots. Parent Song authoring normalizes
inputs before stored-state validation; reading/cloning retains outliers and
rebinds copied phrases to the Song bank. Existing new Phrase(existing) detaches
context; clone retains references. FX selection, stored bytes and conservative
resolution rules are unchanged. TableRow explicit input cleanup is next, then
Chain/ChainRow. No additional fixture evidence was needed.

## TableRow constructor completion

TableRowOptions now explicitly declares transpose (0–255), nullable volume
(0–127), and exactly three FXOptions/FX inputs. Fresh row and table options reject
unrecognized keys. Existing rows are copied independently without revalidating
stored volume outliers as newly authored values. TableRowState remains internal
for storage validation; no adapter-derived row type is exposed as constructor
input. Fixed collections, editable controls, independent clones, owner context,
and numeric/named FX behavior are unchanged. Chain/ChainRow cleanup is next.


## Chain / ChainRow constructor completion

ChainRowOptions explicitly accepts a phrase index (0–254 or null for unset)
and transpose (0–255, never unset). ChainOptions requires exactly sixteen rows.
Fresh options reject extra fields, missing controls, malformed values and sparse
collections; errors identify the offending row. Existing rows and chains copy
independently through separate internal ChainRowState/ChainState hydration.
All stored phrase bytes map to a valid index or the unset sentinel, and every
transpose byte is authorable; there is no additional unknown enum to normalize.
SongOptions now names its Chain inputs, validates new inputs before hydration,
and copies all rows independently. Chain and ChainRow expose clone(), retaining
read-only controls and fixed collections. No playback, FX, schema or writer
behavior changes. The 6.5.x CHAINS fixture and 6.6.x DEFAULT fixture cover both supported layouts.

The sequencing constructor cleanup is complete. Next follow-up: review where
owned .parameters adds value versus redundant nesting, especially single-shape
objects; defer changes until that API review.

## Effects access-path review completed

Delay, Reverb and ModFX now expose their single control shapes directly, with
flat constructor options and owned EQs. Retired public types: DelayParameters,
ReverbParameters, ModFXParameters and their ParametersOptions types. ModFX owns
both static and instance resolveType, retaining explicit schema context, known
choice authoring validation, and lossless unknown-code copying. Existing display
records move directly onto the effect, with no formatting change. Controls remain
read-only. No compatibility aliases, default values, setters, conversion or writer
were added. Instruments and modulators retain their variant-specific parameters;
meaningful named components remain grouped. This completion supersedes earlier
pending access-path notes and the intermediate owned-effect-parameters design.

## ChainRow editing completion

ChainRow now validates phrase (0–254 or null) and transpose (0–255) assignments
atomically. The sixteen-row Chain and 255-entry Song bank remain fixed, with
independent row/Chain/Song clones and unchanged original source bytes. Existing
CHAINS/DEFAULT fixtures and the recorded authoring limits provide the evidence;
no new fixture, schema interpretation, playback logic or writer was needed.
Next API review: Phrase row editing, retaining the existing numeric FX contract.

PhraseRow editing is complete: known numeric note codes, nullable 0–127 instrument
and volume values, independent copies, and preservation of unrelated stored
outliers. FX context reads current references without rewriting FX bytes. An
API-wide error-handling consistency review is scheduled after the entire API is
ready; see api-cleanup-backlog.md for scope.

Completed Groove step editing: `setStep(index, value)` validates index 0–15 and
TIC 0–254 or null, updates only that step, and recomputes all eight swing pairs.
Steps and swing are stable read-only collections; retained references reflect edits.
PPQ remains read-only. Unknown stored selectors and original source bytes survive
edits and independent Groove/Song copies. PPQ rescaling and paired-edit gestures
remain outside this slice. Existing PPQ/swing fixtures provide regression evidence.

Completed Mixer level/send editing: mix and all MixerSendsParameters fields
have validated integer 0–255 setters. Mixer.tracks now has exactly keys 1–8,
matching SongRow.tracks. Each independently owned MixerTrack has an editable
volume; slots and the collection cannot be replaced. MixerTrackOptions and
MixerOptions.tracks use the same named structure. The earlier trackVolumes and
setTrackVolume APIs are removed, including constructor inputs. Use display.hex(mixer.tracks[n].volume) for formatting. Internal schema adapters retain their ordered arrays.
Shared display.hex formats current numeric levels and sends. Input sends remain
stored/editable while hidden; input volumes and other unreviewed Mixer controls
stay read-only. Copies retain unknown choices, original source provenance and
independent nested ownership. This supersedes earlier all-read-only Mixer notes.
Bounds are user-observed on 6.6.3C; no new schema layout or 6.5.x UI claim is made.

The stored main MIX control is exposed as Mixer.mix and MixerOptions.mix; the former Mixer.volume name is removed without an alias.
Track and input volume names are unchanged. OUTPUT VOL is a separate device
control, not the stored Song MIX field.

OTT consolidation supersedes the earlier numeric-OTT compatibility decision:
Mixer.ott now owns MixerOTTParameters {amount, time, color}. MixerOptions.ott
accepts matching options or an independently copied instance. ottDetails and the
numeric ott input are removed without aliases. Controls remain read-only; their
existing byte validation is unchanged and is not new hardware-limit evidence.
Storage projections remain internal and lossless.

Grouped input editing supersedes the generic role-bound input model: inputs.analog
owns AnalogInputParameters {volume, dualMonoVolume, sends, dualMonoSends}; inputs.usb
owns USBInputParameters {volume, sends}. Matching *Options accept independently
copied groups. Removed MixerInputParameters/Options and inputs.analogDualMono.
Analog authoring is 0–254; dual mono also accepts null; USB is 0–255, never unset.
Reads/clones preserve stored analog FF, and dual-mono FF maps to null. Disabling
never clears sends; display visibility is derived. Constructor and setter checks
are class-specific, not mutable owner context. Original source bytes are unchanged.
Existing historical generic-input and read-only-volume notes are superseded.

Completed Limiter editing: MixerLimiterParameters.amount/attack/release validate
integer 0–255 assignments, with no null/unset or special choices. Bounds are
textual 6.6.3C UI evidence, not newly inferred from byte storage. Invalid edits
are atomic; owned references stay fixed and component/Mixer/Song copies remain
independent. Use display.hex for the current amount; original
source bytes and unrelated unknown controls remain unchanged. This supersedes
earlier read-only Limiter notes; DJ filter, soft clip and OTT editing remain open.

Completed DJ filter editing: MixerDJFilterParameters.type accepts known numeric
codes 0–2; cutoff (DJF) and resonance (RES) accept integers 0–255 with no unset
or special choices. Bounds are user-reported 6.6.3C UI observations. The type
getter retains its EnumValue and resolveType resolves numeric codes, IDs and
canonical labels; unknown stored types remain readable and independently
copyable, but cannot be newly assigned. Invalid edits leave state unchanged.
Owned references remain fixed; component/Mixer/Song copies are independent.
Use display.hex for the current cutoff. Source bytes are unchanged.
This supersedes read-only DJ filter notes; soft clip and OTT editing remain open.

Completed OTT editing: MixerOTTParameters.amount, time and color accept integer
0–255 assignments, without unset or special choices, based on the user's 6.6.3C
UI observations. Invalid edits preserve state; owned references remain fixed and
OTT/Mixer/Song copies remain independent. MixerOTTParameters.display is removed;
use the shared display.hex helper for amount, time and color. The existing main
Use display.hex(mixer.ott.amount) for the current amount. Unknown unrelated fields
and original source bytes are preserved. No time-unit interpretation, schema
layout change or serialization is introduced. This supersedes read-only OTT
notes; soft clip editing and the broader display consistency review remain open.

Completed Mixer soft clipping editing: enableSoftClip() and disableSoftClip()
set true/false explicitly and are idempotent. The softClip getter remains
read-only; constructors continue requiring boolean authoring inputs. Unknown
stored toggle bytes remain immutable and survive unrelated edits and independent
Mixer/Song copies until explicitly replaced by either method. Source bytes and
other settings remain unchanged. Schema evidence defines 00 OFF and 01 ON; no
new fixture, storage interpretation, display API or serialization is introduced.
This supersedes read-only soft clipping notes; the broader display review remains
separate.

Completed ModFX editing: depth, frequency, width and reverbSend accept integers
0–255 with no special choices, based on 6.6.3C textual UI observations. The type
setter accepts only known numeric codes in retained Song schema context: 0–2 for
6.5.0 and 0–3 for 6.6.2. The existing static and instance resolveType APIs remain.
Unknown stored types survive reading, unrelated edits and independent ModFX,
Effects and Song copying, but cannot be newly assigned. Invalid edits are atomic;
owned EQ references remain fixed and their copies independent. Existing display
snapshots derive current controls. Source bytes and schema context are preserved;
no conversion, serialization or new display API is introduced. This supersedes
read-only ModFX notes; Delay/Reverb editing and the display audit remain pending.

Completed Delay editing: timeLeft, timeRight, feedback, width and reverbSend
accept integers 0–255 without unset or special choices, based on the user's
6.6.3C UI observations. Invalid edits leave state unchanged; the owned EQ
reference remains fixed. Delay/Effects/Song copies independently own controls and
EQ bands. Original source bytes and unrelated unknown settings are preserved.
Shared display.hex formats current controls; no time-unit interpretation,
new display API, schema layout change or serialization is introduced. This
supersedes read-only Delay notes; Reverb editing and the display audit remain open.

Completed Reverb editing: roomSize, decay, shimmer, depth, frequency and width
accept integers 0–255 without unset or special choices, based on the user's
6.6.3C UI observations. Invalid edits leave state unchanged; the owned EQ
reference remains fixed. Reverb/Effects/Song copies independently own controls
and EQ bands. Source bytes and unrelated unknown settings remain unchanged.
Existing presentation snapshots derive current values, with DECAY and SHIMMER
remaining separate controls. No physical-unit conversion, new display API,
schema layout change or serialization is introduced. This supersedes read-only
Reverb notes; the broader display consistency review remains separate.

Completed MIDI sync editing: MIDISyncParameters.enableClock()/disableClock()
set the clock explicitly and idempotently without changing transport. The clock
getter remains read-only. Transport assignments require known numeric catalog
codes 0–2 (OFF, TRANSPORT, TRANSPORT+SPP); resolveTransport remains the static
lookup for codes, IDs and labels. Unknown stored clock/transport values survive
unrelated edits and independent component/MIDISettings/Song copies until that
control is explicitly changed. Invalid transport assignments are atomic; owned
sync references stay fixed and source bytes remain unchanged. Existing schema
and fixture evidence is reused; no combined display, serialization or new binary
interpretation is introduced. Other MIDI settings editing remains pending.

Completed MIDI recording editing: noteChannel assignments use the existing
integer 0–16 authoring contract; zero-as-OFF remains inferred and has no added
label. enableVelocity()/disableVelocity() are explicit, idempotent methods;
velocity remains read-only. delayKill accepts known numeric codes 0–3 using the
existing static resolveDelayKill catalog. Stored channel outliers and unknown
velocity/choice codes survive reading, unrelated edits and independent component,
MIDISettings and Song copies until explicitly changed. Invalid assignments are
atomic; owned references and source bytes remain intact. Existing evidence is
reused; no new display, schema layout or serialization is introduced. Other MIDI
settings editing remains pending.

MIDI input is now owned by MIDIInputParameters at midi.input. Constructor inputs
mirror input: {tracks, mode, programChange}, with MIDIInputParametersOptions.
Tracks have exactly fixed own keys 1–8; MIDITrackInputParameters channel and
instrument are editable with limits 0–16 and 0–127. Zero channel remains 00,
not OFF. Mode assignments require known catalog codes; resolveMode moves from
MIDISettings to MIDIInputParameters. Program changes use enableProgramChange()
and disableProgramChange() with a read-only state getter. Old flat public paths
and resolver are removed without aliases. Sync/recording remain in place.
Reads and independent copies preserve stored outliers and unknowns until explicitly
changed. Original bytes and internal flat schema adapters remain unchanged.
This supersedes prior flat/read-only MIDI input contracts.

Completed MIDISettings channel editing: controlMapChannel accepts known numeric
codes 0–17 (OFF, channels 1–16, ALL) using resolveControlMapChannel for label/ID
lookup. songRowCueChannel accepts integers 0–16; its zero-as-OFF interpretation
remains inferred, with no added label. Stored outliers survive reading, unrelated
edits and independent MIDISettings/Song copies until explicitly changed. Invalid
assignments leave state unchanged. Original source bytes and owned components
remain intact. Existing schema/catalog and constructor evidence is reused; no
new display, file layout or serialization behavior is introduced.

Completed MIDIMapping channel/control/range editing. Channel accepts 1–16 or
17 AL (zero is rejected); control accepts CC 0–127 and touch codes 128/129.
Range assignment replaces an independently copied, immutable endpoint pair,
each integer 0–255; reversed and equal endpoints remain valid. Invalid edits
are atomic. Only the edited field is validated: unknown destination bytes and
other stored outliers remain intact, with the original Song owner retained.
Destination interpretation still follows current owner state. Mapping clones
retain that owner; Song clones bind independent mappings to the cloned Song.
Destination changes still use Song.setMIDIMapping and its duplicate checks.
No new display, schema layout or serialization behavior is introduced.


Completed Groove PPQ editing: setPPQ accepts 24/48/96/192 and performs successive
supported transitions atomically. Each increase doubles TIC values, turning
results above 254 into null/unset; each decrease rounds half values to nearest
with ties to even. All sixteen entries are processed; zero and unset are
preserved. Intermediate rounding and overflow are retained. Swing is recomputed,
retained collections reflect edits, same-target calls are no-ops, and copies are independent.
The ppq getter remains read-only. Unknown source selectors survive reading and
cloning, but conversion rejects them; invalid targets also leave state unchanged.
Original source bytes remain unchanged. 6.6.3C evidence directly verifies ordinary
increases through 192, sampled 48-to-24 rounding and sampled 24-to-48 overflow.
Other resolution/firmware behavior is inferred; successive transitions are an
explicit API contract. This supersedes earlier deferred-PPQ-editing notes.


Completed Song.setInstrument(index, instrument): a concrete instrument is copied
independently into a fixed slot 0–127; the installed copy is returned. Modulator
and table owners bind to the copy. Active replacement tables are also copied
into the corresponding separate Song table slot; None leaves that bank slot
unchanged. Those table representations remain independent. Every instrument-group
MIDI mapping for the index becomes null, including unknown parameters and
modulator targets; other groups/slots retain identity and no compaction occurs.
Same-instance, same-type and None replacements invoke cleanup. Reads, clones
and ordinary parameter edits do not. Phrase context refreshes without FX changes.
Invalid inputs reject atomically; source bytes, instrument schema provenance and
EQ references are preserved without file-import normalization or conversion.
TYPE-change and same-type file-load cases are verified by MIDI_REPL_A/B/C; the
broader replacement rule and table-copy behavior are accepted API contracts.
This supersedes the pending instrument-replacement item, without claiming new
device evidence for None/nonzero slots or adding serialization.


## Song Scale slot replacement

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


## Song Groove slot replacement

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


## Song instrument EQ slot replacement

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


## Song Chain slot replacement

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


## Song Phrase slot replacement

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


## Song Table slot replacement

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


## Song row replacement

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


## EQ band editing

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


## Chain row replacement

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
and synthetic boundary checks cover both supported firmware layouts. This does
not settle the broader Song-level Chain/Phrase representation review. Include
setRow in the pending API symmetry review.


## Phrase row replacement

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
plus synthetic outlier checks, cover both firmware layouts. Include this method
in the pending symmetry review; broader Chain/Phrase API review remains separate.


## Table row replacement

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
and synthetic outlier checks cover these contracts. Include this API in the
pending symmetry review; no new device behavior or schema changes are claimed.


## Named row FX properties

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


## Song EQ authoring inputs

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

## Next review: Scale interval storage units

After reader `9e7fe1e` / canonical `c391927`, generic display snapshot cleanup
is complete. The next bounded API/storage cleanup is ScaleInterval.offsetHundredths.
The public writable offset is already a number of semitones in hundredth increments;
0.25 and its read-only offsetHundredths value 25 describe the same setting.
The latter is explicitly documented as the integer storage representation.

Approved recommendation (now implemented): remove public offsetHundredths without an
alias, retain offset and offsetDisplay, and calculate integer hundredths only in
internal validation, projection and formatting. Keep the schema's signed integer
field unchanged. Preserve stored outliers through reads, enable/disable actions,
copy constructors and cloning. Authoring still accepts only -24 through +24 in
0.01 steps. Update regressions to inspect the internal projection when proving
storage preservation, and public offset when testing consumer behavior. Existing
Scale fixtures and synthetic signed-boundary checks are sufficient.

The TUNE cleanup is complete: Scale.tune and Scale.tuneDisplay replace the
previous tuning names, including the constructor input. The stored float offset
is private. Copies use it directly: an offset such as 1e-20 must survive even
when adding it to 440 rounds to 440. Internal projections retain schema values;
there are no public legacy aliases.

No runtime API change is made by this review. After this storage-unit decision,
continue construction/validation consistency, then the scheduled error-contract
review and final documentation consolidation. Fixed nested collection replacement
remains optional review, not an automatically missing setter.

## Scale interval storage-unit cleanup completed

ScaleInterval.offsetHundredths is removed from the public API without an alias.
Use offset in semitones and offsetDisplay for signed decimal UI text. Conversion
to integer hundredths is internal to validation, fixture projection and formatting.
The schema remains unchanged. Reads, enable/disable actions and independent copies
preserve stored outliers; fresh authoring/setters retain -24 through +24 limits
and 0.01 precision. Existing fixture and signed-boundary regressions cover standalone
and Song-embedded Scales. The subsequent TUNE cleanup keeps the stored offset internal; use Scale.tune and Scale.tuneDisplay.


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
