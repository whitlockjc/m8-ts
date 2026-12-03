# Prioritized API cleanup backlog

Current status (2026-11-20): [Song editing coverage audit](song-editing-audit.md).
The constructor, symmetry, storage/display and error-contract follow-ups are
complete. The agreed documentation review and coverage/status reconciliation
are complete. The dated inventory and
completion records below retain historical proposals and former API spellings;
they are not a current consumer guide or an outstanding-work list.

Updated 2026-11-05 after separating Hypersynth authoring from hydration. No automatic
contract changes are authorized by an item being listed here. Preserve existing
fixtures, regressions, raw bytes and known-versus-unknown distinctions.

1. **Completed: Instrument EQ-index contract.** The getter returns number or null;
   stored codes 129–255 remain numeric when read/copied, and 128 decodes as null.
   Constructor options and setters accept only 0–127 or null. Plain options do
   not gain the preservation privileges of an existing instance. Unknown codes
   survive unrelated edits and parent Song copies. No writer is introduced.
2. **Completed: constructor/hydration input review (original scope below).** Some complete `*Options` inputs are
   still derived from internal snapshots. Preserve their useful public names,
   then review explicit authoring inputs/defaults independently of lossless
   hydration. Do not turn unknown-value read preservation into permission to
   author invalid enum values. Modulator constructors remain public and their
   input types remain necessary; changing visibility requires a separate decision.
3. **Completed: private package boundary.** Root-only exports, an explicit
   runtime/declaration file allowlist, build-on-prepack, and isolated installed-
   tarball tests now cover CommonJS, ESM, TypeScript NodeNext declarations and
   unsupported subpath rejection. Kaitai remains a normal dependency. The package
   stays private; no publication or new public subpaths were introduced.
4. **Completed: documentation organization and prose pass (original scope below).** Reorganize around domain classes
   after API review, keeping named input/result links. Legacy APIs are no longer
   public, so no compatibility category is needed. Review remaining historical
   README sections, stale editing coverage and constructor verbosity. Keep all
   current exports represented and retain per-page size/element budgets.

The multi-slice Song/Instrument checkpoint was committed before these follow-ups. No file-writing,
new firmware support, defaults for other resources, or broad API mutation behavior
is introduced by export cleanup.

Completed: Hypersynth construction now accepts a bank plus selected index;
internal hydration, copy construction and cloning preserve stored mismatches,
unknown values and reserved bits. A/B/C fixtures and authoring/hydration boundary
regressions cover both layouts. HypersynthCurrentChord is no longer public.

The [authoring-input and terminology audit](authoring-input-audit.md) records the
remaining storage-shaped sequencing boundaries. EQ gain/display, Groove swing,
Mixer/Effects/MIDI and whole-Instrument constructor reviews are complete.
ChordInterval/ChordOptions now use six value/enabled inputs; mask hydration is
internal. Address the listed contracts in separate reviewed slices.

Completed first follow-up: SongOptions.scales accepts 16 Scale/ScaleOptions inputs;
internal SongState retains parsed Scale storage. Indexed JavaScript errors,
independent ownership, hidden bits and tuning precision are regression-tested.
Completed next slice: Song-row tracks own chain and bookmark state under fixed keys 1–8; masks remain internal.

Completed naming follow-up: Note is now ScaleInterval, and all named public
constructor inputs use Options. Requiredness, defaults and numeric meanings are
unchanged. HSVValues remains a conversion/result shape. EQ authoring versus derived gain/display inputs is now complete; Groove inputs have since been cleaned up; see the completion note below.

## Completed follow-up: explicit enable/disable actions

Implemented and approved 2026-11-05 for the SongRowTrack checkpoint.
Prefer explicit, idempotent enable/disable methods for enablement operations,
including operations previously expressed by positional boolean arguments:
`SongRowTrack.enableBookmark()` and `disableBookmark()`.
Keep `SongRow.bookmarkColor` as the separate existing color contract.

Implemented scope and future applications:

- SongRow bookmark actions and parallel arrays are retired. SongRow.tracks[1–8]
  owns SongRowTrack objects with chain editing and paired bookmark actions.
  SongRow.bookmarkColor is the validated row-color setter; 00 clears it.
- ScaleInterval.enabled and ChordInterval.enabled: provide enable()/disable()
  actions while retaining readable boolean state.
- Instrument.transpose: this is follow-transpose enablement.
  enableTranspose()/disableTranspose() provide explicit actions; NONE rejects
  them at runtime and the TypeScript this constraint excludes NONE.
  Song, ChainRow and TableRow numeric transpose amounts are outside this scope.
- During their editing reviews, apply the convention to Mixer softClip and MIDI
  sync-in/out clock, recording velocity and programChange enablement. Their
  current stored-value adapters are not authorization to add editing now.

Named boolean constructor options remain useful declarative state. Boolean
getters, display.boolean formatting, enum choices and internal hydration fields
are not automatically action-method candidates. Existing validated boolean
property setters remain alongside the action methods. State-inverting toggles
are not substitutes for idempotent enable/disable actions.

Preserve validation, owner restrictions, unknown stored values and independent
cloning. Regressions cover repeated enable/disable calls, invalid indices,
unsupported instruments, and preservation of unrelated cells and source bytes.
Public declarations, examples and generated documentation are updated together.

Precedent: the [DOM standard's DOMTokenList](https://dom.spec.whatwg.org/#interface-domtokenlist)
provides explicit add/remove actions as well as toggle(token, force). This
illustrates both styles; explicit enable/disable names are our readability
convention, not a universal JavaScript/TypeScript language requirement.

Completed EQ input follow-up: EQBandOptions uses numeric type/mode/frequency/gain/q;
EQOptions owns three independent bands. Derived gainHundredths/display are not
constructor inputs. Internal hydration and clones preserve unknown enum codes.
Storage numeric limits remain distinct from unverified UI editing limits. Decimal gain editing now enforces -40 through 40 independently of storage; other setters remain deferred. Remaining nested Song/Mixer/Effects input redesign is separate.

## Planned follow-up: API/storage separation audit

Requested 2026-11-05. Audit public constructors, properties and generated docs for
storage units, packed fields, duplicate derived values and formatting containers.
A setting should have one convenient public representation; masks, encoded units,
reserved bytes and reconstruction details belong to internal hydration/writing.
Enum labels should come from EnumValue, generic formatting from display helpers,
and only distinct domain-specific formatting from descriptive getters.

Review remaining Scale offsetHundredths, Groove swing inputs, snapshot-shaped
Mixer/Effects/MIDI inputs and existing display containers. Do not automatically
remove useful properties or change units: distinguish observed UI meaning,
API contract, storage representation and preservation requirements first. Keep
reads/clones lossless, setters validated and source bytes original. Propose each
change as its own reviewable slice. EQBand now provides decimal gain alone;
public display and gainHundredths are removed without changing the stored format.

## Priority: authoring-limits audit before further editing APIs

The first-pass audit is recorded in m8-lib's
`docs/research/AUTHORING_LIMITS_AUDIT.md`. Generated validation is a storage-bound
baseline, not proof of UI limits. Scale tuning/offset bounds and EQ frequency/Q/gain bounds are now corrected.
Next range-review priorities: sequencing/chord scalars, instrument and modulator
scalars, Groove settings, then remaining Mixer/Effects/MIDI inputs. Reproducing
UI gesture increments is separate from enforcing authoring bounds.
Retain already-reviewed tempo, MIDI, enum and structural rules. FX raw byte access
is a separate intentional contract. Each new authoring bound must have evidence;
reads/clones must preserve values outside it. The first correction restricts EQ
gain authoring to -40 through 40 while preserving all stored signed hundredths.

Scale interval authoring correction completed: constructors and offset setters
now enforce -24 through +24 semitones from manual page 28. Internal hydration and
copy construction preserve out-of-range stored offsets, including while changing
enablement. Reference tuning authoring now enforces user-confirmed 420–460 Hz at 0.01 Hz precision (6.6.3C); interval UI adjustment increments remain open.

Scale tuning authoring accepts 420–460 Hz in 0.01 Hz increments, based on the
user’s 6.6.3C Scale View observation. Reads, copy construction and clones retain
original stored float precision and out-of-authoring values. Invalid tuning
assignments are atomic; unrelated edits do not normalize stored tuning.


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


Sampler SLICE authoring now accepts 0–128; reads and clones preserve the full
stored byte. `sliceLabel` supplies `(128)`-style decimal labels separately from
hexadecimal value formatting, and returns null for unverified stored outliers.
DETUNE (PLAY 00), START and LOOP were user-confirmed as 00–FF on 6.6.3C.
Song-wide TRANSPOSE was also confirmed as 00–FF, requiring no range change.


FM operator ratio/ratioFine authoring is now 0–99 decimal; hydration and copies
preserve the full byte representation. Other operator edits do not normalize
stored outliers. The canonical authoring-limits audit also records the recent
00–FF observations for Sampler LENGTH/DEGRADE/STEPS/BPM, shared controls checked
on Sampler, Wavsynth SIZE/MULT/WARP/MIRROR, Macrosynth TIMBRE/COLOR/DEGRADE, and
FM LEVEL/FEEDBACK. FM modulation amounts and Hypersynth numeric ranges remain
pending; no new bounds are inferred for them.


TRACKING LOW and HIGH (`TrackingParameters.lowestValue` and `highestValue`)
accept integers 0–127 through constructor options and setters, based on the
user’s 6.6.3C UI check. Invalid writes throw `M8ValidationError` without changing
state. Reads, parameter/modulator copies, and Instrument/Song clones preserve
stored endpoints above 127. Editing one endpoint does not normalize the other;
source and amount edits also leave endpoints intact. No LOW/HIGH ordering rule
was observed or added. Existing parameter instances can be copied losslessly;
plain numeric options must satisfy authoring bounds.

The canonical authoring-limits audit now records 00–FF for FM MOD1–MOD4,
Hypersynth SHIFT/SWARM/WIDTH/SUBOSC, all six modulator AMOUNT controls,
AHD/ADSR/DRUM/TRIG envelope numeric controls and LFO FREQ. Their existing byte
validation remains unchanged. These observations do not change FX arguments.


Completed Groove input cleanup: `GrooveOptions` contains only sixteen TIC `steps`
and a supported numeric `Ppq`; swing is computed internally with the existing
fixture-verified formula. `SongOptions.grooves` accepts 32 options or instances.
Inputs reject derived swing and unsupported PPQ authoring. Read/copy hydration
retains unknown selector bytes privately, including parent Song copies, while
public ppq stays undefined. Fixed read-only collections and independent clones
are retained. Step editing is now available through setStep (see below); file writing remains deferred.


Completed Mixer constructor/hydration split: MixerOptions contains settings and
EQ inputs only. Display/visibility are derived; numeric ott remains intact.
Reading, copy construction and cloning preserve unknown choices, hidden sends
and EQ outliers. SongOptions accepts MixerOptions or a Mixer instance. No Mixer
setters, defaults or newly inferred UI authoring limits are introduced. Effects constructors have since been cleaned up; continue with MIDI inputs as a
separate review.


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


Completed MIDISettings constructor cleanup: MIDISettingsOptions and owned
MIDISyncParameters, MIDIRecordingParameters and MIDITrackInputParameters with
matching Options inputs. Track input uses exactly keys 1–8. Static resolvers
serve the fixed catalogs; numeric inputs require known choices and toggles
require booleans. Channels accept 0–16 and track instrument indices 0–127;
recording/cue OFF-to-zero remains inferred, explicitly documented, and has no
new display label. Reads and copies preserve stored outliers. MIDIMapping
construction is completed in the following entry. The cross-API parameters access-path
follow-up remains pending; no extra song.midiSettings.parameters layer is introduced.


Completed MIDI mapping construction (2026-11-09): explicit numeric options,
Song-owned context, atomic fixed-slot installation/clearing, context-sensitive
resolvers, and lossless clones. No generic display or caller-authored enum/raw
records; channel/control expose named values. Reversed/equal ranges are valid.
The next constructor follow-up is whole Instrument inputs except Hypersynth.
The cross-object parameters-access review remains pending.


### Follow-up: instrument type changes clear targeted MIDI mappings

User reports that changing instrument 00 from Wavsynth clears its I00:SIZE
mapping in M8 (6.6.3C review). This is text UI evidence, not a new binary pair.
When adding Song instrument replacement/type-change APIs, mapping invalidation
belongs in the atomic edit, not in the writer or label getter. Verify affected
mapping scope, multiple mappings, modulator mappings, None transitions and
same-type replacement before implementation. Do not generalize to ordinary
parameter/play-mode/modulator edits or clear other slots/global/EQ mappings.
Reads and clones must not silently clean up mappings. Canonical evidence and
open checks are recorded in m8-lib/docs/research/RESEARCH_BACKLOG.md.


Completed first whole-Instrument constructor slice: SamplerOptions now extends
explicit AudioInstrumentOptions/InstrumentOptions. Numeric options or component
instances replace legacy enum/display inputs. InstrumentModulatorOptions uses a
concrete Parameters instance to choose type; all four slots and the table are
copied and rebound to the new Sampler. Raw hydration/clone paths preserve
outliers; new fields remain strictly validated. Next apply the pattern to the
remaining instrument types, including Hypersynth's shared fields. No instrument
replacement or type-change invalidation has been implemented.


Completed Wavsynth constructor alignment with Sampler: explicit shared inputs,
receiver-aware filter/destination validation, independent ownership, numeric
Song inputs, and separate lossless hydration/copies. Macrosynth is now complete; other
instrument constructor and parameter-access follow-ups remain open.


Completed Macrosynth constructor cleanup using the shared instrument authoring
path: explicit numeric options, receiving-context validation, independent
ownership, and lossless hydration/cloning. FMSynth constructor cleanup is now complete;
instrument replacement and parameter-access review remain separate follow-ups.


Completed FMSynth constructor alignment: explicit numeric inputs or independently
copied FM parameters, all four operators and modulation values retained, shared
component ownership and receiving-context validation. Unknown stored values stay
lossless on hydration/copies. External constructor review is now complete.


Completed External constructor alignment: explicit shared authoring inputs,
independent named custom CCs and components, owner-aware modulation/table context,
and lossless hydration/copies. MIDI Out is now complete; instrument replacement and
parameter-access design remain separate follow-ups.


Completed MIDI Out constructor alignment: explicit common inputs without audio
components, ten independent named custom CCs with nullable controller numbers,
owner-aware modulators/tables and lossless hydration/cloning. None construction is now complete;
next align Hypersynth shared fields while retaining version-aware parameters.


Completed None constructor cleanup: explicit required name-only options,
read-only unsupported components, strict authoring and separate lossless
hydration/copies. Original bytes are retained without inventing a binary default.
Hypersynth shared-field alignment is now complete.


Completed Hypersynth shared constructor alignment: explicit AudioInstrumentOptions,
version-aware parameter instances, strict shared authoring and independently owned
chord/modulator/table contexts. Lossless records and layout remain intact. This
completes the whole-Instrument constructor sequence. Revisit the remaining API
consistency and `.parameters` access-path review before extending editing APIs.


## Next review: sequencing constructor contracts

The Instrument sequence is committed. The next narrow proposal is Phrase and
PhraseRow: numeric note authoring with derived labels, a static note resolver,
explicit stored-state hydration and independent copies. Preserve current note
sentinels and the approved FX context contract; no new editing setters yet.
TableRow explicit inputs and Chain/ChainRow named options follow as separate
slices. See the sequencing section of authoring-input-audit.md for exact scope,
evidence and validation. Phrase/PhraseRow is now implemented; TableRow and Chain remain proposals.
The `.parameters` access-path review remains after constructor consistency;
package distribution and the final prose/organization pass remain later work.


Completed Phrase/PhraseRow constructor cleanup and generated API documentation:
numeric note inputs, derived named values/static resolver, independent copies,
lossless stored outliers and Song context rebinding. No FX contract or new editing
setter changes. TableRow explicit inputs are the next constructor slice, followed
by Chain/ChainRow. The earlier sequencing proposal is now implemented for Phrase.

TableRow constructor cleanup is complete: explicit TableRowOptions, strict fresh
options, independent existing-row copies, and lossless stored-volume preservation.
FX context/selection contracts remain unchanged. Next: Chain/ChainRow inputs.

Chain/ChainRow constructor cleanup is complete: explicit ChainOptions and
ChainRowOptions, strict numeric authoring, fixed owned rows, explicit independent
clones, and separate internal hydration. Sequencing constructor cleanup is complete;
next review is the recorded .parameters nesting rationale, without changes yet.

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

## PhraseRow editing completion

Validated numeric note assignment and nullable instrument/volume setters are
implemented. Immutable named note getters, unknown-value preservation during
unrelated edits/copies, fixed collections, and dynamic conservative FX context
are retained. FX command/argument editing and source bytes are unchanged.

## Scheduled follow-up: API-wide error-handling consistency

Perform this review **after the entire API is ready for review**, before the final
documentation polish. This is a recorded follow-up, not authorization to redesign
errors during the current slice. Audit constructors, setters, resolvers, helpers,
collection/slot operations, readers and owner/version-dependent operations for:

- Consistent error classes and stable codes, including the intended boundary
  between M8ValidationError, M8ReadError and native errors for protected objects.
- Useful field/index paths and expected-value descriptions; consistent handling
  of types, bounds, known enum options, null/unset and unknown stored values.
- Owner/schema mismatch diagnostics, nested-error propagation and retained causes.
- Atomic failure behavior and unchanged state after rejected edits.
- Matching JavaScript runtime and TypeScript contracts, with actionable examples.

Document deliberate differences and regression-test the agreed contract. Avoid
requiring consumers to parse human-readable messages. Keep read/clone preservation
separate from strict authoring validation.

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

## OTT consolidation and related-configuration audit

Mixer.ott now owns amount/time/color in MixerOTTParameters. Removed ottDetails
and the numeric ott input; options and copies use the complete owned component.
All three fields remain read-only; editing and UI-limit review remain deferred.

Reviewed the exported model declarations and constructors for additional scalar
controls paired with sibling *Details configuration records. No other public
case was found. Limiter already owns amount/attack/release; DJ filter owns its
controls; ModFX, Delay and Reverb expose their complete control sets directly.
MIDI sync/recording/track-input groups and instrument/modulator parameter classes
are already owned components. Instrument/modulator amounts and destinations
remain intentional common fields beside variant-specific parameters, rather than
storage-driven *Details splits. No broader redesign is included here.

The old ott/ottDetails split remains only in internal schema-shaped adapters,
validation bindings and their regression tests. It represents two stored regions
and is not exported as the public model. Mixer/input display snapshots and OTT formatting snapshots have since been
removed. Use display.hex; only Effects formatting remains deferred.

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
owned EQ assignments install independent copies. Existing display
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

## Follow-up: API read/write symmetry review (2026-11-16)

During the API-wide consistency pass, review property getters/setters, indexed
reads with owner set/clear methods, and boolean getters with enable/disable
methods. Include Song instruments/MIDI mappings and all other fixed owned
collections. Distinguish editing an installed object from replacing an owned
slot; assess discoverability, validation, copying, ownership, cross-object side
effects and consistent naming from both JavaScript and TypeScript consumption.
Compare the current explicit methods with numeric property accessors, Proxy-based
indexed assignment and dedicated collection APIs. TypeScript index signatures
alone cannot enforce runtime validation. Do not select an implementation merely
for syntactic symmetry, or relax fixed-size/type/atomicity guarantees.

The user accepts the current indexed-read / explicit-owner-method approach for
now. This follow-up does not authorize API changes or redundant getter methods.
Keep existing enable/disable contracts until reviewed. Coordinate with the
API-wide error-handling review after the API is ready for review.


Completed: Song Scale slot replacement uses `setScale(index, scale)` with
fixed-bank ownership, independent copying, atomic validation and lossless stored
values. Include it alongside `setInstrument` in the pending read/write symmetry
review; indexed assignment remains unsupported. No writer is introduced.


Completed Song Groove slot replacement: `setGroove(index, groove)` validates
slots 0–31, returns an independently owned copy and preserves unknown PPQ without
conversion. Invalid inputs reject atomically; selection stays unchanged. Include
this explicit replacement method in the recorded read/write symmetry review.


Completed Song instrument EQ slot replacement: `setEQ(index, eq)` validates
slots 0–127 and independently copies three bands, retaining stored outliers and
unknown enum codes. References, mappings and global EQs remain unchanged.
Include this replacement method in the pending API read/write symmetry review.


Completed Song Chain slot replacement: `setChain(index, chain)` validates slots
0–254 and independently copies all sixteen rows without normalizing stored values.
Song-row references and Phrase definitions remain unchanged. Include this method
in the pending API read/write symmetry review.

The Song MIDI mapping bank now uses an explicit public declaration with an internal
runtime getter, matching the other fixed banks. This avoids repeated inline tuple
expansion in TypeDoc and keeps the Song page within its existing size budget;
its read-only collection and ownership behavior are unchanged.


Completed Song Phrase replacement: `setPhrase(index, phrase)` validates slots
0–254, copies rows/FX losslessly and binds destination instrument context.
Chain references remain unchanged. Include it in the read/write symmetry review.


## Completed review: Song-level Chains and Phrases

Retain shared Song Chain/Phrase definition banks, numeric-or-null `chain` and
`phrase` references, and explicit bank access after checking for null. No
navigation helpers or chainIndex/phraseIndex renames are needed.

Editing an installed definition affects every location referencing its slot.
`setChain` and `setPhrase` install independent copies without importing or
remapping referenced resources. Copied Phrase FX use the destination Song's
instruments. Existing fixed-bank, lossless-copy and preservation contracts remain
unchanged. This review is complete without code or schema changes. The separate row/step addressing decision below is also complete; broader API
symmetry is next.


Completed Song Table replacement: `setTable(index, table)` validates slots 0–255,
copies rows/FX losslessly and discards source default instrument context. Context
must be explicit per FX resolution/display call. Instrument-owned tables remain
separate; no synchronization is introduced. Include setTable in the pending
read/write symmetry review.


Completed Song row replacement: `setRow(index, row)` validates slots 0–255 and
copies all eight tracks, chain references and bookmarks independently. Row-color
support must match the destination row (null versus supported, even code 00);
incompatible replacement rejects in both directions without conversion. Unknown
stored colors survive copying. Include setRow in the read/write symmetry review.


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


## Completed: named row FX properties

Direct fx1/fx2/fx3 properties, copied replacement setters, named constructor inputs
and FXSlot container selectors are implemented. Broader symmetry review remains open.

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

## Decision: retain chain and phrase reference names

Keep `SongRowTrack.chain` and `ChainRow.phrase`, including their numeric-or-null
contracts. The user considers their index-reference meaning familiar M8
terminology; renaming them to chainIndex/phraseIndex is not approved.

## Completed review: hexadecimal row and step addressing

Retain current numeric indices 0–15, fixed array collections and numeric method
arguments. No A–F aliases, named-key collections, string selectors or API renames
are introduced. Hexadecimal literals such as rows[0xA] already select the same
position as rows[10]; display.hex(index, 1) provides M8 row labels when rendering.

The manual describes a Chain as a playlist containing up to sixteen rows of
Phrase references. Keep Chain.rows/ChainRow: each row contains a Phrase reference
and transpose, not its own Phrase definition. Current Phrase/Table names also
remain unchanged; the terminology discussion does not authorize renaming them.
The user elected no API changes, closing this review. Ordering, fixed counts,
cloning and destination context remain unchanged. Next: cross-cutting API symmetry.

## Interval enablement symmetry

ScaleInterval.enabled and ChordInterval.enabled are read-only boolean getters.
Use enable() and disable() for changes; repeated calls retain the requested state.
Scale offsets and chord interval values are unchanged by either action. Chord
changes still synchronize the selected chord through its existing owner callback.
Constructor options continue to accept validated boolean enabled inputs. Reads and
clones retain original enablement and stored values independently, including
out-of-authoring-range Scale offsets and unmodeled mask bits.

Direct assignment is rejected by TypeScript and throws TypeError in strict-mode
JavaScript, consistently with other read-only properties. No boolean setter is
retained. This completes this boolean symmetry slice; other symmetry reviews
remain open.

## Stable fixed collections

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

## Global EQ assignment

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

## Effects display decision ready for review

The post-cleanup [public display audit](display-api-review.md#post-cleanup-public-api-audit-and-effects-decision)
found only ModFX/Delay/Reverb generic snapshots remaining. Recommend numeric
controls plus shared hex formatting and renderer-composed pairs, with existing
EnumValue labels for ModFX type. Dedicated domain formatting remains intact.
This recommendation is now implemented; no new fixtures were needed.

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


## Error-contract review ready

See [the error-contract review](error-contract-review.md) for observed probes,
source findings and proposed sequencing. Start with explicit reader byte-input
validation, then copy authenticity and nested path/cause consistency. Retain
native fixed-collection mutation semantics and existing read error categories.
No runtime changes are implemented by this review; hardware fixtures are not
needed for the first slice.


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


Structured validation paths and nested causes are implemented. See the
[contract](contracts.md#validation-paths-and-causes).
Remaining error-contract review: adapter failure classification and final
public-contract consistency; no new hardware fixtures are needed.


Reader adaptation error classification is complete. See the reader contract and
error-contract review for synthetic float probes, preserved causes and the
schema/domain distinction. Next: metadata validation and display-width policy
(review separately before choosing new bounds), then final error consistency.


Metadata validation and display-width error handling are complete. See the
[contract](contracts.md#metadata-and-schema-versions) for capture-once
inputs, shared byte branding, registry-derived compatibility and runtime-width
errors. The next follow-up is the final public error-contract consistency review.


### Final error-contract review: follow-ups

The [final consistency review](error-contract-final-review.md) is complete as an
audit. Replacement exception propagation is implemented; the remaining priorities
are recorded below; all three concrete items are now implemented:

1. Completed: preserve nested validation causes and propagate unrelated caller
   exceptions unchanged through replacement methods and Song EQ/Scale input copying.
   See [replacement exception propagation](contracts.md#copying-and-replacement).
2. Completed: enum-setter and nested-constructor path rebasing, explicit method
   argument contexts and related resolver/container diagnostics. See the
   [public path contract](contracts.md#validation-paths-and-causes).
3. Completed: capture diagnostic paths once and validate public error-constructor
   fields, codes and options. Invalid diagnostic inputs use native TypeError;
   arbitrary causes and caller exceptions are preserved. See the
   [constructor contract](contracts.md#diagnostic-constructors-and-formatting-errors).

Use existing fixtures and exact context/path/cause/atomicity assertions. No new
device fixtures are needed. Earlier completion notes describe implemented slices,
not exhaustive coverage of every error path.
