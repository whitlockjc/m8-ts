> Implementation checkpoint (2026-12-01): the canonical data foundation,
> nullable contracts and constructor-default integration are implemented across
> the public object model. Remaining sequencing and component/Instrument/Song
> integration is complete. Public JSON/YAML interchange is implemented for all four
> file kinds; earlier deferred-status entries below are historical.
> Historical decisions below are superseded by the completion record at the end.

# Constructor Defaults Review

Status: constructor-default integration complete and verified, 2026-12-01.
The earlier design and evidence inventory is preserved below. This maintenance review intentionally stays out
of the primary generated API navigation.

The canonical [Constructor Defaults inventory](https://github.com/whitlockjc/m8-lib/blob/3a4cf8a6286ced020b1d8f1051989b52c10629ed/docs/CONSTRUCTOR_DEFAULTS.md)
records all 22 baseline files, their layouts, nested component defaults, evidence
gaps and proposed implementation order. Fixtures and Kaitai schemas remain the
source of truth; do not reproduce a separate handwritten numeric catalog here.

## Current Behavior and Intended Change

At the initial inventory, Scale and ScaleInterval already defaulted omitted or
undefined options. Most other public constructors required complete options,
including nested components and fixed collections. Theme now supports partial
inputs as recorded in the implementation checkpoint above. Song.directory already defaults to /Songs/. Writers can encode
fully constructed objects in both supported layouts, including fresh Songs; that
did not at that checkpoint make the constructors optional/defaulted.

Accepted direction: complete the object inside its constructor, then apply and
validate supplied overrides. In-memory inspection must reflect what the writer
will encode. Existing private writer baselines continue to supply only opaque
encoding state; the writer must not invent missing public settings or banks.

Keep the existing constructor/schema-argument structure for this change unless
separately reviewed. Schema selection still precedes defaults. For example,
`new Hypersynth({}, {schemaVersion: '6.0.2'})` and
`new Song({name: 'MY SONG'}, {schemaVersion: '6.6.2'})` describe the intended
minimal-input direction; these calls are **not supported yet**. Singleton Scale
and Theme context behavior remains unchanged. No implicit latest-version choice
or conversion is added.

## Input Completion and Ownership

- Make reviewed authoring fields optional in explicit *Options interfaces;
  complete partial nested plain options using the parent's role-specific defaults.
  Undefined means omitted; valid false, zero, empty text and null sentinels survive.
  Null must not mean default when the field does not accept it.
- Validate all supplied values and keys. Reject wrong types, unknown authoring
  enums, unsupported components and incompatible instances with the existing
  structured error paths. Defaults must never mask an invalid supplied value.
- Treat existing component instances as whole lossless copies, not patch objects.
  Fresh option completion and internal hydration remain separate paths. Copies
  and clones preserve unknown values, outliers and private stored encodings.
- Allocate independent objects for every child and collection entry. Preserve
  the deliberate Song/Instrument shared Table relationship, destination Song FX
  context, and owner-bound Modulators and MIDI mappings.
- Accepted collection contract: omission creates the full default bank; supplied positional
  arrays retain exact-size/no-hole requirements, with partial option objects
  allowed per entry. No implicit sparse-array patches. Named track maps allow
  partial keys 1–8 through explicit types and validation; omitted tracks retain
  their own defaults and keys outside 1–8 are rejected. Existing slot replacement
  APIs remain available. This is approved design; implementation remains deferred.
- Resolve role-dependent defaults explicitly. A partial Delay EQ inherits Delay's
  LOWCUT/HI.CUT defaults; it does not become a generic instrument EQ. Song creates
  its 16 preset Scales, not 16 Chromatic duplicates. External CCA–CCD and MIDIOut
  CCA–CCJ have different defaults. MIDI input track channels depend on track number.
- None and MIDIOut retain unsupported-component restrictions. Do not create active
  MIDI mappings for empty slots. Do not infer a modulator's owner or a mapping's
  destination merely to offer a zero-argument constructor.

## Evidence Decisions Before Implementation

The complete file-type baselines exist. Remaining distinctions are:

1. Resolved: the user confirmed blank/empty initial names after the requested
   fresh Project/Instrument check on 6.6.3C. Fresh Song and Instrument constructors
   will default name to the empty string, with validated supplied overrides.
   This is user-reported UI evidence, not a new binary fixture. Existing named
   Scale presets remain unchanged. Empty Song instrument slots use the approved private FF name encoding
   and empty public string described below.
2. Contextual helper defaults must follow their M8 role. EQ, Color, CustomCC and
   MIDI input track default policies are resolved below.
   Parent-created defaults are already evidenced; do not invent generic defaults.
3. Resolved: use one shared default profile per modulator type across both
   supported firmware ranges. AHD/LFO default slots have direct evidence in both
   layouts; the additional selected-type reset fixtures were recorded on 6.6.3C.
   Retain that provenance without requiring duplicate fixtures or restricting the
   constructor API. Introduce version-specific overrides only if evidence differs.
   TRIG ENV source defaults to literal instrument 00, not its owning instrument.
   In the ongoing 6.6.3C review the user created instrument 7F, selected TRIG ENV
   in modulator 1, and observed source 00 with instrument 00 uncreated. This is
   user-reported UI evidence, not a new saved fixture/capture. Default source 00
   does not require a populated slot; actual owner binding for destination
   resolution and validation remains unchanged. Implementation is deferred.
4. MIDI channel 9/11 and related defaults are corroborated by fresh DIR_ROOT and
   the DEFAULT captures. Factory reset/global persistence is not established,
   but there is no evidence requiring a different guessed profile.

No request to recreate all default fixtures is justified. Ask only targeted
questions for the claims we intend to make; do not require a factory reset.

### EQ Defaults: Use the M8 Role

Confirmed from both DEFAULT Song layouts: instrument banks and Mixer share one
EQ profile, while ModFX, Delay and Reverb each have their own band types and
frequencies. All are already fixture-backed; no new EQ fixture is needed.
The user requires these M8 defaults, not an arbitrary generic default EQBand.
Parents must select the right profile before completing partial overrides.
Context-free EQBand construction must not silently select the middle BELL band;
use an explicit role/profile or explicit values where the role cannot be inferred.
The public profile spelling and standalone EQBand rule are accepted below. Color is resolved
below, as are CustomCC and MIDI input track defaults. This is a design decision, not new constructor behavior.

### Color Defaults: Theme Roles and Explicit Standalone RGB

Accepted: Theme supplies each named color's verified M8 RGB defaults. Partial
channel options inherit omitted/undefined channels from that same Theme role;
provided channels validate normally, including explicit zero. A textTitles r
only override therefore keeps the default textTitles g/b. Colors must be
independently owned, never shared mutable default instances.

Standalone Color continues to require explicit r, g and b. It has no M8 role,
so no arbitrary black default or implicit Theme role is introduced. Reading and
cloning preserve existing values; HSV behavior is unchanged. Existing DEFAULT
Theme fixtures in both firmware sets provide all thirteen role defaults. No new
fixture is required, and no constructor changes are implemented in this review.

### CustomCC Defaults: Empty Standalone, Contextual External Slots

Accepted: `new CustomCC()` will default to `cc: null` and `value: null`, matching
MIDI Out's empty CC representation. Supplied inputs retain normal validation;
zero is not unset. MIDI Out supplies these defaults for CCA–CCJ.

External retains CCA–CCD controller numbers 1–4 with unset values. Partial options
inherit their slot's number before validation. External still requires an assigned
controller number and rejects an empty CustomCC in External construction or
assignment. Implementation must adjust the current standalone External-default
context to support the accepted empty standalone policy without weakening the
owning External's restrictions.

CC objects remain independently owned; reading, copying and cloning preserve
stored values and outliers without redefaulting. Inactive MIDI mapping slots are
null, not CustomCC instances. Existing fixtures suffice; no new device check is
needed. This records the decision only; runtime/API implementation is deferred.

### MIDI Input Track Defaults: Position-Aware Channels

Accepted: MIDIInput creates tracks 1–8 with channels 1–8 respectively and instrument
00. Partial track options inherit that position's omitted defaults. Standalone
MIDITrackInputParameters requires channel because it has no track position;
instrument defaults to 00. Supplied values validate normally, including valid zero
values. Preserve independent ownership, fixed track addressing and lossless
reading/copying/cloning of stored outliers. Existing Song fixtures provide the
evidence; this decision adds no constructor implementation.

The overall approved policy is to mirror M8 defaults for newly constructed objects
without overrides. Required arguments remain appropriate when no meaningful
supported default exists without context, such as standalone Color channels or a
standalone MIDI input track's channel. Parent context supplies role-specific
defaults. Explicit schema selection and evidence requirements remain unchanged.

### Empty Song Instrument Slots: Private FF Encoding

Accepted: newly constructed Songs use twelve FF bytes privately for the names of
empty None instrument slots, matching the verified M8 representation. Their public
name is an empty string. Never send FF bytes or null through the public ASCII name
setter. Explicit names remain validated, and reading, copying and cloning preserve
original stored bytes. Keep None's unsupported components restricted as before.

DEFAULT Song fixtures and WRITE_NEW/WRITE_BACK already establish the encoding and
M8's normalization of empty-string slot names. No new fixture is needed. This
policy concerns empty Song slots, not a new standalone None export encoding.
Runtime/API implementation remains deferred.

## Implementation and Verification Plan

Accepted: default storage and future consumer serialization/deserialization use
one language-agnostic object representation with YAML and JSON encodings. Store
actual default objects in canonical YAML and generate equivalent JSON; do not
maintain duplicate sources or introduce a defaults-only manifest dialect.

Associate defaults with schema context, roles, fixture evidence and explicit
policy exceptions. Review annotation placement so consumer documents do not need
repository research metadata. Validate values against Kaitai-decoded fixtures and
approved policies. Constructors allocate independent children from generated data;
no repository fixtures or YAML parser are required at consumer runtime. Preserve
the separation between fresh default completion, stored-value hydration/copying
and opaque writer seeds. New layouts need explicit supported defaults.

Default-value policies and standalone EQ role/profile constructor spelling are
resolved; see the accepted decisions and readiness review below. Numeric references with explicit null and
optional preservation are accepted below. No format files or serialization
APIs are implemented here; public interchange remains future work using this same
representation.

Implement shared completion rules and helpers, then Instruments, Theme and Song
components, then full Song composition. Follow the canonical inventory for exact
profile coverage and proposed ordering. Preserve current Scale behavior and the
existing writers throughout.

Test minimal/partial inputs, undefined and falsy values, invalid input paths,
context restrictions, independent children, collection bounds, owner binding,
lossless copies and clones. Verify known-field defaults against both fixture sets,
including nonuniform Scale presets, effect EQs and CCs. Byte comparisons must
separate deliberately chosen names/opaque baselines from firmware evidence.
Keep current fixture round-trips and fresh-Song reconstruction passing. No API
implementation or tests of new constructor behavior are claimed by this review.

## Numeric Enum Representation Decision

Historical decision, superseded for public file output by the
[current enum contract](file-format-guide.md#enum-values-and-labels). Numeric-only
canonical defaults remain valid shorthand inputs. The original decision follows.

Accepted: the shared YAML/JSON representation stores enum values as numbers only
(for example, playMode: 0), without derived IDs or labels. Resolve EnumValue labels
and IDs from the schema and owner context on reconstruction. Unknown stored numeric
codes remain representable without inventing labels.

Fresh defaults still satisfy authoring validation. Numeric representation alone
does not authorize deserialization to bypass constructors or setters; preservation
of unknown stored codes needs its explicit contract. No runtime or format files
are implemented by this decision.

## Document Version and Schema Context Decision

Accepted: formatVersion versions the shared document structure and interpretation;
schemaVersion selects the exact M8 binary layout/capabilities. An envelope carries
kind, formatVersion, schemaVersion and data. Both YAML and JSON use the same
logical format/version. Export exact schema versions, not firmware ranges, even
when a constructor accepts a firmware selector.

Nested context follows the registry and canonical layout relationships; reject
incompatible explicit child contexts. Firmware observations remain provenance.
Changing document format does not convert M8 content. Reject unsupported format
and schema versions explicitly. This is design only, not a new runtime API.

## Enum Comments in YAML Output

Future YAML writers should add resolved canonical enum labels as comments beside
numeric values, using schema/owner context. Comments are human guidance only and
must not affect deserialization; unknown codes have no invented label. Standard
JSON cannot contain comments: emit numeric values without derived IDs, labels or
comment properties. No JSONC format is added. Binary M8 writers are unaffected.

## Optional Preservation Section Decision

Accepted: an optional preservation section holds a Base64 binary snapshot tied to
the exact document schema context. Export uses the existing writer to capture
current edited state rather than stale source metadata. Retain unknown bytes,
padding, string tails and unusual stored encodings through existing machinery;
do not invent a separate maintained byte-range representation.

Import validates and schema-parses the snapshot, then applies supported data
changes with atomic validation. Reject incompatible contexts or invalid edits.
Unchanged stored outliers follow lossless hydration rather than authoring setters;
a snapshot must not authorize arbitrary edited outliers. The detailed comparison
and import algorithm is deferred implementation work.

Without preservation, reconstruct from documented defaults and validated data,
with no byte-for-byte guarantee. Default YAML objects omit this section. Private
encoding remains internal to domain objects, and exporting fresh objects must not
fabricate original-file provenance. No runtime or serialization API changes are
implemented here.

## Historical Unset Numeric Values Audit — Constant Proposal Withdrawn

Status: withdrawn, 2026-11-30. Retained for byte evidence and review history only.
The later Retained Null Policy and Enum Exception Audit supersedes all proposed
constants and null-removal migration rules in this section. APIs are unchanged.

### Evidence and Scope

Rechecked the canonical sequencing, Instrument EQ, shared custom CC and Mixer
layouts and schema-parsed DEFAULT Songs plus EXT_DEFAULT/MID_DEFAULT Instruments
in both firmware fixture sets. Song row/Chain/Phrase references, Phrase/Table
volumes, Groove unset steps, analog dual-mono volume, bank/program and applicable
custom CC fields contain FF. Instrument EQ assignment contains 80. External CC
numbers are 1–4, with FF values; MIDI Out CC numbers and values are FF. These are
existing fixture observations, not new firmware tests. Canonical m8-lib source layouts include
schemas/file-versions/6.5.0/song/sequencing.ksy, song/mixer_effects.ksy,
schemas/file-versions/6.0.1/instrument.ksy and the External/MIDI Out/shared parameter
components reused by the newer layouts. Some field comments describe layout only;
fixture bytes plus the established adapters supply the sentinel evidence there.

### Proposed Constants and Authoring Validation

All proposed constants are static read-only numeric values on their named classes.
Getters and constructor/setter inputs use the same numeric representation. Numeric
literals remain accepted when valid; constants provide discoverability, not a new
wrapper type. No universal EMPTY_VALUE is proposed.

| Field / operation | Proposed constant | Code | Accepted authored values |
| --- | --- | --- | --- |
| SongRowTrack.chain | SongRowTrack.EMPTY_CHAIN | 0xFF | 0–254, plus EMPTY_CHAIN |
| ChainRow.phrase | ChainRow.EMPTY_PHRASE | 0xFF | 0–254, plus EMPTY_PHRASE |
| PhraseRow.instrument | PhraseRow.EMPTY_INSTRUMENT | 0xFF | 0–127, plus EMPTY_INSTRUMENT |
| PhraseRow.volume | PhraseRow.EMPTY_VOLUME | 0xFF | 0–127, plus EMPTY_VOLUME |
| TableRow.volume | TableRow.EMPTY_VOLUME | 0xFF | 0–127, plus EMPTY_VOLUME |
| Groove.steps / setStep | Groove.EMPTY_STEP | 0xFF | 0–254, plus EMPTY_STEP; zero remains a real tick count |
| Active Instrument.eqIndex | Instrument.EMPTY_EQ_INDEX | 0x80 | 0–127, plus EMPTY_EQ_INDEX; None remains uneditable |
| AnalogInputParameters.dualMonoVolume | AnalogInputParameters.EMPTY_DUAL_MONO_VOLUME | 0xFF | 0–254, plus EMPTY_DUAL_MONO_VOLUME |
| ExternalParameters.bank | ExternalParameters.EMPTY_BANK | 0xFF | 0–127, plus EMPTY_BANK |
| ExternalParameters.programChange | ExternalParameters.EMPTY_PROGRAM_CHANGE | 0xFF | 0–127, plus EMPTY_PROGRAM_CHANGE |
| MIDIOutParameters.bank | MIDIOutParameters.EMPTY_BANK | 0xFF | 0–127, plus EMPTY_BANK |
| MIDIOutParameters.programChange | MIDIOutParameters.EMPTY_PROGRAM_CHANGE | 0xFF | 0–127, plus EMPTY_PROGRAM_CHANGE |
| CustomCC.cc (MIDI Out / planned standalone empty context) | CustomCC.EMPTY_CC | 0xFF | 0–127, plus EMPTY_CC; External rejects EMPTY_CC |
| CustomCC.value | CustomCC.EMPTY_VALUE | 0xFF | 0–127, plus EMPTY_VALUE |

The CustomCC.EMPTY_VALUE name is scoped to that field/class, not a global sentinel.
External's per-slot numbers 1–4 remain its default; MIDI Out and the planned empty
standalone CC use EMPTY_CC/EMPTY_VALUE. Prior null-based default decisions retain
their semantic meaning but would adopt these numeric values if approved.

### Validation, Preservation and Migration

- Reject null for these numeric authoring inputs after migration. Omitted/undefined
  constructor options mean default completion, not explicit unset. Setter/method
  assignments of undefined remain invalid. No compatibility aliases or dual null/
  numeric authoring path are planned for this unpublished API.
- Accept only each field's valid range and its own sentinel. Do not treat every FF
  byte as unset: USB volume, many parameters, Table transpose and FX arguments can
  legitimately use FF. Instrument EQ FF remains a stored outlier, not EMPTY_EQ_INDEX.
- Preserve other loaded numeric outliers through hydration, copying, cloning and
  writing, while rejecting newly authored invalid codes. Existing same-context
  and owner-aware validation still applies.
- Update adapters, writers, constructor validators, defaults and generated docs
  together. Recheck Groove swing/PPQ handling and analog send visibility: compare
  explicit sentinel values rather than null, truthiness or nullish coalescing.
  References must not index a bank when equal to their sentinel. Keep hidden sends,
  FX context and independent copying unchanged.
- Derive/document sentinel metadata from canonical schema evidence during future
  implementation; do not establish a second handwritten binary layout in TypeScript.
  Existing enum-backed unset entries (Phrase note, FM modA/modB, FX command) retain
  their numeric/EnumValue contracts and existing resolution/validation behavior.
- Proposed JSON/YAML uses numeric sentinels for these fields, with YAML comments
  where useful. Omission continues to mean default, not clearing. Reference-format
  approval is pending this API review; no format/runtime implementation is made.

### Separate Absence Cases

Unsupported None/MIDI Out components remain null/read-only and are not converted
to numeric sentinel objects. Unsupported row colors, unavailable derived displays,
and uninterpreted stored names also remain separate contracts. No global null
removal is proposed. Empty public names versus private FF slot-name bytes retain
their approved policy.

Unused Song MIDI mapping slots remain null entries in the fixed collection, cleared
through clearMIDIMapping. They are absent mapping objects, not numeric destinations;
do not manufacture placeholder mappings or apply these constants to them. Final
interchange representation for object absence remains a separate review concern.

### Future Implementation Checks

Test each sentinel via constructors and editing, adjacent invalid values, null and
undefined rejection, zero preservation, External CC restrictions, stored-outlier
read/copy/clone/write preservation, and byte-identical existing fixture round-trips.
Verify Groove conversion/swing, hidden sends and reference/FX context after clearing.
Check constants and types through the installed package in JavaScript and TypeScript.
This audit introduces no constants, schema changes, tests or runtime behavior.

## Retained Null Policy and Enum Exception Audit

Decision, 2026-11-30: retain null for explicit unset domain values. Withdraw all
field-specific and global sentinel-constant proposals above; their tables remain
historical byte-evidence notes, not implementation instructions. Readers/writers
translate per-field sentinels through the schemas. Omitted/undefined constructor
options mean default completion, not explicit clearing. JSON/YAML must retain
explicit null and must not omit it in a way that restores a default. Non-unset
enums remain numeric in the shared format without derived IDs or labels.

No null-removal migration, compatibility alias, UNSET constant or runtime change
is authorized. The earlier approved empty CustomCC/default policies continue to
use null. Unsupported components, unused mapping objects, uninterpreted names and
unavailable derived results remain distinct absence cases; they are not all M8
unset numeric fields.

### Current Enum-Backed Exceptions

Audited canonical enums for id: unset and the corresponding public model getters,
setters and resolvers. Shared schema components cover both supported firmware
ranges. These findings describe existing schema/API contracts, not new device
observations or proof that every catalog entry is selectable on every M8 page.

| Public field | Stored unset code | Current API | Consistency recommendation for later review |
| --- | --- | --- | --- |
| PhraseRow.note | FF | PhraseNote EnumValue includes unset; numeric authoring | Return EnumValue or null; accept null for unset in constructor/setter |
| FMSynthOperatorParameters.modA / modB | 00 | EnumValue includes unset; numeric authoring | Return EnumValue or null; accept null; preserve valid nonzero choices |
| TriggerEnvelopeParameters.source | FF | EnumValue includes unset; numeric authoring | Return EnumValue or null; accept null for the catalog's unset entry; default remains instrument 00 |
| FX.command (adjacent raw-byte exception) | FF | Numeric byte; resolver catalogs include unset | Review number-or-null command separately, preserving all other raw command bytes and existing context rules |

Evidence: sequencing_6_5_0.note and fx_command in the Song sequencing schema;
fm_synth_6_0_1.operator_mod_slot; modulation_6_0_1.trigger_source; common/fx_slot.ksy;
and per-instrument fx_command catalogs (including None). The latter are one FX
command case, not separate Instrument parameter fields. No other id: unset enum
families were found in the current canonical schemas.

The preceding numeric-field audit did not cover all enums: FM modulation's unset
code is 00, in addition to the numeric-field FF/Instrument EQ 80 cases. This is
another reason to retain semantic null rather than infer meaning from byte value.

### Genuine Values That Must Not Become Null

- Phrase note OFF at 80 is an explicit note-off event, distinct from an unset note.
- Modulator destination OFF at 00 and filter OFF at 00 are real enum choices.
- External port NONE, MIDI transport OFF, recording delay-kill NONE and channel
  OFF choices retain their existing enum/numeric semantics.
- TRIG ENV source 00 is instrument 00, including when that slot is unpopulated;
  FM modA/modB 00 instead means unset. Interpretation is field-specific.
- None remains an Instrument type/object. Unsupported components remain absent;
  the None type is not a null instrument slot.
- Disabled Scale/Chord intervals retain their values and enablement state.
  Unknown enum codes retain their numeric identity; they are not null.
- FX commandDisplay may return --- for missing context or an unknown command.
  Only the actual FF command is unset. Never erase commands when their labels
  cannot be resolved. FX.value remains numeric and must survive clearing a command.

### Historical API Questions — Resolved by the Accepted Contract Below

The null policy is accepted; concrete enum/FX signature changes are recommendations,
not implemented or fully approved APIs. Review resolveNote, resolveModA/resolveModB,
resolveSource and FX.resolveCommand/setCommand together. Determine whether these
public semantic resolvers return null for numeric/name unset input and accept null
as input; update every .value consumer and installed-package type check accordingly.
Keep schema-level parsing and catalogs faithful to stored codes, and retain unknown
non-sentinel codes through reads/clones without authoring them as known choices.

Review whether raw numeric sentinel input is normalized or rejected by semantic
setters instead of introducing accidental dual representations. Preserve valid
OFF choices, explicit null in interchange, ownership, fixed mapping slots and
lossless writer behavior. Existing fixtures and tests should exercise all three
enum families plus FX context-loss fixtures; request new evidence only for actual
unproven device claims. No new fixtures, implementation, schema edits or commits
are part of this documentation audit.

## Accepted Nullable Field and Resolver Contracts

Accepted design, 2026-11-30; implementation remains deferred. This resolves the
signature and sentinel-normalization questions in the preceding enum audit.

| Field | Getter | Constructor/setter input | Resolver input and result |
| --- | --- | --- | --- |
| PhraseRow.note | PhraseNote or null | number or null | resolveNote(number/string/null) returns PhraseNote or null |
| FMSynthOperatorParameters.modA / modB | EnumValue or null | number or null | resolveModA/B(number/string/null) returns EnumValue or null |
| TriggerEnvelopeParameters.source | EnumValue or null | number or null | resolveSource(number/string/null) returns EnumValue or null |
| FX.command | number or null | number or null | resolveCommand retains existing contextual results, plus null for unset |

Null is the only public result representing unset. Constructors, setters and
resolvers normalize each field's stored sentinel to null: Phrase note FF, FM
modulation 00, TRIG ENV source FF, FX command FF. This is intentional normalization,
not a backward-compatibility shim. Numeric setters do not accept strings; use
resolvers for canonical IDs and exact labels. Resolvers accept null and return
null for it, for the numeric sentinel, and for the canonical unset ID or existing
exact unset label. Existing known-choice validation remains in place for the
three enum-backed fields. Unknown non-sentinel numeric codes remain inspectable
through resolvers and lossless reading/copying/cloning, but are rejected when
newly assigned to those fields. Low-level Kaitai records/catalogs retain codes.

FX retains its distinct raw/named contracts: command assignment accepts raw
non-sentinel bytes, preserving unresolved or unknown command semantics.
setCommand retains named selection with actual Instrument/modulator context and
additionally accepts null to clear without needing context. resolveCommand(null),
resolveCommand(FF) and unset-name resolution return null; other codes retain
existing contextual resolution. Clearing changes only command, never FX.value.
Losing context must not rewrite bytes. commandDisplay still returns --- for unset
or unavailable labels; display text is not an unset test. FX.value remains numeric.

Valid OFF/NONE choices remain enum/numeric values. In particular TRIG ENV source
00 is instrument 00, while FM modulation 00 is unset. JSON/YAML retains explicit
null for unset and numeric values for present enums; omitted/undefined constructor
options still mean default completion. No generic sentinel constants are added.

Future implementation must update every resolver .value consumer, public overload,
constructor input, formatter, fixture regression and installed-package type check
consistently. Preserve schema context, ownership, outliers and binary round-trips.
No code, schemas, data files or serialization APIs change in this review.

## Accepted Numeric References and Explicit Null Contract

Accepted: assigned references remain numeric slot indices in the shared JSON/YAML
representation, preserving existing API names such as chain, phrase and instrument.
For example chain: 10 refers to Chain 0A; phrase: 15 refers to Phrase 0F;
instrument: 0 refers to instrument 00. Unset references are explicit null, not
omitted properties and not serialized raw sentinel codes. Omitted/undefined
constructor inputs retain default-completion semantics, not explicit clearing.

Referenced resources remain in their owning banks rather than being duplicated
inline. Import reconstructs owner links and the existing shared Song/Instrument
Table relationship; do not serialize cyclic owner pointers. This changes neither
reference validation nor existing rules for unpopulated referenced slots. Existing
stored-outlier preservation follows the accepted preservation contract.

This resolves the reference-format decision. Standalone EQ role/profile selection
is resolved in the accepted decision below. No runtime, schema or serialization implementation changes
are made by recording this contract.

## Accepted EQ Profile and Standalone EQBand Construction

Accepted: standalone EQ authoring may specify a constructor-only profile chosen
from instrument, mixer, modFX, delay or reverb. Complete that profile's verified
M8 defaults before applying validated partial band overrides. For example,
new EQ({profile: 'delay', lowBand: {frequency: 600}}) retains Delay's remaining
default settings. Instrument and Mixer currently share values, but retain distinct
role names. The profile is an initialization choice, not a permanent EQ subtype,
assignment restriction or editable property.

Without a profile, standalone EQ construction requires three complete band inputs
(or existing EQBand instances copied independently). Standalone EQBand continues
to require complete inputs because neither its EQ role nor band position can be
inferred. Callers can obtain a role-specific band from a profile-created EQ.

Parent construction selects the appropriate profile automatically before applying
plain partial options. Existing EQ/EQBand instances are copied losslessly with no
redefaulting or role-based normalization. Constructor-only profile selection does
not replace exact document schema context or imply file provenance. Full serialized
EQ data needs no persisted profile to reproduce its values. No implementation or
public declarations change in this review.

## Constructor Defaults Implementation Readiness

The default-policy and API decisions reviewed in this document are resolved.
Earlier open questions and withdrawn proposals are historical; the accepted
contracts supersede them. No additional device fixtures are currently required
to begin. Evidence remains bounded by the documented firmware observations.

Recommended implementation sequence:

1. Define and validate the shared object representation and canonical YAML default
   data, generating equivalent JSON. Use Kaitai-decoded fixtures and explicit
   approved policy overrides as verification. Specify concrete format fields and
   evidence annotations as part of this foundation; no separate defaults dialect.
2. Implement the accepted nullable enum/FX contracts with regression coverage,
   before consumers and defaults depend on their new signatures. Preserve raw FX
   behavior and low-level stored codes.
3. Add typed default completion, shared sequencing/parameter helpers and contextual
   EQ defaults; preserve Scale's existing behavior, fixed sizes and independent copies.
4. Apply defaults to Instrument types and their children, including CustomCC owner
   restrictions and shared modulator defaults, then Theme and Song components.
5. Complete Song construction, private FF empty-slot name encoding and shared Table
   ownership. Verify no-override and partial-override construction against both
   supported schema fixtures and the established writer regression suite.

Each implementation slice must keep strict invalid-input errors, stored-outlier
hydration/copy/clone preservation and atomic ownership/context validation. Test
omission versus explicit null and other falsy values, fixed collections, independent
siblings, role-dependent defaults and installed-package JavaScript/TypeScript use.
Run both repositories' verification and regenerate affected documentation.

Public JSON/YAML serialization/deserialization, including the optional preservation
extension, remains future work using the same representation. Its implementation
is not a prerequisite for default construction. This readiness review authorizes
no code, data generation, commits or runtime changes by itself.

## Shared Format Foundation Integration

The canonical repository owns actual YAML default objects, generated equivalent
JSON, JSON Schema and fixture-evidence checks. This repository's source snapshot
now includes defaults and object-format artifacts. Generation runs the canonical
check and copies defaults.json into generated/; the private package includes that
asset without a YAML runtime dependency or public export.

Regression tests compare every document against existing domain readers using its
recorded fixture observations, normalizing only accepted enum/FX null semantics
and initial-name/directory policies. They also check independent JSON values and
installed-tarball availability. No constructor starts consuming defaults in this
slice; all existing reading, editing, copying and writing contracts remain intact.
The format's validated authoring subset is not a general consumer deserializer;
lossless preservation imports and contextual active-mapping reconstruction remain
future work.

## Initial Constructor Integration: Scale and Theme

Theme now supports new Theme() and partial named color inputs such as
new Theme({textTitles: {r: 0}}). Missing/undefined channels inherit their role's
canonical RGB defaults. Standalone Color remains a complete-input constructor.
Scale and ScaleInterval retain existing default semantics but obtain those values
from the generated canonical JSON. Schema context is selected before defaults;
there is no implicit latest-layout fallback.

The private lookup returns detached data. Constructors still validate all supplied
options and create independent owned children. Complete instance copies and
hydration preserve stored values/private encodings; writers do not invent public
settings. Regression checks compare default file bytes against both firmware
fixture sets, exercise partial/falsy/invalid inputs and independence, and run
construction from an installed tarball. Existing writer checks retain the stored
outlier, padding and provenance coverage.

Scale/Theme can integrate independently of nullable enum changes. That prerequisite
is next before broader component, Instrument and Song constructor completion.
Public JSON/YAML serialization remains deferred. This slice is not committed.

## Nullable Enum Contract Implemented

PhraseRow.note, FM operator modA/modB and TRIG ENV source now expose null for
unset. Numeric constructors/setters normalize the field-specific sentinel;
resolvers also normalize null and canonical unset IDs/exact labels. Unknown
non-sentinel codes remain inspectable and losslessly copyable, but cannot be
newly assigned to these enum controls. Note-off and TRIG source instrument 00
remain meaningful choices.

FX.command now returns numeric bytes or null. Raw unknown commands remain valid;
setCommand(null) clears only the command and leaves the argument untouched.
resolveCommand returns null for unset. Phrase/Table resolveFX reports an explicit
unset status, keeping it separate from missing context and unknown commands;
commandDisplay remains --- for all three cases. Nested storage validation and
writers privately restore the correct sentinel without changing original bytes.

Regression coverage includes every byte's resolver/authoring behavior, JavaScript
and TypeScript null contracts, installed-package use, fixture copies and writer
round-trips. Kaitai decoding verifies explicit clears in both layouts. No new
fixture or hardware observation was needed. Constructor default completion for
remaining components remains next; no new defaults or serializer APIs are added
in this slice. The nullable implementation is not committed.


## Contextual EQ Constructor Defaults Implemented

EQ now accepts the approved constructor-only profile and partial band overrides.
All five profiles consume canonical JSON for the shared 6.5.0 EQ component used
by both supported Song schemas. Fixture comparisons cover both firmware sets.
Omitted/undefined fields inherit defaults; zero remains explicit and null is
invalid. EQ without a profile and standalone EQBand require complete inputs.
Instances copy independently and preserve stored outliers without redefaulting.

This slice adds standalone EQ construction only. Parent constructors will select
their EQ roles when their own defaults are applied. Remaining sequencing,
parameter, Instrument and Song defaults remain pending. Public interchange
remains deferred. This EQ slice is uncommitted; the nullable prerequisite is
committed in the preceding slice.


## FX and Table Constructor Defaults Implemented

FX, TableRow and Table consume canonical Song default data for their shared
sequencing component. Omitted/undefined options complete empty FX, zero transpose,
unset volume and sixteen independent rows. Explicit controls retain validation;
setters do not acquire reset-by-undefined semantics. Supplied row collections stay
fixed, complete and non-sparse. Copies preserve stored values and destination context.

Tests compare standalone and Song tables in both firmware fixture sets and verify
unchanged writer bytes after replacement. Other sequencing constructors, parameters,
Instruments and Song completion remain pending. This slice is uncommitted; EQ
profiles are committed. No new firmware observations or interchange APIs are added.


## Phrase Constructor Defaults Implemented

Phrase and PhraseRow now use canonical shared sequencing defaults, with unset
note/instrument/volume cells, empty FX and sixteen independent rows. Omitted and
undefined options default; explicit zero/null validate normally. Supplied collections
remain complete and fixed, including Song phrase banks. Strict setters and
lossless copy/hydration remain intact; context is provided by the destination.
Fixture checks cover both firmware layouts and unchanged Song writer bytes.

This slice and the preceding FX/Table slice remain uncommitted. Chain and Groove
construction, other shared parameters, Instruments and Song completion remain
pending; no new firmware claims or interchange APIs are introduced.


## Chain Constructor Defaults Implemented

ChainRow defaults to a null phrase reference and zero transpose; Chain creates
sixteen independent rows from canonical shared sequencing data. Partial options
use defaults only for missing/undefined fields. Explicit null and zero retain their
meaning, while setters remain strict. Supplied Chain rows and Song chain banks
reject holes and undefined entries. Copies preserve stored values and references.
Both firmware DEFAULT fixtures verify values and unchanged Song writer output.

This and the preceding sequencing defaults remain uncommitted. Groove defaults,
other shared parameters, Instruments and Song constructor completion remain next.


## Remaining Constructor Defaults Implemented

The implementation now consumes the canonical generated JSON for
Groove, shared Instrument controls, all six modulator parameter families and
owner-bound modulators, all eight Instrument types, MIDI settings, Mixer/Effects,
SongRow and complete Songs. This supersedes earlier pending-status checkpoints;
their evidence and decision history remain intact.

Omitted or undefined constructor fields use defaults; explicit zero, false and
supported null values remain overrides. Parent context selects global EQ profiles,
zero input sends, numbered MIDI input channels and External CC slots. Standalone
CustomCC defaults to the nullable MIDI Out policy. TRIG ENV source remains 00,
independent of its owner. Schema-sensitive constructors require explicit context,
including Hypersynth SHAPE availability. New object names are empty and Song
directory defaults to `/Songs/`.

Supplied collections must have every entry at the required size; partial scalar
options inside present entries are allowed. Children are independent. Reading,
copying and cloning bypass default completion and retain stored outliers and
private encoding. Setters remain strict and do not treat undefined as reset.
Empty Song None slots expose an empty name while privately writing FF name bytes;
standalone None encoding is unchanged.

Context-dependent exceptions remain explicit: Color requires RGB components,
standalone EQ requires a profile or complete bands, EQBand requires its controls,
standalone MIDI input tracks require a channel, and active MIDI mappings require
their Song context and explicit mapping inputs. Unused mapping slots remain null.

Regression coverage compares fresh construction with every canonical Instrument,
Song and modulator default document, reconstructs default Instrument fixtures
byte-for-byte, and checks fresh Song writes, independent copies, strict setters,
fixed collections and retained hidden bytes. The historical WRITE_NEW synthetic
fixture retains its original zero-filled empty-slot names; its reconstruction
check explicitly accounts for the approved FF-name policy. No fixture is rewritten
and no new hardware behavior is claimed. Public JSON/YAML interchange remains
deferred; this work adds no serialization API or schema layout change.

Validation: 1,666 regression tests and installed-tarball CommonJS/ESM and TypeScript
checks passed. API documentation regenerated with 193 exports, 154 contracts,
238 pages and 17,637 local links checked. The full verification run found a
constructor-overload presentation issue; after its documentation-only fix,
`npm run docs:render` passed. Canonical repository `npm run verify` also passed.


## Scale Interchange Follow-On

Scale JSON/YAML import/export now uses readScale/writeScale format options with
binary defaults, complete object documents, and optional current-byte preservation.
The canonical object-format schema supplies structural validation; the binary
reader and validated setters establish preservation correspondence and safe edits.
This does not change constructor defaults or enable other file-type text formats.
See [the Scale guide](scale-guide.md#exchange-json-or-yaml).

## Remaining File JSON/YAML Support and Representation Review

Historical checkpoint before value/label export. Its numeric-only and no-label
statements were superseded by the enum implementation recorded below; see the
[current guide](file-format-guide.md#enum-values-and-labels).

Theme, all Instrument variants and both Song schemas now follow Scale's explicit
format options; readM8 routes text by kind. Shared option types replace Scale-only
names without compatibility aliases. Snapshot imports preserve private bytes and
stored outliers without source provenance. Public constructors validate complete
semantic-only documents. Unknown PPQ text representation was rejected by the user;
binary preservation remains intact.

The representation review checked canonical field projection, numeric enums/null,
decimal units, complete banks, 1–8 track keys, no duplicate embedded Tables and no
derived labels, caches or owners. Nullable MIDI mappings now use the same schema
projection as other objects. Complete Song banks are intentionally verbose; a
consumer review of real exports remains useful before considering any separate
sparse representation. Existing historical evidence remains unchanged.

## M8-Style YAML Number Presentation

Canonical field annotations select hexadecimal controls and decimal quantities;
the packaged writer shares the canonical formatter. All 256 byte values and
mixed decimal/boolean/null/string values have semantic parse-equality checks.
Fixture round-trips and edited mixed-field Songs cover binary equality. Canonical
defaults are reformatted without semantic JSON changes. No format-version change,
coercion, new option, or backward-compatibility alias is introduced.

### Next Review: Enum Serialization and Deserialization

Historical pending-review note, now superseded by the implemented contract below.

Finish the current JSON/YAML implementation and verification, then revisit enum
representation with the user. Keep numeric enums and explanatory YAML comments
for now. Hex formatting is presentation only; no alternative enum input/output
contract is approved by this follow-up.

### Enum Representation Review Implemented

Recognized choices now export value/label objects, unknown stored codes export
value-only objects, and unset remains null. All approved input forms normalize
before authoring validation. Fixed catalog metadata comes from the shared schema;
MIDI parameter labels use final Song context before installation. Mismatched,
unknown and ambiguous labels reject without guessing. Numeric defaults remain
valid compact input, while public exports always use the canonical readable form.
FX command and argument semantics remain unchanged. Shared schema definitions
avoid repeating full enum catalogs across instrument variants and Song banks.

### Final Interchange Coverage Audit

The enum representation review above supersedes the earlier numeric-only
next-review note. The [interchange coverage audit](interchange-coverage-audit.md)
maps all fixtures to existing binary/JSON/YAML tests and records edited-document
and rejection gaps. Next priorities are complete Song text fixture regressions,
format/schema parity for edits and rejections, then the final representation
sanity review. Existing fixtures are sufficient; no implementation changes were
made during this audit.

### Whole-Song Interchange Regression Follow-Up

`test/song-format.test.cjs` now automatically discovers all portable Songs and
retained binary artifacts in both firmware directories. All 103 inputs receive
JSON and YAML byte-exact round-trip checks. Inventory guards prevent silent
shrinkage, and new filenames are automatically tested. The coverage audit and
matrix are updated; synthetic and superseded evidence keeps its original status.
Next remain edited-document/rejection parity and representation sanity review.

### Edited-Document Interchange Follow-Up

Edited documents now run through both JSON and YAML across all Instrument types
and both supported Instrument/Song schema contexts. Independent public API edits
supply expected bytes, and invalid edits leave the source and successful imports
unchanged. Existing owner-aware, unknown-code and replacement edit scenarios now
include YAML; fresh semantic-only Instrument construction does too. The coverage
audit records remaining context combinations and rejection-boundary gaps.

### Context-Sensitive Interchange Follow-Up

Both text formats now have both-schema tests for indexed instrument replacement,
modulator type/slot changes, mapping labels, and Song resource replacements.
The tests exposed an import-order bug: context preparation tried to restore old
mappings after their instrument was replaced. Preparation now defers mapping
edits until final owners exist; final labels and mappings retain normal validation
and duplicate checks. A complete document explicitly supplies final mappings or
null. No public API, schema, fixture, or format-version change is introduced.


### Text Rejection Coverage Follow-Up

Existing fixtures and compact synthetic documents now cover snapshot schema
mismatches, weighted YAML alias/node limits, unknown PPQ rejection, and typed/
generic reader error-path parity. A shared root check fixes readM8's non-object
root path to match typed readers. Binary preservation and constructor defaults
are unchanged. See the interchange coverage audit for scope and verification.
