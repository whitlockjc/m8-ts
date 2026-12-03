# Behavioral Contracts Before Consolidation

Historical audit record preserved from reader commit 5c7a2ed. This records the
sequence of API decisions, including superseded statements and fixture evidence.
Use [Behavioral Contracts](../contracts.md) for the current consumer contract.



## Values and Validation

Public constructors and implemented setters validate at runtime. TypeScript
checks complement runtime checks; JavaScript callers receive the same validation.
{@link M8ValidationError} exposes `code`, `path` and `expected`. An invalid edit
leaves the previous state intact. {@link M8ReadError} reports file-reading failures.
A structurally parsed file that the domain API cannot represent produces
M8ReadError with INVALID_FILE, retaining its validation cause. `expected` describes
the correction in human-readable text; it is not a machine-readable constraint
object. Do not parse it to obtain bounds or increments.

Generic formatting belongs to the shared display module: hex, decimal and boolean.
Domain-specific getters follow `{parameter}Display` when units, visibility,
sentinels or context add meaning; not every numeric field needs a getter.
Scale.tuneDisplay and ScaleInterval.enabledDisplay / ScaleInterval.offsetDisplay remain.
Color exposes numeric RGB channels and a frozen derived hsv snapshot; setHSV({h, s, v}) validates all three byte channels before atomically replacing RGB. Quantized HSV need not retain the input triple. Format individual channels with display.hex. Internal adapters retain their regression-tested snapshot shapes.

Fresh constructor options reject undeclared own fields, including non-enumerable
and symbol properties. Storage snapshots and metadata are not authoring options.
Pass source provenance separately where the constructor supports it. Existing
instances use explicit copy paths that preserve stored outliers; spreading an
instance into a plain record does not grant those preservation privileges.
Table/TableRow use explicit options and copy signatures, as Phrase/PhraseRow do.

Defaults are supported on Scale and ScaleInterval only. Color requires all three RGB
components. Other complete resources require their documented authoring options or genuine
instances. Defaults and stored-byte hydration are separate contracts.

Units belong to each property, not its formatting. For example, ScaleInterval.offset is
in semitones; integer hundredths are an internal storage representation. FX
arguments stay numeric. Named command and parameter choices expose labels.

## Copy Input Authenticity

Copy constructors accept genuine domain instances whose matching construction
completed successfully. A matching prototype, copied property descriptors or
an instanceof result alone is insufficient. Prototype lookalikes and proxies
around instances throw M8ValidationError before their private state is read.
Nested copy inputs follow the same rule. Clone methods also reject forged or
incompatible receivers with M8ValidationError.

Genuine supported subclasses retain the existing copy behavior; this does not
promise to preserve a subclass's extra fields or return its exact subclass type.
Valid copies retain unknown stored codes, outliers, exact tuning offsets and
existing provenance rules. Rejected replacements leave the destination unchanged.
Caller-supplied getter exceptions are not broadly caught and relabeled as input
validation errors. Fixed-collection JavaScript mutation behavior is unchanged.

## Reader Inputs and Failures

All six byte entry points require an actual Uint8Array (Node Buffer is accepted).
Wrong types throw M8ValidationError at the called function's input path, such as
readScale.input. Arrays, strings and raw ArrayBuffer objects are not coerced.
Use new Uint8Array(buffer) explicitly when starting from an ArrayBuffer.

Malformed or truncated byte content throws M8ReadError with INVALID_FILE and
an underlying cause. Unreadable detached buffers are also INVALID_FILE. Header
routing retains its existing unsupported-format, ambiguous-format, trailing-byte
and wrong-file-kind codes. Domain adaptation failures use INVALID_FILE with their validation cause;
unsupported Instrument tags use UNSUPPORTED_FORMAT. A valid argument type does not guarantee a valid M8 file.

Readers accept real byte views from another realm, copy only the supplied view,
and retain independent original bytes. Proxies and forged byte-array objects
are not accepted. No file conversion or unknown-value normalization is added.

## Fixed Collections and Ownership

Schema-defined collection lengths appear as read-only tuples in TypeScript.
Collections prevent direct element assignment and resizing; retained collection
references reflect owner-mediated replacements. Members of those arrays can be editable domain
objects: a fixed Scale interval collection still permits editing individual ScaleIntervals.
Dynamic array indexes can be out of range; callers must validate user-supplied
indexes. Do not assume a tuple makes arbitrary indexes safe.

Domain classes, including Song, sequencing, Instruments, Mixer/Effects/EQ, MIDI,
Scale and Theme components, provide independent clone methods. An independently
cloned modulator or MIDI mapping retains its owner context; cloning an entire
Instrument or Song binds the cloned children to the new owner. Constructor inputs are copied. Do not use object
spread, structuredClone or prototype copying as a substitute for domain cloning;
those operations do not preserve private state and class behavior.

Frozen property descriptors prevent changing the object shape. They do not
prevent the documented accessors from editing private state. These objects are
not semantically immutable merely because Object.isFrozen returns true.

## Metadata and Versions

{@link FileMetadata} distinguishes file schema version from firmware provenance.
compatibleFirmware lists registered compatible firmware targets, not the exact
firmware used to create the file. The reader supports the registered 6.5.x and
6.6.x layouts with committed evidence; it does not convert versions.

New Scales have no source bytes or original schema version. Embedded resources
have no invented standalone file header. {@link FileSource.bytes} is a defensive
copy of original input, never the edited output. Cloning a loaded Scale retains
that provenance; `new Scale(existingScale)` deliberately does not.

## Readable Objects Versus Low-Level Parsing

Use {@link readM8} or a typed reader for domain objects. Use {@link parseM8} only
when schema-level records and original bytes are specifically needed. Low-level
records are not a validated editing or writing API. Legacy snapshots are internal.


Common Instrument properties and shared filter/amplifier/mixer settings now
support validated editing and independent cloning. Sampler, Wavsynth, Macrosynth and FMSynth parameters also support validated editing. Hypersynth parameters support version-aware shape and owned editable Chord/ChordInterval objects, with fixed collections and current-chord synchronization. External parameters and four owned CustomCC entries also support validated editing and independent cloning. MIDI Out parameters and ten named CustomCC objects also support validated editing and independent cloning; tables support validated editing. Modulators support validated editing. See [Instrument editing](../instrument-guide.md).

Instrument provenance uses {@link InstrumentMetadata}: only the instrument schema
version and original record bytes, including unknown bytes. It applies equally to
standalone and Song-embedded instruments. Constructors do not accept metadata;
readers attach it internally and clone preserves it. Instrument source excludes
the standalone header and table. New instruments have empty metadata.

## Resolving a Schema Version

{@link findSchemaVersion} accepts an exact numeric firmware version or a minor
range and a file kind. It consults the same generated registry used by the parser.
Exact versions resolve through their registered minor range; this is a schema
mapping, not evidence that every patch was tested. No nearest-version fallback,
conversion, or change to a reader's header-based routing occurs.

```js
const {findSchemaVersion} = require('./dist/src');
const instrumentSchema = findSchemaVersion('6.5.2', 'instrument'); // 6.0.1
const songSchema = findSchemaVersion('6.6.x', 'song'); // 6.6.2
```

The supported selector forms are `major.minor.patch` and `major.minor.x`.
Letter suffixes, leading zeros, whitespace, `6.x`, `latest` and unsupported
minor ranges throw M8ValidationError. The error path identifies m8Version or
kind, and expected explains the accepted input. kind means instrument, song,
scale or theme, not an instrument subtype. Target selection for writing remains
separate; this helper only returns a schema version string.


## FX Storage and Context

FX.command and FX.value are numeric bytes. FX.commandDisplay interprets names
with optional active Instrument context. Phrase.resolveFX and Table.resolveFX
provide detailed results using container context.
Resolution explicitly distinguishes resolved, requires_instrument and unrecognized.
There is no null override, persistent FX owner or read-time command label cache.
See [Table and FX editing](../table-guide.md) for inference limits,
validation and independent copies. Internal adapters retain their snapshot shapes;
use the domain containers for current context-sensitive resolution.


FX validity means integer command/argument bytes in 00–FF, independently of
context. Unrecognized catalog entries and requires_instrument resolution results
are not validation failures. Phrase.fxCommandDisplay and Table.fxCommandDisplay render only the
command name or ---, delegating to FX.commandDisplay. Format the argument
separately with display.hex(fx.value). Display cannot distinguish
an unresolved command from FF unset; resolveFX and the command byte can. The
FX_CTX_A/B/C fixtures prove preservation when names disappear, not playback
semantics. Transient device label caching is not emulated; writing remains deferred.


FX.resolveCommand(name, instrument?) performs static exact-label/canonical-ID lookup.
FX.setCommand(name, instrument?) selects a command atomically without editing the
argument. Both use the actual Instrument and its current modulator slots; no
instrument is retained. Missing context, unknown/ambiguous names and invalid
arguments throw M8ValidationError. Numeric command assignment continues to accept
all bytes independently of name availability. See [FX editing](../table-guide.md).

Reviewed editable named controls use static resolveParameter methods for fixed
catalogs and owner-aware instance resolvers when interpretation requires context.
Lookup never edits; assign the returned numeric value through the existing setter.
See the [resolver contract](../instrument-guide.md#resolving-named-values-before-editing).

## Enum Consistency Checkpoint

Reviewed editable enum controls now use the same contract: named getter,
catalog-validating numeric setter, and static or contextual resolver. Numeric
constructor inputs must name known options. File reads and lossless copies
preserve unknown codes; numeric resolvers inspect them without authorizing edits.
See [lossless reads versus authoring](../instrument-guide.md#lossless-reads-versus-validated-enum-authoring).

Coverage: Sampler playMode; Wavsynth and Macrosynth shape; FMSynth algorithm and
operator shape/modA/modB; Hypersynth shape in layout 6.0.2; External input/port; Filter type; Amplifier limit; LFO
oscillator/trigger; TriggerEnvelope and Tracking source; all active instrument
modulation destinations. Fixed type discriminators and derived labels stay
read-only; they are not editable enum controls.

MIDI Out and Song/Mixer/Effects/MIDI editable named controls follow the same
reviewed getter, numeric setter, resolver and lossless-copy conventions. FX keeps
its explicit numeric-byte contract and contextual named selection described above.
Only parseM8 exposes low-level records; legacy adapters remain internal.

Song-wide settings now support validated editing and independent cloning. See
[Song editing](../song-guide.md) for authoring limits, key resolution, selected-Scale
identity and copy/source-metadata contracts.

## Public Export Boundary

The root exports domain readers/classes and named input/result contracts. Internal
snapshot adapters and their types are no longer root exports. `ModulatorSlots`
is the shared fixed four-slot collection; owner validation still belongs to the
Instrument. `FXCommandValue` describes known or unknown command choices across
all schema catalogs, while `FXCommand` is known-only and `FXCommandResolution`
describes context outcomes. Numeric FX arguments are unchanged.

Hypersynth authoring supplies a chord bank and valid currentChordIndex, deriving
the duplicate current-interval record. Internal hydration and instance copies retain
unknown codes, reserved bits and mismatched stored records independently. The
stored-current-record type and hydration hooks are internal, as with Scale.
Root export inventories and emitted-declaration consumer checks guard this
boundary. Root-only package exports and installed-tarball checks now also guard
consumption; see the private package boundary below.

Song scale construction reuses ScaleOptions or existing Scale instances, with
exactly 16 independent entries. Storage-shaped scale records are accepted only
by internal hydration. See [Song Scale inputs](../song-guide.md#scale-inputs-when-constructing-a-song).


## Constructor Input Names

Public constructor input types consistently use `*Options`, including
`ScaleIntervalOptions`, `ChordIntervalOptions`, `SongOptions`, and parameter
options. The suffix does not mean every property is optional: required fields
remain required, and only documented optional properties have defaults. No new
defaults or looser validation accompany this naming change.

`ScaleInterval` represents one of twelve fixed scale positions with enablement
and a tuning offset. `ChordInterval` represents an enabled chord interval byte;
its property remains `value`. They share conventions, not numeric semantics.

`HSVValues` is a conversion/result data shape, not a constructor input. Internal
`*State` records remain storage contracts, separate from authoring options.
Former `Note`, `NoteOptions`, and constructor `*Values` names are removed from
the root export surface; there are no compatibility aliases in this prototype.

SongRowOptions accepts an object with exactly keys 1–8, each containing chain and
bookmarked inputs. SongRow owns fixed SongRowTrack objects, whose chain setter
accepts schema-valid references or null. Track enableBookmark/disableBookmark
methods preserve chain assignment. Masks remain internal. SongOptions.rows uses
this same boundary. Copies retain unknown color codes and own their tracks.

SongRow.bookmarkColor accepts known numeric choices or matching EnumValue objects;
00 clears the row bookmark. Null denotes unsupported layouts, which reject color
assignment. resolveBookmarkColor supplies catalog lookup. There are no row-level
bookmark enable/disable methods or parallel bookmark arrays.

Enablement actions also include ScaleInterval.enable/disable,
ChordInterval.enable/disable and active Instrument.enableTranspose/disableTranspose.
Boolean property setters and named constructor options remain validated. NONE
rejects transpose actions in JavaScript and is excluded by the TypeScript receiver
constraint. Numeric transpose controls use validated numeric setters. Mixer/MIDI toggles use
the explicit actions documented below.

EQBandOptions uses numeric type/mode/frequency/gain/q, with gain in decimal
hundredth increments. EQOptions takes three options or band instances and copies
them independently. Stored hundredths and display records remain internal. Static
resolveType/resolveMode support numeric/ID/label lookup; unknown numeric results
cannot be authored. Internal hydration, copy construction and cloning preserve
unknown stored choices. Numeric authoring bounds are frequency 20–15000 Hz and Q 1–99 (integers),
and gain -40 through 40 (hundredths). All five band settings now support validated editing; see EQ band editing below.

ScaleInterval.offset authoring is limited to -24 through +24 semitones in
hundredth increments. Storage accepts the full signed 16-bit hundredths range
only through internal hydration and existing-object copies. Enablement edits do
not normalize out-of-authoring offsets. Scale/Song copying preserves them, hidden
mask bits and provenance. Explicit offset assignment validates atomically.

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
FM LEVEL/FEEDBACK. FM modulation amounts and Hypersynth numeric ranges were also checked;
the observations are listed below.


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

## Private Package Boundary

The package remains `m8-ts-poc` with `private: true`. Its only supported entry
point is the package root, for both CommonJS require and ESM import. TypeScript
consumers resolve the root declarations through the `types` export condition.
There are no supported adapter, generated-parser, display-module, or package.json
subpaths; use the root exports, including display and parseM8.

The exports map defines the supported API boundary, not a security boundary.
Internal files remain present where runtime or declaration dependencies require
them. Filesystem access by absolute path is outside the supported API. TypeScript
subpath rejection is verified with NodeNext resolution; legacy resolution modes
that ignore exports are not claimed to enforce this boundary.

The tarball includes compiled API modules, their declaration dependencies,
generated Kaitai parsers, and the routing registry. Source TypeScript, tests,
fixtures, research files and the generated documentation site are excluded.
The already-declared Kaitai runtime remains a normal dependency.

Ordinary npm pack runs the build through prepack. Building still requires the
pinned sibling schema checkout and compiler; consuming the built tarball does
not. Verification packs the already-built output without rerunning prepack,
installs it in a temporary consumer, and exercises all six file layouts through
CommonJS and ESM. It also checks emitted declarations in .cts/.mts consumers,
invalid constructor inputs, independent cloning, and blocked package subpaths.
The installed-package stage runs after the regular tests to avoid competing
with the fixture-wide suite for resources. After a build, npm run test:package
can run this stage alone. Installation checks are offline: the installed Kaitai dependency is packed
locally and supplied alongside this package. No registry publication is performed.

References: [Node package exports](https://nodejs.org/api/packages.html#package-entry-points)
and [npm package files/private fields](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/).

Completed Groove step editing: `setStep(index, value)` validates index 0–15 and
TIC 0–254 or null, updates only that step, and recomputes all eight swing pairs.
Steps and swing are stable read-only collections; retained references reflect edits.
PPQ remains read-only. Unknown stored selectors and original source bytes survive
edits and independent Groove/Song copies. setPPQ implements explicit resolution
conversion; paired-edit gestures are not modeled. Existing PPQ/swing fixtures provide regression evidence.

Completed Mixer level/send editing: mix and all MixerSendsParameters fields
have validated integer 0–255 setters. Mixer.tracks now has exactly keys 1–8,
matching SongRow.tracks. Each independently owned MixerTrack has an editable
volume; slots and the collection cannot be replaced. MixerTrackOptions and
MixerOptions.tracks use the same named structure. The earlier trackVolumes and
setTrackVolume APIs are removed, including constructor inputs. Use display.hex(mixer.tracks[n].volume) for formatting. Internal schema adapters retain their ordered arrays.
Shared display.hex formats current numeric levels and sends. Input sends remain
stored/editable while hidden; input volumes and the other reviewed Mixer controls
support validated edits. Copies retain unknown choices, original source provenance and
independent nested ownership. This supersedes earlier all-read-only Mixer notes.
Bounds are user-observed on 6.6.3C; no new schema layout or 6.5.x UI claim is made.

The stored main MIX control is exposed as Mixer.mix and MixerOptions.mix; the former Mixer.volume name is removed without an alias.
Track and input volume names are unchanged. OUTPUT VOL is a separate device
control, not the stored Song MIX field.

OTT consolidation supersedes the earlier numeric-OTT compatibility decision:
Mixer.ott now owns MixerOTTParameters {amount, time, color}. MixerOptions.ott
accepts matching options or an independently copied instance. ottDetails and the
numeric ott input are removed without aliases. All three controls accept validated
0–255 assignments, following the recorded 6.6.3C UI observations.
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
are atomic; named component replacement copies independently and Mixer/Song copies remain
independent. Use display.hex for the current amount; original
source bytes and unrelated unknown controls remain unchanged. This supersedes
earlier read-only Limiter notes. DJ filter, soft clip and OTT editing are also supported.

Completed DJ filter editing: MixerDJFilterParameters.type accepts known numeric
codes 0–2; cutoff (DJF) and resonance (RES) accept integers 0–255 with no unset
or special choices. Bounds are user-reported 6.6.3C UI observations. The type
getter retains its EnumValue and resolveType resolves numeric codes, IDs and
canonical labels; unknown stored types remain readable and independently
copyable, but cannot be newly assigned. Invalid edits leave state unchanged.
Owned component replacement and component/Mixer/Song clones copy independently.
Use display.hex for the current cutoff. Source bytes are unchanged.
Soft clip and OTT editing are also supported.

Completed OTT editing: MixerOTTParameters.amount, time and color accept integer
0–255 assignments, without unset or special choices, based on the user's 6.6.3C
UI observations. Invalid edits preserve state; owned component assignment copies independently and
OTT/Mixer/Song copies remain independent. MixerOTTParameters.display is removed;
use the shared display.hex helper for amount, time and color, such as
display.hex(mixer.ott.amount). Unknown unrelated fields
and original source bytes are preserved. No time-unit interpretation, schema
layout change or serialization is introduced. This supersedes read-only OTT
notes; soft clip editing and the display consistency review are complete.

Completed Mixer soft clipping editing: enableSoftClip() and disableSoftClip()
set true/false explicitly and are idempotent. The softClip getter remains
read-only; constructors continue requiring boolean authoring inputs. Unknown
stored toggle bytes remain immutable and survive unrelated edits and independent
Mixer/Song copies until explicitly replaced by either method. Source bytes and
other settings remain unchanged. Schema evidence defines 00 OFF and 01 ON; no
new fixture, storage interpretation, display API or serialization is introduced.
Generic display snapshots have also been removed in favor of shared helpers.

Completed ModFX editing: depth, frequency, width and reverbSend accept integers
0–255 with no special choices, based on 6.6.3C textual UI observations. The type
setter accepts only known numeric codes in retained Song schema context: 0–2 for
6.5.0 and 0–3 for 6.6.2. The existing static and instance resolveType APIs remain.
Unknown stored types survive reading, unrelated edits and independent ModFX,
Effects and Song copying, but cannot be newly assigned. Invalid edits are atomic;
owned EQ assignments install independent copies. Use display.hex and type.label to format current controls. Source bytes and schema context are preserved;
no conversion, serialization or new display API is introduced. This supersedes
read-only ModFX notes; Delay/Reverb editing and display cleanup are also complete.

Completed Delay editing: timeLeft, timeRight, feedback, width and reverbSend
accept integers 0–255 without unset or special choices, based on the user's
6.6.3C UI observations. Invalid edits leave state unchanged; the owned EQ
assignment installs an independent copy. Delay/Effects/Song copies independently own controls and
EQ bands. Original source bytes and unrelated unknown settings are preserved.
Shared display.hex formats current controls; no time-unit interpretation,
new display API, schema layout change or serialization is introduced. This
supersedes read-only Delay notes; Reverb editing and display cleanup are also complete.

Completed Reverb editing: roomSize, decay, shimmer, depth, frequency and width
accept integers 0–255 without unset or special choices, based on the user's
6.6.3C UI observations. Invalid edits leave state unchanged; the owned EQ
assignment installs an independent copy. Reverb/Effects/Song copies independently own controls
and EQ bands. Source bytes and unrelated unknown settings remain unchanged.
Shared display helpers format current values, with DECAY and SHIMMER
remaining separate controls. No physical-unit conversion, new display API,
schema layout change or serialization is introduced. This supersedes read-only
Reverb notes; generic display snapshot cleanup is also complete.

Completed MIDI sync editing: MIDISyncParameters.enableClock()/disableClock()
set the clock explicitly and idempotently without changing transport. The clock
getter remains read-only. Transport assignments require known numeric catalog
codes 0–2 (OFF, TRANSPORT, TRANSPORT+SPP); resolveTransport remains the static
lookup for codes, IDs and labels. Unknown stored clock/transport values survive
unrelated edits and independent component/MIDISettings/Song copies until that
control is explicitly changed. Invalid transport assignments are atomic; owned
sync references stay fixed and source bytes remain unchanged. Existing schema
and fixture evidence is reused; no combined display, serialization or new binary
interpretation is introduced. The remaining MIDI settings editing APIs are
documented below.

Completed MIDI recording editing: noteChannel assignments use the existing
integer 0–16 authoring contract; zero-as-OFF remains inferred and has no added
label. enableVelocity()/disableVelocity() are explicit, idempotent methods;
velocity remains read-only. delayKill accepts known numeric codes 0–3 using the
existing static resolveDelayKill catalog. Stored channel outliers and unknown
velocity/choice codes survive reading, unrelated edits and independent component,
MIDISettings and Song copies until explicitly changed. Invalid assignments are
atomic; owned references and source bytes remain intact. Existing evidence is
reused; no new display, schema layout or serialization is introduced. Other MIDI
settings also have validated editing APIs as described below.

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
Destination assignment validates against the owning Song and checks duplicates;
Song.setMIDIMapping remains the whole-slot replacement API.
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


## Song Scale Slot Replacement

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


## Song Groove Slot Replacement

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


## Song Instrument EQ Slot Replacement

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


## Song Chain Slot Replacement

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


## Song Phrase Slot Replacement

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


## Song Table Slot Replacement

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


## Song Row Replacement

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


## EQ Band Editing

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


## Chain Row Replacement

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
and synthetic boundary checks cover both supported firmware layouts. The completed
Chain/Phrase and symmetry reviews retain explicit setRow replacement and shared
definition-bank references.


## Phrase Row Replacement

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
plus synthetic outlier checks, cover both firmware layouts. The completed
symmetry and Chain/Phrase reviews retain this explicit replacement API.


## Table Row Replacement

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
and synthetic outlier checks cover these contracts. The completed symmetry
review retains this API; no new device behavior or schema changes are claimed.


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


## Song EQ Authoring Inputs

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

## Interval Enablement Symmetry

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

## Stable Fixed Collections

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

## Global EQ Assignment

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

## MIDI Mapping Destination Assignment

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

## EQ Band Assignment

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

## Individual Effects Replacement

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

Song.effects supports validated independent replacement with compatible ModFX
schema context. This is an API contract using existing
fixtures, not a new firmware observation or schema claim.

## Song Mixer Replacement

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

## Song Effects Replacement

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

## Song MIDI Settings Naming and Replacement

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

## Development API Compatibility Audit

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

## MIDI Sync Component Replacement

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

## MIDI Recording Component Replacement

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

## MIDI Input Component Replacement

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

## Main Mixer Sends Replacement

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

## Analog, Dual-Mono and USB Send Replacement

`AnalogInputParameters.sends`, `AnalogInputParameters.dualMonoSends` and
`USBInputParameters.sends` accept `MixerSendsParameters` instances and install
independent copies of all three levels. Same-instance assignment also copies;
retained old references stay detached. Invalid types, plain options and forged
instances fail atomically with a property-specific `M8ValidationError`.

Dual-mono sends can be replaced while hidden without enabling dual mono or
changing its volume. Hidden levels survive copying and appear when dual mono is
subsequently enabled. Analog/USB volumes (including stored analog outliers),
other sends, Mixer controls and Song source bytes remain unchanged. Use
display.hex for values and dualMonoSendsVisible for visibility. Every send byte remains
valid in the 0–255 range.

Input, Mixer and Song copies remain independent. Existing 6.5.x/6.6.x fixtures
and synthetic analog-outlier checks verify this API contract without new device
or storage claims. This completes main and input send replacement symmetry;
whole input-object replacement is also supported.

## Analog and USB Input Replacement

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

## Mixer Limiter Replacement

`Mixer.limiter` accepts a `MixerLimiterParameters` instance and installs an
independent copy of amount, attack and release. Same-instance assignment also
copies; retained old references stay detached. Plain options, wrong types and
forged instances throw `M8ValidationError` at `Mixer.limiter` before changing
state. All three values retain their validated 0–255 range, covering every stored
byte. Display values derive from the installed Limiter.

Other Mixer controls, hidden sends and Song source bytes remain unchanged.
Mixer/Song clones own independent copies. Existing fixtures for both supported
layouts verify this API ownership contract without new firmware/storage claims.

## Mixer DJ Filter Replacement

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

## Mixer OTT Replacement

`Mixer.ott` accepts a `MixerOTTParameters` instance and installs an independent
copy of amount, time and color. Same-instance assignment copies too; retained old
references remain detached. Plain options, wrong types and forged instances
throw `M8ValidationError` at `Mixer.ott` before changing state. All three controls
retain their validated 0–255 range, covering every stored byte.

Display values derive from the replacement. Other Mixer controls, hidden sends
and Song source bytes remain unchanged; Mixer/Song clones are independent.
Existing fixtures for both layouts verify this API ownership contract without
new firmware/storage claims.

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

## Instrument Amplifier Replacement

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

## Instrument Filter Replacement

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

## Instrument Mixer Replacement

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

## Sampler Parameter Replacement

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

## Wavsynth Parameter Replacement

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

## Macrosynth Parameter Replacement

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

## FMSynth Parameter Replacement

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

## Hypersynth Parameter Replacement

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

<a id="remaining-named-owned-component-replacements"></a>

## Named Owned-Component Replacement

External and MIDI Out parameters, all six modulator parameter objects, named
Custom CCs and all thirteen Theme colors support validated instance replacement
with independent copying and atomic rejection. Same-context stored outliers are
preserved; cross-context Custom CC copies validate against the destination policy.
Modulators retain their actual instrument owner, type, destination and amount.
Old references detach; cloning remains independent and provenance stays original.

See [the consolidated review](../owned-component-replacement-review.md) for the API
matrix, examples, evidence boundaries and remaining separate review topics.

## Mixer/Input Display Cleanup Completed

Mixer, AnalogInputParameters and USBInputParameters no longer expose generic
`display` snapshots. MixerDisplay and AnalogInputDisplay are removed from public
exports without aliases. Use shared display.hex for numeric values. Analog input
now exposes read-only dualMonoSendsVisible: null volume hides the send column;
zero shows it. The dualMonoSends object and all stored values remain accessible
and editable while hidden. Render null volume as `--` at the rendering layer.

Internal fixture adapters derive their comparison records directly from numeric
state. Reads, clones and replacements preserve stored outliers and hidden sends;
source bytes remain original provenance. Effects also use shared formatting
and named values, as described below. Existing fixtures suffice; no new schema claims.

## Effects Display Cleanup Completed

ModFX, Delay and Reverb no longer expose generic display snapshots. Consumers
format numeric controls with display.hex, compose paired UI text themselves,
and read ModFX type.value/type.label from the existing EnumValue. Unknown type
codes retain numeric fallback. No replacement pair helpers or aliases are added.
Internal validation/fixture adapters reconstruct their comparison records directly
from the numeric controls and enum values. Schema context, authoring validation,
unknown-value preservation, source provenance and independent copying are unchanged.
No public generic display snapshot remains; domain-specific display helpers stay.

## Scale Interval Storage-Unit Cleanup Completed

ScaleInterval.offsetHundredths is removed from the public API without an alias.
Use offset in semitones and offsetDisplay for signed decimal UI text. Conversion
to integer hundredths is internal to validation, fixture projection and formatting.
The schema remains unchanged. Reads, enable/disable actions and independent copies
preserve stored outliers; fresh authoring/setters retain -24 through +24 limits
and 0.01 precision. Existing fixture and signed-boundary regressions cover standalone
and Song-embedded Scales. The subsequent TUNE cleanup keeps the stored offset internal; use Scale.tune and Scale.tuneDisplay.


## Scale TUNE API Cleanup Completed

Scale.tune and ScaleOptions.tune use the M8 TUNE name and represent absolute Hz.
Scale.tuneDisplay formats two decimal places. Public tuningHz, tuningHzDisplay
and tuningOffsetHz are removed without aliases. Authoring remains 420–460 Hz
in 0.01 increments. Reading, copying, cloning and unrelated edits retain the
original stored offset privately, including outliers and precision too small to
survive conversion through absolute Hz. Explicit tune assignment replaces that
offset. Existing fixtures and synthetic precision checks provide coverage; no
new device evidence, schema change or writer is introduced.


## Structured Validation Paths and Nested Causes

`M8ValidationError.path` is a `ValidationPath`: a frozen, independently copied
`readonly (string | number)[]`. `context` identifies the root API type or
operation. For example, context `Song` with path
`["instruments", 0, "parameters", "slice"]` identifies the invalid Sampler slice
in constructor options. Property names are literal strings, including dots or
brackets; indices are numbers. Numbered track keys retain their existing 1–8
convention. An empty path identifies the entire root value.

Constructor paths are relative to supplied options, edit paths to the receiving
object, and function/operation argument paths to the named arguments. A rejected
replacement need not exist in the receiver. Paths identify supplied/attempted
values, not a guarantee that traversing the unchanged receiver will find them.
Unsupported symbol keys are represented by their diagnostic `String(symbol)`
name; they are invalid inputs, not traversable public properties.

`message` remains readable but is not a machine contract. `expected` contains
correction guidance, never an embedded child message. Nested validation rebases
the child's path under its public owner and retains the original error through
standard `cause`. Non-validation exceptions from caller getters propagate
unchanged. Invalid edits remain atomic; stored-value preservation and cloning
are unchanged. There is no legacy string-path property or JSON Pointer API.

```ts
try {
  new Scale({ intervals: Array.from({ length: 12 }, () => ({ offset: 25 })) });
} catch (error) {
  if (error instanceof M8ValidationError) {
    console.log(error.context); // "Scale"
    console.log(error.path); // ["intervals", 0, "offset"]
    console.log(error.expected); // Requirement for correcting the offset
    console.log(error.cause); // Original ScaleInterval validation error
  }
}
```

The public error constructor is
`new M8ValidationError(context, path, expected, { cause })`; the fourth argument
is optional. Internal location formatting and rebasing helpers are not package
exports. Tests cover literal keys, root paths, nested causes, numeric indices,
immutable copies, caller exceptions, and failed-edit atomicity.


## Reader Adaptation Error Classification

Kaitai schemas remain the authority for byte layouts, primitive types, routing,
and structural constraints. `parseM8` uses generated Kaitai parsers and retains
an exact independent copy of input bytes. The canonical Scale tuning offset and
Song tempo fields are `f4`; their schema definitions do not prohibit IEEE-754
NaN or infinities. Those encodings can therefore be parsed at the low level.
They are not API defaults, unset sentinels, or new observations from M8 hardware.

Domain readers require representable domain values. If adaptation raises a
`M8ValidationError`, `readM8` and the four typed readers now raise `M8ReadError`
with code `INVALID_FILE` and that original validation error as `cause`. This
code covers failure to build a domain document as well as malformed byte
structure; it does not assert that Kaitai rejected the file. `parseM8` remains
available to inspect schema-decodable inputs that the domain API cannot represent.
Wrong JavaScript argument types still raise `M8ValidationError`; wrong-file-kind
and routing errors keep their existing categories. Native adapter errors are
not blanket-wrapped as invalid files, so implementation bugs remain visible.

Synthetic copies of existing 6.5.x/6.6.x fixtures test NaN (including a specific
payload), positive/negative infinity in standalone Scale tuning, embedded Scale
tuning and Song tempo. The tests verify exact low-level input bytes, reader error
causes, wrong-kind precedence and unchanged caller input. Existing regressions
continue to cover finite stored outliers, unknown choices and independent clones.
The unreachable EQ constructor NaN fallback after validated gain input was removed;
no successfully authored domain value used it.

Source review classifies missing instrument-record layouts, missing fixed bank
entries and unsupported adapter variants as internal consistency guards under the
current registry and schema-generated counts/discriminator validation. This is a
bounded source finding, not a claim that every possible corrupt byte stream was
fuzz-tested. No additional schema constraints or hardware fixtures were invented.

No writer is introduced. Future serialization must use the canonical schema
layouts and preserve source unknown/reserved bytes; ergonomic API authoring
limits must not silently become file-layout rules or normalize stored outliers.
Original source bytes describe the input, not serialized edits.


## Metadata Boundaries and Display-Width Errors

Metadata now uses the same byte-array identity rule as the file readers. Real
Uint8Array values (including Node Buffers, byte subviews and cross-realm values)
are accepted; arrays, other typed arrays, forged prototypes and proxies are
rejected without coercion. Metadata byte inputs must also be readable: detached
buffers produce M8ValidationError with the native copy error as cause. File
readers retain their separate M8ReadError contract for unreadable byte content.

Metadata captures each supplied field, firmware element and source.bytes getter
once, validates that captured value, and owns an independent snapshot. A getter
cannot substitute unvalidated data during copying. Caller getter exceptions
propagate by identity. Output metadata, firmware lists and source records remain
frozen; each source.bytes access returns a fresh defensive copy. File metadata
and standalone/embedded instrument record provenance use the same machinery;
instrument metadata still has no file kind or firmware list.

Top-level and nested undeclared fields, including hidden and symbol properties,
are rejected with structured error paths. Existing FileMetadata can be supplied
for copying with a matching kind; a mismatched kind is rejected. MetadataOptions
still omits kind because the receiving file type supplies it. A plain constructor
copy without explicit provenance still drops source metadata; clone() retains it.

Supplied schema versions must be registered for the file kind. Instrument record
versions come from the schema-generated instrument-record catalog. Firmware
choices come from the generated schema registry rather than hardcoded ranges.
Explicit compatibleFirmware lists must be dense, unique and compatible with the
supplied schema version; valid subsets (including an empty list) are retained.
When that list is omitted, a supplied schema version derives the registered
compatible targets; without a schema version the default remains empty. No
firmware version or schema is guessed from a supplied firmware list.

Source bytes remain opaque original provenance: this boundary does not reparse
them, assert that they match the described schema/content, update them after
edits, or treat metadata as a conversion/writing target. Canonical Kaitai schemas
remain the authority for actual file decoding and future serialization. No file
layout or hardware evidence changes in this API-boundary slice.

Generic display.hex and display.decimal retain their positive safe-integer
minimum-width contract, never truncate larger values and add no arbitrary M8
field-width limit. If the runtime rejects padding with RangeError, the helper
raises M8ValidationError at context display.hex/display.decimal, path ["width"],
with the original RangeError as cause. Runtime string capacity is not a portable
numeric constant; native non-RangeError exceptions are not reclassified.

Regression checks cover getter substitution, byte-view identity and copying,
forged/detached bytes, unknown metadata keys, schema and firmware claims, sparse
lists, matching full-metadata copies, Song/Scale/instrument hydration and cloning,
and excessive display widths. Existing reader and fixture regressions continue
to protect unknown stored values and source bytes.


### Replacement Exception Propagation

Song bank replacement, Chain/Phrase/Table row replacement, and PhraseRow/TableRow
FX assignment validate and copy before installing the new value. A nested
M8ValidationError is rebased to the destination field or slot, retaining the
original error as cause and preserving its expected guidance and child path.
Further nested validation retains each level of the cause chain.

Other exceptions thrown by caller-controlled getters propagate unchanged,
including native TypeError and non-Error thrown values. They are not evidence
of a forged instance and must not be relabeled as validation failures. Existing
instance-authenticity checks reject forged copies with M8ValidationError before
reading their fields. Song constructor EQ/Scale copy paths use the same policy.

Failed copies do not install a partial replacement: retained collection and slot
identities remain unchanged. This does not undo side effects deliberately performed
inside caller code. Successful copies still preserve stored values, source-byte
provenance and destination context under the existing contracts.

For example, a forged Scale passed to Song.setScale at slot 0 reports context
Song, path ["scales", 0], and a cause identifying the Scale.clone authenticity
failure. A caller TypeError raised while reading a genuine Scale subclass remains
the exact same exception. Invalid-index path cleanup is a separate follow-up.

The replacement-errors regression suite covers the formerly broad catches,
forged inputs, supported subclass getter exceptions, exact nested causes and
atomic rejection. Existing 6.5.x/6.6.x fixture regressions cover independent
copying, stored outliers and owner/context behavior; no new fixtures are needed.


### Public Error Path Consistency

Validation context identifies the public type or operation. Paths are immutable
arrays of literal property names and numeric indices relative to that context.
Method contexts are supplied explicitly; names such as clone or resolveShape in
user options remain ordinary property names, not inferred operation names.

- Enum setters report their assigned property, including wrong types and numeric
  bounds. For example, SamplerParameters.playMode reports context
  SamplerParameters and path ["playMode"]. Direct resolvePlayMode calls retain
  context SamplerParameters.resolvePlayMode. Nested resolver failures retain cause.
- Theme colors, PhraseRow/TableRow FX, MIDI input tracks and FM operators carry
  their full parent paths. Examples are ["background", "r"], ["fx1", "value"],
  ["tracks", 3, "channel"] and ["operators", 1, "ratio"]. Track numbers are 1–8;
  operator and bank indices remain zero-based. Child errors remain in cause.
- Invalid method indices identify the operation and argument: Song.setScale /
  ["index"], Groove.setStep / ["index"], Instrument.getModulator / ["index"].
  After a valid index is established, invalid replacement content identifies its
  destination, such as Song / ["scales", 0]. This is not a promise that a rejected
  value exists on the receiver.
- Phrase/Table FX helpers report the invoked container operation with row, slot
  or instrument argument paths. FX resolution and stored command/argument bytes
  retain their existing semantics. Display and HSV helpers retain explicit method
  contexts; literal input keys are not parsed as nested property paths.

Regression checks use existing fixtures and compare context, path arrays,
expected guidance, causes and unchanged values. They cover editable enum controls,
standalone resolvers, nested constructor inputs and index-taking methods.
No authoring limits, file layouts, unknown-value policy or cloning rules change.
Public diagnostic-constructor input validation is implemented as described below.


### Public Error-Constructor Validation

M8ValidationError requires string context and expected arguments and an array
path containing only strings or nonnegative safe integers. Empty strings and an
empty path remain valid. It captures the path once with the array's iterator,
validates that captured array, and freezes the same independent copy. Sparse
paths and invalid captured segments are rejected; getters or custom iterators
cannot substitute an unchecked second value after validation.

M8ReadError requires a string message and exactly one documented ReadErrorCode:
INVALID_FILE, UNSUPPORTED_FORMAT, AMBIGUOUS_FORMAT, TRAILING_BYTES or WRONG_FILE_KIND.
An empty message is valid. Text and codes are never coerced from other types.

Both constructors accept omitted options or a non-null, non-array object. The
native Error constructor installs cause, including an inherited cause, reading
a cause getter once. Any cause value is allowed and retained by identity; it is
not cloned or restricted to Error instances. Extra options keys are ignored.

Invalid error-constructor inputs throw native TypeError, not M8ValidationError
or M8ReadError. This bootstrap rule avoids recursion when the invalid value is
the diagnostic itself. Exceptions from caller getters or path iterators propagate
unchanged. These rules do not reclassify errors from readers or domain editing.

JavaScript regressions cover string/code validation without coercion, invalid
options, unsafe numeric and sparse paths, changing iterators and getters, array
subclasses and cross-realm arrays, frozen independent paths, cause identity,
inherited causes, and caller exception identity. Existing reader and fixture
checks continue to establish malformed-file categories and lossless behavior.
All three concrete items in the final error-contract review are now implemented;
this is bounded regression evidence, not a claim of exhaustive adversarial testing.
