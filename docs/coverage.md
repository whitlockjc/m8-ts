---
title: Coverage and Limitations
---

# Coverage and Limitations

## Supported Files and Evidence

Readers handle Song, Instrument, Scale, and Theme files through the registered
layouts associated with firmware 6.5.x and 6.6.x. Routing uses the file header's
schema version, which is separate from the firmware version. Supported layouts
do not establish compatibility with every patch release or every possible file.

Canonical Kaitai schemas and versioned fixtures in m8-lib define the binary
layout evidence. The recorded firmware releases are 6.5.2C and 6.6.3C. Device
captures establish particular UI observations; synthetic regression checks
establish API behavior, not additional firmware observations. Known gaps and
inferences remain explicit in the relevant guides and research records.

## In-Memory API Coverage

Domain classes provide validated editing, fixed collections, independently copied
replacements, and cloning for the reviewed controls. Use these guides by task:

| Task | Guide |
| --- | --- |
| Song settings, arrangement, Grooves, Mixer, Effects, EQ, and MIDI | [Song](song-guide.md) |
| Instrument controls, parameters, and chords | [Instruments](instrument-guide.md) |
| Owned modulators and destination labels | [Modulators](modulator-guide.md) |
| Table rows, numeric FX, named command selection, and contextual display | [Tables and FX](table-guide.md) |
| Defaulted Scale creation, tuning, intervals, and note labels | [Scales](scale-guide.md) |
| Theme RGB editing and fixture-supported HSV conversion | [Themes](theme-guide.md) |
| Numeric and boolean formatting | [Display Helpers](display-guide.md) |

[Behavioral Contracts](contracts.md) defines shared validation, copying,
ownership, metadata, and error rules. A reviewed API surface does not mean every
stored byte has a public interpretation or every mutation interaction is tested.

## Boundaries

- **File output:** writeScale and writeTheme serialize standalone Scales and Themes; writeInstrument
  supports Sampler, Wavsynth, Macrosynth, FMSynth, Hypersynth, External, MIDI Out and None in schemas 6.0.1 and 6.0.2. writeSong writes edited loaded Songs in schemas 6.5.0 and 6.6.2 and preserves unchanged files byte-for-byte. Fresh Song output uses reviewed schema-specific opaque baselines and constructor-defaulted resources, with validated overrides. Fresh authoring exactly recreates SCALE_A/B; MODIFIED has a
  documented one-byte tuning precision difference (see the [Scale guide](scale-guide.md#encode-a-scale-file)). A newly constructed Song has 6.6.3C load/play/save/reload evidence, with
  all musical banks unchanged on save; this is one integration sample, not exhaustive
  device verification (see the [Song guide](song-guide.md#device-integration)). Original source
  bytes are provenance, not edited output.
- **Versions:** reading does not convert between versions. Cross-version
  conversion is not implemented.
- **Creation:** constructors apply canonical fixture-backed defaults to omitted
  controls and children, including complete Songs. Required schema/owner context
  and explicit context-dependent leaves remain documented exceptions. JSON/YAML interchange is supported for all four file types with explicit format options. See [JSON and YAML Files](file-format-guide.md). Unknown Groove PPQ selectors remain binary-only; semantic-only exports reject stored outliers.
- **Unknown data:** unknown stored regions have no invented public setters.
  Reading or copying an unknown choice does not make it valid for authoring;
  numeric FX bytes follow their explicit storage contract.
- **Device behavior:** context resolution is bounded editing support, not a
  playback simulator or an emulation of transient M8 editor state. HSV evidence
  does not establish exhaustive conversion parity across inputs or firmware.

See [Readers and Errors](contracts.md#readers-and-errors),
[Metadata and Schema Versions](contracts.md#metadata-and-schema-versions), and
[Context-Sensitive Values](contracts.md#context-sensitive-values) for the exact
contracts behind these boundaries.
