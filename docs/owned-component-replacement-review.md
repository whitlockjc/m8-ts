# Owned-component replacement review

The remaining named owned-component replacements now follow the established
copy-on-assignment contract. This is an API contract verified with existing
6.5.x/6.6.x fixtures and synthetic invalid/outlier inputs, not a new claim about
firmware behavior or file writing.

| Assignment | Accepted instance | Context retained |
| --- | --- | --- |
| `external.parameters` | `ExternalParameters` | External CC policy |
| `midiOut.parameters` | `MIDIOutParameters` | MIDI Out CC policy |
| Each modulator's `parameters` | Its matching Parameters class | Instrument owner, modulator type, destination and amount |
| `external.parameters.cca` through `ccd` | `CustomCC` | External CC policy |
| `midiOut.parameters.cca` through `ccj` | `CustomCC` | MIDI Out CC policy |
| Each of Theme's thirteen named colors | `Color` | Existing Theme metadata |

Assignment validates before replacing the component and installs an independent
copy, including assignment of the currently installed instance. Retained old
references stay detached. Plain options, wrong classes and forged instances are
rejected without changing the installed component. Constructors continue to
accept their documented options; replacement setters require instances.

Stored unknown codes and numeric outliers survive copying within the same
context. Fresh authoring and field setters retain their existing limits. Custom
CCs copied across External/MIDI Out contexts must satisfy the destination policy:
External rejects an unset CC number, while MIDI Out permits it. This avoids
silently importing invalid data from a different authoring context.

```js
external.parameters = otherExternal.parameters;
external.parameters.cca = otherExternal.parameters.ccb;
const lfo = sampler.getModulator(0); // an LFO in this example
lfo.parameters = otherLFO.parameters;
theme.background = anotherTheme.background;
```

The source objects can then be edited independently. Instrument/Song/Theme clones
also own independent copies. Parameter assignment does not replace an instrument
slot or clear MIDI mappings, and source-byte metadata remains original provenance.

## Scope and remaining review

This completes this pass of named owned-component references. Fixed collections
keep their established slot replacement APIs and stable sizes; derived references
such as the selected Scale remain derived. Fixed nested collections (FM operators,
chords/intervals, MIDI input tracks and Mixer tracks) are separate collection API
review topics, not implicit whole-component setters added by this pass. Existing
error consistency, display conventions and final documentation organization
follow-ups remain open. No compatibility aliases or writer are introduced.
