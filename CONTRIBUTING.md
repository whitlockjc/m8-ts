# Contributing to m8-ts

Start with the setup in [README](README.md#build-and-verify). Node.js 22, Git and
Kaitai Struct compiler 0.11 are required. Python 3 is optional for the local API
server. Install dependencies with `npm ci` in both this checkout and its pinned
m8-lib checkout, then run `npm run verify` here.

## Source of Truth

M8 binary layouts, enum catalogs, defaults, fixture evidence and portable cases
live in [m8-lib](https://github.com/whitlockjc/m8-lib). Do not hand-edit generated
parsers, declarations, layout offsets or catalogs. Change canonical sources there
first, verify them, then update this repository's source revision and digest.
Generated output in `generated/`, `dist/` and `docs/api/` is intentionally ignored.

The public API lives in `src/index.ts`; implementation details are not package
exports. Keep constructors and setters validated, replacements atomic, children
independently owned except for documented aliases, and reads/clones lossless.
Unknown stored bytes are not authoring defaults. Include a regression test for
behavior changes and preserve existing coverage.

## Verification

- `npm run build`: verify canonical inputs, generate code, compile TypeScript.
- `node --test test/NAME.test.cjs`: run a focused test after building.
- `npm run verify`: run all regressions, installed-tarball checks and generated
  API documentation checks. The Song interchange matrix can take several minutes.
- `npm run docs:serve`: view the generated reference locally.

CI verifies m8-lib before this library and tests Node.js 22 and 24 on Linux.
A configured workflow is not evidence of a passing hosted run; check its result.
The local package smoke test covers CommonJS, ESM imports, declaration consumers,
all registered layouts and the package export boundary.

## Updating Canonical Inputs

`scripts/source.cjs` records the exact canonical commit. `scripts/source-snapshot.json`
records the content digest of schemas, tools, defaults, object format, conformance
cases and binary fixtures. Both must change deliberately after reviewing canonical
changes. Do not update the digest merely to silence a mismatch. Publish the pinned
canonical commit before a public m8-ts revision references it.

See the [release procedure](docs/releasing.md) for annotated tags, verified npm
tarballs, and GitHub Release assets.

## Reports and Pull Requests

For bugs, include the library revision, runtime version, file schema and firmware
when known, a minimal reproduction, expected/actual results and structured error
paths. Only attach files you can share publicly; a minimal synthetic reproduction
is fine. Keep changes focused, explain validation performed and note limitations.
Use the bug template or a normal issue for proposals. Firmware observations need
versioned evidence; prior m8-js behavior alone is not authoritative.

## Code-Drop Provenance

The initial m8-ts commit imports the reviewed prototype source without its Git
history. Historical notes retain earlier evidence and commit identifiers; those
identifiers belong to the archived m8-ts-poc checkout, not this repository.
Canonical m8-lib revision links remain authoritative and are independently pinned.
