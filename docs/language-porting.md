# Cross-Language Implementation Handoff

The canonical [Language Implementation Recipe](https://github.com/whitlockjc/m8-lib/blob/3a4cf8a6286ced020b1d8f1051989b52c10629ed/docs/LANGUAGE_IMPLEMENTATION_RECIPE.md)
is the starting point for another language. It defines implementation order,
acceptance gates, source responsibilities and the remaining portable conformance
work. This page maps the TypeScript prototype to that recipe; it does not define
a second set of M8 semantics. Keep this maintenance guide outside primary API
navigation.

## Prototype Responsibilities

| Layer | Location | Porting guidance |
| --- | --- | --- |
| Input pin and content digest | scripts/source.cjs, scripts/source-snapshot.json | Record equivalent canonical inputs and generator versions |
| Kaitai readers, declarations, layout descriptors and catalogs | scripts/generate.cjs, generated/ | Regenerate for the target language; generated files are disposable |
| Schema-backed validation bindings | scripts/generate-validation.cjs, scripts/validation-bindings.cjs | Separate storage rules from UI authoring limits; do not copy obsolete internal field names into a new public API |
| Domain behavior, ownership and editing | src/models.ts and internal helpers | Reimplement reviewed contracts idiomatically; the large module is not a recommended port architecture |
| Binary readers/writers and private preservation | src/readers.ts, src/writers.ts, src/*-encoding.ts | Follow canonical writer contracts and generated layouts, including opaque baselines |
| Semantic projection and JSON/YAML input/output | src/object-data.ts, src/file-format.ts and generated/object-* | Preserve shared object-format behavior and contextual validation |
| Public usage and behavioral contracts | docs/contracts.md and domain guides | Use examples as reference, not as the only specification |
| Regression and installed-package checks | test/*.test.cjs, test/package-boundary.cjs | Extract language-neutral expectations; target runners must not depend on TS at runtime |

## Current Gaps and Next Steps

The fixtures, defaults, schemas and object format are reusable now. Most behavioral
regressions still invoke TypeScript classes directly. An initial portable Scale operation/assertion format and TypeScript adapter are
implemented below. A complete cross-language suite and a second-language Scale
pilot are not implemented.

Prioritize fixture/default/writer cases, then authoring and preservation, ownership
and replacement, and interchange/rejection cases, as detailed in the canonical
recipe. Preserve evidence provenance and distinguish API policy from firmware
observations. An independent implementation should not need to repeat known
hardware experiments, but real evidence gaps still require investigation.

The owner-validation follow-up demonstrates one boundary to retain: public owners
must be genuine initialized objects, while private Song assembly may initialize
owned mappings before the Song is published. A target language may enforce this
through its type system or factories rather than JavaScript prototype branding.

## Initial Portable Scale Adapter

The canonical [Scale cases](https://github.com/whitlockjc/m8-lib/blob/3a4cf8a6286ced020b1d8f1051989b52c10629ed/conformance/README.md) now define 33
portable cases using all five standalone Scale fixtures. Run
`node --test test/portable-scale-conformance.test.cjs` after building; full
verification includes the adapter automatically. Expected data, fixture hashes,
operations and error categories live in m8-lib. The adapter uses public APIs and
maps errors to portable categories/paths without comparing message wording.
The source snapshot now includes conformance inputs as well as schemas and tools.

This closes the initial Scale extraction step, not the entire conformance plan.
Embedded Scale and exhaustive malformed/preservation cases remain in the existing
TypeScript tests; other domains and the independent second-language pilot remain
pending. No new firmware behavior is claimed and no existing tests are removed.
