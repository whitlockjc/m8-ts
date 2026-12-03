> Current state: all six generic snapshots in this review are removed. See the
> completion records and Song guide for the current API. Earlier findings record
> the rationale; domain-specific helpers remain.

> Implementation update: Mixer/input cleanup below is complete. The original
> review is retained for rationale. Effects snapshot removal is now implemented.

# Remaining display API review

Reviewed after the owned-component replacement batch (reader `904c223`, canonical
`8d7c814`). This is a source/API review using existing recorded evidence; it adds
no firmware claims, fixtures or runtime changes.

## Historical findings before Mixer/input cleanup

At the initial review, six domain classes exposed generic `.display` snapshots:

| Class | Current contents | Proposed treatment |
| --- | --- | --- |
| Mixer | mix, track volumes, sends, limiter amount, DJ cutoff, OTT amount as hex | Remove snapshot; use `display.hex` on numeric properties. |
| USBInputParameters | volume/sends as hex and constant `sendsVisible: true` | Remove snapshot; direct numeric fields and `display.hex` suffice. |
| AnalogInputParameters | volume/sends as hex, null volume rendered as `--`, conditional dual-mono sends | Remove generic snapshot but retain the visibility rule explicitly; hidden stored sends must remain accessible. |
| ModFX | type value/label, depth:frequency, width/send as hex | Use existing type EnumValue and numeric controls; decide whether the paired UI formatting needs a descriptive helper. |
| Delay | timeLeft:timeRight, feedback/width/send as hex | Use numeric controls; decide whether paired time formatting needs a descriptive helper. |
| Reverb | decay:shimmer, depth:frequency, roomSize/width as hex | Use numeric controls; decide whether paired UI formatting needs descriptive helpers. |

Recommended next implementation: remove the Mixer/USB/analog snapshots together.
Expose `analog.dualMonoSendsVisible` as a read-only computed boolean (equivalent to
`analog.dualMonoVolume !== null`). Consumers render unset volume as `--` and use
`display.hex` for present values. Keep `analog.dualMonoSends` as the actual owned
send object even when hidden. Left analog and USB sends are always visible under
the existing observed contract; no constant visibility getters are necessary.

Remove the public `MixerDisplay` and `AnalogInputDisplay` result types with those
snapshots, without aliases. Internal adapters may still construct legacy-shaped
comparison records for fixture regressions; those are not public API contracts.
`mixerInputState` and `mixerStateOf` currently read public display getters and must
be changed to derive their internal snapshots directly. This is necessary to keep
lossless cloning and regression checks independent of presentation APIs.

The Effects pairing decision is separate: colon-separated fields reflect actual
screen composition, but no physical-unit conversion. Prefer formatting at the
rendering layer unless a reusable domain-specific helper materially improves use.
Do not reintroduce a getter for each ordinary hex byte. Unknown ModFX type values
must retain their numeric fallback rather than acquiring a guessed label.

## Preserved boundaries

Scale tuning, ScaleInterval offsets/disabled text, FM ratio formatting, Sampler
mode/slice labels, FX context resolution and note names have distinct domain
meaning and are not automatically removed by a generic-display cleanup. Existing
EnumValue labels and display.hex/decimal/boolean remain unchanged.

Instrument and modulator `.parameters` remain useful for variant-specific types.
Effects were already flattened; Mixer controls are already directly exposed or
owned named groups. This review found no further `.parameters` wrapper to remove
in these six classes. Class names ending in Parameters are not nesting.

Named owned-reference replacement is complete for the approved pass. Fixed FM
operator/chord/interval/track collections remain a separate optional replacement
API review; their current editable children and fixed sizes are intentional, not
newly classified defects. Derived references and original source metadata remain
read-only.

## Verification required for implementation

Cover all numeric formatting, dual-mono null versus zero, hidden nonzero sends,
unknown stored values, reads/clones/replacements and retained references. Update
JavaScript and TypeScript API tests, executable guide examples, exported types
and TypeDoc checks together. Existing fixtures are sufficient; no new M8 capture
is needed. Error consistency, constructor validation review and final doc polish
remain later follow-ups.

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

## Post-cleanup public API audit and Effects decision

Reviewed the package exports, generated public API model and implementations
at reader `b4cd1c1` / canonical `0086c5d`. Exactly three public generic `display`
objects remain: ModFX, Delay and Reverb. No additional Mixer/input-style public
snapshot was found. Internal schema projections and fixture-comparison adapters
still contain display records; they are not public domain APIs to remove.

Retain these distinct public helpers under the existing convention:

- Scale.tuneDisplay: two-decimal Hz text.
- ScaleInterval.enabledDisplay and offsetDisplay: ON/--, signed padded decimal
  offsets and disabled suppression. Generic display.boolean returns ON/OFF and
  does not carry the same disabled-state convention.
- FMSynthOperatorParameters.ratioDisplay: decimal coarse/fine representation,
  including a null result for preserved invalid component bytes.
- Scale.noteDisplay and Song.scaleNoteDisplay: key-aware note names.
- FX.commandDisplay and Phrase/Table.fxCommandDisplay: context-aware command
  names and explicit unresolved display behavior, not argument formatting.
- Sampler modeAmountLabel and sliceLabel: mode-dependent field names and the
  decimal slice annotation. EnumValue and MIDI destination labels retain their
  catalog/context semantics.

### Approved recommendation (now implemented)

Remove ModFX.display, Delay.display and Reverb.display without aliases or new
per-byte display getters. Format individual controls with display.hex. Read
ModFX.type.value and type.label from its existing EnumValue; if the label is
undefined, render only the numeric code. Compose UI row pairs at the rendering
layer:

| UI row | Independent numeric controls |
| --- | --- |
| ModFX DEPTH:FRQ | depth, frequency |
| Delay TIME L:R | timeLeft, timeRight |
| Reverb DECAY:SHIMMER | decay, shimmer |
| Reverb DEPTH:FRQ | depth, frequency |

For example, rendering delay times uses
`display.hex(delay.timeLeft) + ':' + display.hex(delay.timeRight)`.
No physical unit, tempo conversion or timing relationship is computed. A generic
pair helper would only replace this short string composition, while dedicated
getters would add screen-layout conveniences to each domain object. Neither is
needed for the current API. This differs from FM ratioDisplay, which has decimal
component formatting and explicit invalid-byte behavior for a single ratio.

Preserve numeric controls, enum resolution, validation, schema context, independent
copies and unknown stored codes. Keep the internal Effects comparison projection
working without relying on public display getters; update guides, declaration
checks and fixture regressions together. Existing Effects captures and fixtures
are sufficient. The following completion record supersedes the earlier deferred status.

ScaleInterval.offsetHundredths is a separate remaining API/storage-separation
review candidate, not a generic display snapshot. No change is implied here.

## Effects display cleanup completed

ModFX, Delay and Reverb no longer expose generic display snapshots. Consumers
format numeric controls with display.hex, compose paired UI text themselves,
and read ModFX type.value/type.label from the existing EnumValue. Unknown type
codes retain numeric fallback. No replacement pair helpers or aliases are added.
Internal validation/fixture adapters reconstruct their comparison records directly
from the numeric controls and enum values. Schema context, authoring validation,
unknown-value preservation, source provenance and independent copying are unchanged.
No public generic display snapshot remains; domain-specific display helpers stay.
