# Public GitHub Readiness

## Scope

The active project is **m8-ts**, prepared as a fresh Git repository in the m8-ts
checkout. Its initial commit is a code drop: no prototype Git objects, branches,
tags or remotes are inherited. The original m8-ts-poc checkout remains a local
archive, including its uncommitted preparation changes. Historical research files
are preserved; their prototype commit IDs do not refer to this public repository.

This is public GitHub pre-release preparation, not npm publication, a stable API
promise, or replacement of the older m8-js repository. `private: true` remains
intentional. No GitHub repository has been created and no commits have been pushed.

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

Before public publication:

1. Publish m8-lib through the exact revision in `scripts/source.cjs`. The public
   remote was at `21da670` during preparation, behind required `3a4cf8a`. Until
   that commit is reachable, documented fresh setup, pinned research links and CI
   cannot work for public consumers. Do not weaken the pin to hide this gap.
2. Create the public m8-ts repository and push the single-commit code drop only
   when authorized. The local repository intentionally has no prototype history.
3. Observe the first hosted CI run on both configured runtimes before announcing
   verified Linux/Node 24 support. Repository protection/settings are separate
   hosted configuration, not provided by committing a workflow.
4. Review the final public contents and history. A local heuristic scan found no
   common private-key, GitHub-token or AWS-key patterns in tracked files/history;
   it is not an exhaustive secret or security audit. No user-specific home-directory paths were found in the scanned baseline.
   Historical research remains preserved.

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

The pinned m8-lib commit was checked through GitHub on 2026-12-03 and was not
publicly reachable. It must be published before this repository's clean setup
and hosted CI can succeed. No push or GitHub repository creation was performed.
