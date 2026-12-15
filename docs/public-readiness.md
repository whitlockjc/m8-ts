# Public GitHub Readiness

## 0.1.0 Release Preparation

The package metadata now permits registry publication. GitHub Verify remains
read-only and uploads the tarball exercised by the installed-package test.
Publication steps are documented in the [release procedure](releasing.md).
The December 14, 2026 production-only audit reported zero findings. The TypeDoc
development advisories below remain open, and TypeDoc 0.28.20 is still the
latest stable version reviewed for this release.
The preparation below records the original public repository handoff.

## Scope

The active project is **m8-ts**, prepared as a fresh Git repository in the m8-ts
checkout. Its initial commit is a code drop: no prototype Git objects, branches,
tags or remotes are inherited. The original m8-ts-poc checkout remains a local
archive, including its uncommitted preparation changes. Historical research files
are preserved; their prototype commit IDs do not refer to this public repository.

This is public GitHub pre-release preparation, not npm publication, a stable API
promise, or replacement of the older m8-js repository. `private: true` remains
intentional. The public repository is https://github.com/whitlockjc/m8-ts. The initial code
drop is commit 94f3a77; subsequent commits record publication upkeep and fixes.
The required m8-lib revision 3a4cf8a is public. npm publishing remains disabled.

## Prepared

- Consistent package/lockfile identity, Node engine requirement, package-root
  consumer examples and planned GitHub metadata.
- Apache-2.0 LICENSE matching the existing package declaration; tarball regression
  requires its inclusion.
- Explicit fresh-checkout setup using the exact canonical revision, plus tarball
  installation that needs no compiler/schema checkout at runtime.
- Contributor guidance, bug report and PR templates; current canonical links use
  pinned GitHub URLs instead of sibling filesystem links.
- Read-only CI permissions, commit-pinned actions, compiler 0.11 checksum, canonical
  and downstream verification, Node 22/24 jobs, and package/API artifacts. No
  publication or deployment step is configured.
- Repository-level regressions check package identity and workflow invariants.

## Verification and Publication Gates

Local verification results are reported with this change. A clean isolated setup
is used to exercise dependency installation and generation without reusing the
working checkout's generated files. This does not substitute for running GitHub
Actions on Linux/Node 24. Existing runtime, fixture, portable-conformance and
installed-package coverage remains in place.

Publication state (2026-12-03):

1. The exact pinned m8-lib revision `3a4cf8a` has been pushed and verified through
   GitHub. Public consumers and CI can now check out the required canonical inputs.
2. The public m8-ts repository was created and the parentless `94f3a77` code drop
   pushed. The prototype's Git history was not imported. Follow-up commits are
   ordinary public maintenance history.
3. Hosted verification runs on Linux with Node.js 22 and 24. Check the
   [current workflow results](https://github.com/whitlockjc/m8-ts/actions/workflows/verify.yml)
   for the exact commit being consumed; configured CI and local tests alone are
   not proof of a successful hosted run. Repository protection/settings remain
   separate hosted configuration.
4. A local heuristic scan found no common private-key, GitHub-token or AWS-key
   patterns in the prepared source/history. It is not an exhaustive security
   audit. Historical research files remain preserved.

An npm release, final version policy, hosted API site and broader platform matrix
are separate decisions. Public GitHub users can build the library and install a
local tarball without any npm-registry release. The prior code review's broader
maintainability recommendations remain follow-ups; this preparation does not
claim a complete line-by-line code or security audit.

Compiler installation follows the [official Kaitai download instructions](https://kaitai.io/#download).
The workflow uses official [checkout](https://github.com/actions/checkout),
[setup-node](https://github.com/actions/setup-node) and
[upload-artifact](https://github.com/actions/upload-artifact) actions at pinned commits.

## Open Documentation Dependency Advisories

TypeDoc 0.28.20 selects minimatch 10.x, which is affected by
[GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) and
[GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4).
The local dependency audit reports two moderate entries (minimatch and its
TypeDoc dependent), with no runtime dependency findings. These are development
and documentation dependencies, not shipped runtime dependencies.

An override to patched minimatch 11.0.8 was tested and rejected: TypeDoc calls
Minimatch.matchOne, which that version removes, breaking API generation. The
override was reverted; no incompatible override or unreviewed vendored patch is
included. Track a compatible upstream TypeDoc upgrade or a separately reviewed
backport. Do not use npm audit fix --force: its proposed TypeDoc downgrade also
changes the documentation tool's major API. Until resolved, the development graph
is not audit-clean; use repository-controlled documentation patterns only.

## Previous Preparation Verification (2026-12-02)

Preparation verified on Node.js 22.17.1/macOS in fresh isolated checkouts with
`npm ci` in both repositories; no existing generated artifacts were copied.
Canonical full verification passed. The full library runtime sweep completed
2,282 tests: 2,281 passed and the new package-root README example exposed the
old example harness's checkout-only import allowlist. That harness was corrected
to exercise the real package self-reference. All 12 affected documentation and
repository checks then passed in the isolated checkout. The complete long runtime
sweep was not repeated after this harness-only correction.

The isolated installed-tarball check passed for m8-ts, including license inclusion,
CommonJS/ESM imports, declarations and file formats. Final API checks passed:
198 public exports, 154 contracts, 244 pages and 18,008 local links. A separate
runtime-only dependency audit reported zero vulnerabilities. The development
advisories above remain open. The rejected dependency override was fully removed;
the final lockfile retains the original dependency versions.

## Code-Drop Verification (2026-12-03)

The new checkout starts without node_modules, generated files or build output.
The complete runtime suite passed all 2,282 tests. The installed-package phase
initially timed out while packing a dependency, then passed unchanged on a
separate retry. API generation/checks passed (198 exports, 154 contracts, 244
pages, 18,008 local links), and canonical full verification passed. The full
runtime suite was not repeated for that subprocess timeout.

The initial commit includes source, tests, lockfile, license, CI and documentation;
build artifacts, dependency directories and tarballs remain ignored. The source
files match the archived preparation except for README, contributor and readiness
provenance notes, and text-only whitespace normalization. CSV evidence rows were
compared before/after normalization and are identical. No prototype Git objects
or refs were copied.

The pinned m8-lib commit was initially unavailable publicly. The publication
steps above subsequently made it reachable and created the public m8-ts
repository. The local verification record above predates hosted CI.
