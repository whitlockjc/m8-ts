# Modulator Guide Before Consolidation

Historical review record from reader commit 0a05f41. Use the
[current Modulator guide](../modulator-guide.md) for usage.

Each active instrument owns four fixed modulator slots. None has no modulators.
The six concrete classes are AHDEnvelope, ADSREnvelope, DrumEnvelope, LFO,
TriggerEnvelope and Tracking. Modulators expose common destination and amount
controls plus a typed editable parameters object. The former settings property
is removed, including from legacy modulation adapters.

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

Destination assignments are integer nibbles (0–15); amount accepts 0–255. Envelope controls and LFO frequency also accept 0–255;
Tracking LOW/HIGH accept 0–127, following the verified authoring limits. Enum assignments additionally
require membership in their applicable catalog.
Unknown enum codes retain their numeric value without invented labels. Numeric
setters do not clamp or coerce values. Invalid assignments throw M8ValidationError
without changing state. These runtime checks also protect JavaScript callers.

Each modulator exposes a read-only instrument reference. Destination labels are
derived from that actual owner's catalog; callers cannot supply a conflicting type.
Instrument cloning binds copied modulators to the copied instrument.

| Class | Typed parameter fields |
| --- | --- |
| AHDEnvelope | attack, hold, decay |
| ADSREnvelope | attack, decay, sustain, release |
| DrumEnvelope | peak, body, decay |
| LFO | oscillator, trigger, frequency |
| TriggerEnvelope | attack, hold, decay, source |
| Tracking | source, lowestValue, highestValue |

Parameter classes use names such as LFOParameters and AHDEnvelopeParameters.
Their constructors accept complete numeric *ParametersOptions inputs or an
existing parameter instance. Enum fields (oscillator, trigger, source) have
numeric setters and immutable named-value getters. No defaults are inferred.
Use the owning instrument to construct and install a modulator. The parameter
class selects the concrete modulator type, and its values are copied.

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
getModulator returns the installed modulator union; narrow with instanceof or type.
Indices must be integers 0–3. NONE rejects both operations. Replacement validates
all inputs before changing the slot. The four-slot collection is stable and read-only;
retained collection references reflect replacements.
Direct collection assignment, resizing, and owner reassignment are unsupported.

A modulator's type remains fixed. Edit its parameter fields or assign a matching
parameter-class instance to install an independent copy. Replace the modulator
slot through setModulator to change its type. Direct modulator constructors also require an
actual active Instrument, never an instrument-type string, and do not install a slot.
clone() returns an independent, uninstalled modulator with the same owner context.
A replaced modulator likewise retains its owner context but no longer affects the
slot. Instrument clones bind independent modulators to the cloned instrument.
Original source bytes remain unchanged; no writing support is introduced.

## Looking Up Named Controls

Use modulator.resolveDestination(codeOrName) to resolve against its actual owner,
then assign the result's value to destination. For lookup before construction,
use the concrete instrument class, such as FMSynth.resolveDestination('MOD 3').
LFOParameters.resolveOscillator/resolveTrigger, TriggerEnvelopeParameters.resolveSource
and TrackingParameters.resolveSource search fixed catalogs without an instance.
All follow the [shared resolver contract](../instrument-guide.md#resolving-named-values-before-editing).

Enum authoring enforces known oscillator, trigger, source and owner-specific
destination options. Resolvers still inspect unknown numeric codes. Readers
and clones preserve unknown file choices; setters and new numeric constructors
reject them atomically. Non-enum controls remain independently editable on an
object carrying unknown choices. See the [lossless-read contract](../instrument-guide.md#lossless-reads-versus-validated-enum-authoring).

All active instruments expose the same `ModulatorSlots` type: four fixed
`AnyModulator` entries. There are no instrument-specific collection aliases.
Destination validation still uses each modulator's actual owner.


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
