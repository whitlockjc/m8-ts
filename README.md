# m8-ts

A TypeScript and JavaScript library for Dirtywave M8 Song, Instrument,
Scale and Theme files. It supports the registered 6.5.x and 6.6.x layouts using
canonical Kaitai schemas and fixtures in the sibling `m8-lib` repository.
This is an independent community project, not affiliated with or endorsed by
Dirtywave. The package-root API is still evolving. During `0.x`, breaking changes
require a minor version bump and release notes. This repository is distinct
from the older m8-js implementation. It begins with a source code drop; prototype
Git history is not part of this repository.

Reading, validated editing, owned-object replacement and independent cloning are
implemented for the reviewed controls. Standalone Scale and Theme output is available through `writeScale` and `writeTheme`. `writeInstrument` supports standalone Sampler, Wavsynth, Macrosynth, FMSynth, Hypersynth, External, MIDI Out and None output in both supported Instrument schemas. `writeSong` writes loaded, edited and newly constructed Songs, preserving loaded encodings and using reviewed baselines for fresh output.
Original source bytes never become a serialization of your edits.

## Build and Verify

Requires Node.js 22+, Git, and Kaitai Struct compiler **0.11** on PATH.
The local API server additionally uses Python 3. Install the compiler using
[the official Kaitai instructions](https://kaitai.io/#download); generation checks
its exact version. Node.js 22 is the local verification baseline; CI is configured
for Node.js 22 and 24.

After cloning this repository into `m8-ts`, create a **new** sibling checkout of
m8-lib and select the pinned revision (do not repurpose a checkout with your work):

```sh
cd m8-ts
git clone https://github.com/whitlockjc/m8-lib.git ../m8-lib
git -C ../m8-lib checkout --detach "$(node -p 'require("./scripts/source.cjs").baseRevision')"
npm ci --prefix ../m8-lib
npm ci
npm run verify
```

Set `M8_SCHEMA_ROOT` to use another canonical checkout location. The pinned commit
must be available from m8-lib; generation rejects another revision or changed
canonical content. `scripts/source-snapshot.json` checks schemas, tools, defaults,
object format, portable cases and binary fixtures.

`generated/`, `dist/` and `docs/api/` are disposable outputs; do not edit them.
Generation produces Kaitai readers and TypeScript declarations from the same
schemas. The declaration generator supports this project's schema subset, not
arbitrary Kaitai schemas.

## Use in Another Project

Once the GitHub release is available, install its built npm tarball:

```sh
npm install https://github.com/whitlockjc/m8-ts/releases/download/v0.1.0/m8-ts-0.1.0.tgz
```

Once published to npm, the same version is available via `npm install m8-ts@0.1.0`.
To install from source, follow the build setup above from the `v0.1.0` checkout
and pack it locally:

```sh
npm pack
# In your consuming project:
npm install /absolute/path/to/m8-ts-0.1.0.tgz
```

The installed tarball includes runtime code, declarations and generated data; it
needs neither the compiler nor a sibling m8-lib checkout. Use the package root:

```js
const m8 = require('m8-ts');
const customScaleBytes = m8.writeScale(new m8.Scale({ name: 'CUSTOM', tune: 442 }));
```

ES modules can use `import { Scale, writeScale } from 'm8-ts'`. Direct installation
from a Git checkout is not the supported consumption path: use the built tarball.

The examples below run from this repository after building. For an installed
local tarball, import the same API from `m8-ts` instead of `./dist/src`.

## Read a Known File Kind or Inspect Any Kind

```js
const { readSong, readInstrument, readScale, readTheme, readM8,
  Song, Sampler, Scale, display } = require('./dist/src');
const { readFileSync } = require('node:fs');
const song = readSong(readFileSync('DEFAULT.m8s'));
const sampler = readInstrument(readFileSync('SAM_PARAMS.m8i'));
if (!(sampler instanceof Sampler)) throw new TypeError('Expected a Sampler');
const loadedScale = readScale(readFileSync('CUSTOM.m8n'));
const theme = readTheme(readFileSync('CUSTOM.m8t'));
const anyFile = readM8(readFileSync('DEFAULT.m8s'));
if (anyFile instanceof Song) console.log(anyFile.tempo);
console.log(sampler.parameters.samplePath);
```

Readers accept `Uint8Array`, including Node `Buffer`, and return domain classes.
`readInstrument` returns `AnyInstrument`, the union of the eight concrete
Instrument classes. `readM8` returns `M8File`, the union of Song, Instrument,
Scale and Theme classes. `instanceof` works in JavaScript and narrows types in
TypeScript. Typed readers reject the wrong file kind.

Routing uses the file header's kind and schema version. It does not guess a
nearby unsupported version or convert a file to a requested firmware version.

## Edit, Resolve Labels, and Clone

```js
const { SamplerParameters, PhraseRow, FX } = require('./dist/src');
sampler.parameters.playMode = SamplerParameters.resolvePlayMode('REPITCH').value;
sampler.parameters.modeAmount = 0x20;
console.log(sampler.parameters.modeAmountLabel); // STEPS
console.log(sampler.parameters.playMode.label); // REPITCH
const samplerCopy = sampler.clone();
samplerCopy.parameters.modeAmount = 0x10;
console.log(sampler.parameters.modeAmount); // 32

const phraseRow = song.phrases[0].rows[0];
phraseRow.note = PhraseRow.resolveNote('F-3')?.value ?? null;
phraseRow.fx1 = new FX({command: 0xff, value: 0x20});
phraseRow.fx1.setCommand('PLY', sampler);
console.log(phraseRow.fx1.commandDisplay(sampler)); // PLY
console.log(display.hex(phraseRow.fx1.value)); // 20
```

Named enum controls return immutable values with `value`, `id`, `label` and
`known`. Setters accept known numeric choices; use static resolvers for fixed
catalogs and instance resolvers where owner or schema context matters. Reads and
clones preserve unknown stored choices. Looking up an unknown numeric value does
not make it valid for authoring. FX is deliberately different: command and argument
remain numeric bytes, including unknown commands; named selection needs context
for Instrument and Instrument Modulator commands.

## Fixed Collections and Replacement

```js
const retainedScales = song.scales;
const scale = new Scale({ name: 'CUSTOM', tune: 442 });
scale.intervals[0].offset = 0.25;
scale.intervals[0].enable();
song.setScale(0, scale); // validates and installs an independent copy
song.scaleIndex = 0;
console.log(retainedScales[0] === song.scales[0]); // true
console.log(song.scales[0] === scale); // false
song.rows[0].tracks[1].enableBookmark();
song.mixer.tracks[1].volume = 0x80;
const songCopy = song.clone();
songCopy.scales[0].name = 'COPY';
console.log(song.scales[0].name); // CUSTOM
```

Collections retain their fixed size and identity; a retained collection reflects
later owner-mediated replacements. Installed objects can be edited through their
validated properties and methods. Replacement copies independently; previously
retained child objects become detached from their slots. Use the documented
`setScale`, `setInstrument`, row replacement methods or named component setters;
array assignment and resizing are unsupported. Track properties use 1–8 (bracket
syntax, such as `tracks[1]`); bank and step indices are zero-based.

File constructors supply canonical defaults for omitted controls and children.
Required schema context and context-dependent leaves remain explicit; the
`Options` suffix does not imply all fields are optional. Do not use spread or
`structuredClone` as a substitute for domain construction or `clone()`.

## Formatting and Theme Colors

```js
theme.background.r = 0x20;
console.log(display.hex(theme.background.r)); // 20
theme.selection.setHSV({h: 0x80, s: 0x80, v: 0xc0});
console.log(theme.selection.hsv); // quantized HSV derived from current RGB
console.log(scale.tuneDisplay); // 442.00
```

Use `display.hex`, `display.decimal` and `display.boolean` for generic formatting.
Domain-specific getters retain units or context, such as `tuneDisplay` and
`scale.noteDisplay(index, key)`. Theme colors are top-level Color objects; RGB is
the stored representation. HSV conversion is quantized and does not model the
M8 editor's transient state. See the [Theme guide](https://github.com/whitlockjc/m8-ts/blob/main/docs/theme-guide.md).

## Metadata, Schemas, and Low-Level Inspection

```js
const { parseM8, findSchemaVersion } = require('./dist/src');
const instrumentSchema = findSchemaVersion('6.6.x', 'instrument'); // 6.0.2
const parsed = parseM8(readFileSync('DEFAULT.m8s'));
console.log(parsed.kind, parsed.schemaVersion);
const originalSongBytes = song.metadata.source?.bytes;
const originalInstrumentRecord = sampler.metadata.source?.bytes;
```

Song, Scale and Theme metadata describe their source file. Instrument metadata
contains the record's schema version and original record bytes for standalone and
embedded instruments; it excludes the standalone header and table. Source getters
return defensive byte copies. `clone()` retains provenance; fresh construction
has no invented source bytes. Song/Scale/Theme copy construction deliberately drops
file provenance, while their `clone()` methods retain it.

`findSchemaVersion` accepts numeric exact firmware versions or minor ranges,
such as `6.5.2` or `6.6.x`. It maps through the registry, not a nearest-version
search; it neither selects a parser for an existing file nor converts it.
`parseM8` exposes schema-level records as `data` plus routing metadata and original
`bytes`. Those parser records are for low-level inspection, not validated editing.
Public domain objects have no `raw` property; legacy `*View` adapters are internal.

## Validation Failures

```js
const { M8ValidationError } = require('./dist/src');
let editError;
try {
  scale.tune = 500;
} catch (error) {
  if (!(error instanceof M8ValidationError)) throw error;
  editError = error;
  console.log(error.context, error.path, error.expected);
}
console.log(scale.tune); // 442: rejected edits leave state unchanged
```

`M8ValidationError.path` is an immutable array of property names and numeric
indices relative to `context`; `expected` explains how to correct the input.
Wrong reader argument types use this error. Malformed bytes and unsupported file
layouts use `M8ReadError` categories. Causes are retained where applicable, and
caller getter exceptions propagate unchanged. See [behavioral contracts](https://github.com/whitlockjc/m8-ts/blob/main/docs/contracts.md)
for exact categories, path rules and public error-constructor validation.

## Guides and Generated API Reference

```sh
npm run docs:generate
npm run docs:serve
```

Open [the local API site](http://127.0.0.1:4178/) while the server is running.
`docs:render` regenerates documentation from the existing build; `docs:generate`
also rebuilds the reader. Guides cover [Song](https://github.com/whitlockjc/m8-ts/blob/main/docs/song-guide.md),
[Instruments](https://github.com/whitlockjc/m8-ts/blob/main/docs/instrument-guide.md), [modulators](https://github.com/whitlockjc/m8-ts/blob/main/docs/modulator-guide.md),
[Table and FX](https://github.com/whitlockjc/m8-ts/blob/main/docs/table-guide.md), [Scale](https://github.com/whitlockjc/m8-ts/blob/main/docs/scale-guide.md),
[Theme](https://github.com/whitlockjc/m8-ts/blob/main/docs/theme-guide.md), and [shared display helpers](https://github.com/whitlockjc/m8-ts/blob/main/docs/display-guide.md).

`npm run verify` builds, exercises fixtures and API contracts, runs documentation
examples, checks an installed tarball, and generates the reference with link and
page-size checks. The package exposes only its root entry point. `npm pack`
builds the runtime and declaration files; generated docs, source and research
artifacts are not included in the tarball.

## Boundaries and History

Standalone Scale, Theme, Sampler, Wavsynth, Macrosynth, FMSynth, Hypersynth, External, MIDI Out and None writing are implemented; `writeSong` writes loaded, edited and newly constructed Songs, preserving unchanged files byte-for-byte. Firmware conversion remains deferred. One authored Song has device load/play/save/reload evidence. Source bytes are not edited output. Fresh constructors use the canonical, fixture-backed defaults with validated overrides; opaque baseline bytes remain explicit library authoring choices.
See [coverage](https://github.com/whitlockjc/m8-ts/blob/main/docs/coverage.md) and the [current status audit](https://github.com/whitlockjc/m8-ts/blob/main/docs/song-editing-audit.md).

The [archived README](https://github.com/whitlockjc/m8-ts/blob/main/docs/history/reader-readme-before-reconciliation.md)
preserves the chronological fixture findings and former API examples. Historical
examples are not supported package-root APIs. Canonical schemas and firmware
observations remain in `m8-lib`; this documentation does not establish new
hardware behavior.

## Maintaining the Documentation

The generated site separates Guides from API Reference pages. A small TypeDoc
navigation theme groups interfaces and type aliases under Supporting Types within
each domain; it does not change exports or runtime behavior. Equivalent constructor overloads
are shown together in the reference while the actual TypeScript overloads remain
intact, preserving excess-property checks. Context-dependent overloads stay separate.
Maintenance audits remain repository documents, outside the site's primary navigation.

Keep all public exports documented and retain executable examples, local-link
checks, and the 384 KiB / 9,000-element per-page budgets. See the
[authoring-input audit](https://github.com/whitlockjc/m8-ts/blob/main/docs/authoring-input-audit.md) and
[Song editing audit](https://github.com/whitlockjc/m8-ts/blob/main/docs/song-editing-audit.md) for evidence and review history.

### Heading Style

Use title case for consumer guide titles, section headings, and navigation labels.
Capitalize the first and last word and the first word after a colon. Keep these
joining words lowercase elsewhere: a, an, the, and, but, or, nor, for, as, at, by,
in, of, on, per, to, via, with, vs. Capitalize other words, including major words
in hyphenated headings. Preserve acronyms and exact API identifiers: MIDIOut,
FMSynth, readSong, and Song.setRow must not be recased. Code and example contents
are not headings. This is the project's house style, not a change to API names.

Guide links use their displayed document titles and are sorted alphabetically,
ignoring case, both on the landing page and in the sidebar. The landing page
contains links and introductory prose; executable examples belong in the guides.

### Compact Type References

The reference renders homogeneous readonly collections as `FixedTuple<T, N>`
and links enum catalogs to generated tables under **API Reference → Enum Catalogs**.
Catalog names identify schema versions, not firmware releases. Tables are generated
from `generated/catalogs.ts`, whose values originate in the pinned Kaitai schemas.
They are documentation references, not additional types exported by the package.
Context-specific catalogs stay separate. These presentation changes do not alter
the precise TypeScript declarations or runtime validation.

### Inherited Members

Keep inherited public members and every overload signature visible on concrete
classes. Show shared descriptions once and link to the defining public class;
retain concrete overrides and unsupported-operation warnings. Internal base
classes do not belong in the consumer hierarchy. These rules affect generated
documentation only, not TypeScript declarations or runtime behavior.

## Default Data Foundation

The build verifies canonical YAML default objects and packages their generated
JSON privately. See [the constructor defaults review](https://github.com/whitlockjc/m8-ts/blob/main/docs/constructor-defaults-review.md)
and [the shared format contract](https://github.com/whitlockjc/m8-lib/blob/3a4cf8a6286ced020b1d8f1051989b52c10629ed/docs/OBJECT_FORMAT.md). Constructors
complete omitted controls and child objects from those defaults, while validating
supplied overrides. Version-sensitive constructors still require schema context;
provided collections retain their fixed size. Reading and copying preserve original
stored values. JSON/YAML import/export is available through all four typed readers/writers and readM8 with an explicit format option; binary remains the default. See [JSON and YAML Files](https://github.com/whitlockjc/m8-ts/blob/main/docs/file-format-guide.md). Unknown Groove PPQ selectors remain binary-only.

## Implementing Another Language

Start with the canonical [implementation recipe](https://github.com/whitlockjc/m8-lib/blob/3a4cf8a6286ced020b1d8f1051989b52c10629ed/docs/LANGUAGE_IMPLEMENTATION_RECIPE.md).
The [prototype handoff](https://github.com/whitlockjc/m8-ts/blob/main/docs/language-porting.md) maps generation, domain behavior
and verification to this codebase and identifies the remaining portable-test work.

## Contributing and License

See [CONTRIBUTING](CONTRIBUTING.md) for development, verification and evidence
requirements. Licensed under [Apache-2.0](LICENSE).
