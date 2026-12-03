---
title: Editing and Cloning Modulators
---

# Editing and Cloning Modulators

Each active instrument owns four fixed modulator slots; None has none. Modulators
expose destination and amount controls plus a typed, editable parameters object.
These CommonJS examples run in page order from the built repository root.
Shared validation and copying rules are in [Behavioral Contracts](contracts.md).

## Edit an Instrument's Modulators

```js
const {readInstrument, LFO, LFOParameters} = require('./dist/src');
const fs = require('node:fs');
const instrument = readInstrument(fs.readFileSync('SAM_PARAMS.m8i'));
const modulator = instrument.modulators[0];
modulator.destination = 3;
modulator.amount = 0x80;
console.log(modulator.destination.label); // LOOP ST, from the Sampler catalog
const copy = modulator.clone();
copy.amount = 0x40; // The original remains 0x80
```

Each modulator exposes a read-only instrument reference. Destination labels and
validation use that actual owner's catalog; callers cannot supply a conflicting
type. Amount accepts integers 0–255. Destination setters accept only known values
from the owner's catalog within 0–15. Unknown stored codes retain their numeric
value without invented labels.

| Class | Typed parameter fields |
| --- | --- |
| AHDEnvelope | attack, hold, decay |
| ADSREnvelope | attack, decay, sustain, release |
| DrumEnvelope | peak, body, decay |
| LFO | oscillator, trigger, frequency |
| TriggerEnvelope | attack, hold, decay, source |
| Tracking | source, lowestValue, highestValue |

Envelope numeric controls and LFO frequency accept integers 0–255. Enum fields
(oscillator, trigger, source) have numeric setters and immutable named-value
getters; authoring requires membership in their applicable catalogs. Invalid
edits leave state unchanged. See
[Construction and Validation](contracts.md#construction-and-validation).

### Tracking Endpoints

TrackingParameters.lowestValue and highestValue accept integers 0–127, based on
the 6.6.3C UI check. Reads and copies preserve stored endpoints above 127. Editing
one endpoint does not normalize the other; source and amount edits also leave
endpoints intact. No LOW/HIGH ordering rule was observed or added.

## Install or Replace a Modulator

Parameter classes such as LFOParameters accept optional numeric
*ParametersOptions overrides or an existing parameter instance. Omitted fields use
the verified M8 defaults. TRIG ENV source defaults to instrument 00, regardless
of the owner. Use the owning instrument to construct and install a modulator; the
parameter class selects its concrete type, and its values are copied.

```js
const lfo = instrument.setModulator(0, 3, 0x80, new LFOParameters({
  oscillator: 0, trigger: 0, frequency: 0x10,
}));
lfo.parameters.frequency = 0x20;
console.log(lfo.instrument === instrument); // true
const retrieved = instrument.getModulator(0);
if (retrieved instanceof LFO) retrieved.parameters.frequency = 0x10;
```

setModulator returns the concrete class inferred from its parameter class.
getModulator returns the installed modulator union; narrow with instanceof or
type. Indices are integers 0–3. None rejects both operations. Replacement validates
all inputs before changing the slot.

All active instruments expose ModulatorSlots: four fixed AnyModulator entries.
The collection is stable and read-only; retained references reflect replacements.
See [Fixed Collections and Addressing](contracts.md#fixed-collections-and-addressing).

A modulator's type remains fixed. Edit its parameter fields or assign a matching
parameter-class instance to install an independent copy, retaining owner, type,
destination, and amount. Use setModulator to change the modulator type.

## Looking Up Named Controls

Use modulator.resolveDestination(codeOrName) against its actual owner, then assign
the result's value to destination. Before construction, use the concrete instrument
class, such as FMSynth.resolveDestination('MOD 3'). Fixed catalogs use static
resolvers: LFOParameters.resolveOscillator/resolveTrigger,
TriggerEnvelopeParameters.resolveSource, and TrackingParameters.resolveSource.
TriggerEnvelope source is null when unset; null, FF and its unset name/label resolve
to null. Instrument source 00 remains a value. Assign a resolved source with
`parameters.source = TriggerEnvelopeParameters.resolveSource(input)?.value ?? null`.
Tracking source has no unset choice and retains its non-null contract.
See the [shared resolver workflow](instrument-guide.md#resolving-named-values-before-editing).

Resolvers can inspect unknown numeric codes. Reads and copies preserve unknown
choices; setters and new numeric constructor inputs reject them. Other controls
remain independently editable without normalizing those choices. See
[Construction and Validation](contracts.md#construction-and-validation).

## Copy Without Changing Ownership

clone() returns an independent, uninstalled modulator with the same owner context.
Direct modulator constructors also require an actual active Instrument, never an
instrument-type string, and do not install a slot. A replaced modulator retains
its owner context but no longer affects the slot. Instrument cloning binds
independent modulators to the cloned instrument.

Existing parameter instances can be copied losslessly, including unknown enums
and stored endpoints outside authoring limits. Plain numeric options must meet
those limits. Replacing parameters detaches the old parameter object. See
[Copying and Replacement](contracts.md#copying-and-replacement).

Original source bytes remain unchanged by edits; see
[Metadata and Schema Versions](contracts.md#metadata-and-schema-versions).
