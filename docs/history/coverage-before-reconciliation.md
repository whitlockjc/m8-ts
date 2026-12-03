# Coverage Before Reconciliation

Historical review record from reader commit 4c38790. Use the
[current Coverage and Limitations](../coverage.md) for current scope.

The readers support the registered 6.5.x and 6.6.x file layouts. See the
[Song guide](../song-guide.md) for usage and [behavioral contracts](../contracts.md)
for validation, copying, and ownership rules.

## Implemented

- Readers for Song, Instrument, Scale and Theme with automatic header routing.
- Domain classes, fixed collections, validated edits and independent clones.
- Song-wide settings; row/bookmark, sequencing, Groove, Scale, Instrument,
  Mixer/Effects/EQ and MIDI editing, including reviewed resource/row/FX replacement.
- Owner-aware modulation and container-based FX resolution; explicit missing context.
- Scale/ScaleInterval defaulted creation; Theme/Color RGB and verified HSV editing.
- Shared display helpers and original source bytes in metadata.

## Remaining Boundaries

No serialization, saving edited files, cross-version conversion or M8 reload
verification of programmatically written files is implemented. Complete defaulted
Song creation is deferred. Unknown stored regions have no invented public setters.
Unknown stored choices can be read and copied without making them valid for new
authoring. Source bytes are preserved as provenance, not as edited file output.
Supported layouts do not imply that every stored byte has a public interpretation
or that all firmware behavior is modeled.
