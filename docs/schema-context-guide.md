---
title: Schema Context
---

## Select a Layout

A schema version describes an M8 file layout. A firmware version identifies an
M8 release that uses those layouts. They are different version spaces.

New Song and Instrument objects require an explicit selection as the second
constructor argument. Effects, ModFX, SongRow, and HypersynthParameters use the
same contract when constructed independently:

```ts
const instrument = new Sampler(completeSamplerOptions, {firmwareVersion: '6.6.x'});
const equivalent = new Sampler(completeSamplerOptions, {schemaVersion: '6.0.2'});
```

Use either `schemaVersion` or `firmwareVersion`, never both. Firmware selectors
accept numeric exact releases such as `6.6.3` and minor ranges such as `6.6.x`.
Resolution uses the registered firmware family; it does not claim that every
patch release has been independently verified. Letter suffixes, major ranges,
unknown versions, and `latest` are rejected. {@link findSchemaVersion} exposes
the same firmware-family lookup for callers that only need the layout version.

Scale and Theme currently have one registered layout each and may omit the
selector. Explicit selection remains available. If another layout is registered
in the future, fresh construction without a selector will reject ambiguity,
rather than silently changing its meaning to the newest layout.

## Inspect Context and Provenance

Every affected object exposes a read-only, frozen {@link SchemaContext} through
`schema`: `kind` identifies the owning file family, `version` its schema version,
`component` the domain component, and `id` its context identity. Nested components
use their owning file's version: ModFX uses the Song layout; HypersynthParameters
uses the Instrument layout. The identity is not a filesystem path.

`metadata` describes original input, when available. It does not select the
object's layout. Readers attach original bytes and source versions; constructors
do not accept fabricated source metadata. Edits never rewrite those bytes.

A copy constructor retains schema context and independently copies content.
`clone()` also retains source provenance. An explicit selector on a copy must
resolve to the same layout. See [Behavioral Contracts](contracts.md) for copying,
stored outliers, and validation errors.

## Owned Components

Plain nested options inherit the parent's required context. Existing instances
must match that context before they are independently copied. Replacement is
atomic: a mismatch leaves the old object, collections, and MIDI mappings intact.

| Parent | Context-aware children |
| --- | --- |
| Song | Instruments, Scales, Effects, SongRows |
| Instrument | HypersynthParameters, when applicable |
| Effects | ModFX |

The generated registry derives Song-to-Instrument and Song-to-Scale relationships
from canonical Kaitai imports. It also derives the Hypersynth shape field,
ModFX type catalog, and row-color availability from the selected schema.

| Firmware family | Song | Instrument | Scale | Theme |
| --- | --- | --- | --- | --- |
| 6.5.x | 6.5.0 | 6.0.1 | 4.0.1 | 1.0.2 |
| 6.6.x | 6.6.2 | 6.0.2 | 4.0.1 | 1.0.2 |

Unchanged components such as EQ, Mixer, Delay, Reverb, Chord, FX and the other
instrument parameter classes do not acquire an artificial version. Modulators
continue using their owning instrument for destination interpretation.

## Multiple Versions and Future Support

One set of domain classes supports all registered layouts in the same runtime.
The main branch retains that support; firmware-specific branches and duplicate
version-specific classes are unnecessary. A selector never requests conversion.
Incompatible instances are rejected even when their current values happen to fit
both layouts. writeScale, writeTheme and writeInstrument (Sampler, Wavsynth, Macrosynth, FMSynth, Hypersynth, External, MIDI Out and None) use their objects' schema contexts without conversion
or a writer version override.
Conversion and writers for other file kinds remain deferred.

When adding support, first establish fixture evidence and update the canonical
schemas and firmware registry. Regenerate the reader's context manifest, then
review new fields, catalogs, defaults, and changed component relationships. Extend
the affected adapters and validation only where semantics actually differ. Add
regressions for selection, parent inheritance, incompatible replacement, and
lossless reading/cloning in both old and new contexts. Registering a version alone
does not establish support for newly introduced semantics.
