# Song Interchange Performance Review

Date: 2026-12-02. Baseline: m8-lib `1cedb4d`, m8-ts-poc `a73cc74`.
This is downstream implementation evidence, not a new firmware or schema claim.
The optimization described here is complete.

## Method

Node 22.17.1 on the same local machine, with each benchmark running separately
from the verification suite. Each fixture receives one cold run followed by
three warm runs; reported stage values are warm medians. Fixtures are
`6.6.x/songs/DEFAULT.m8s`, `6.6.x/songs/MIDI_REPL_A.m8s`, and
`6.5.x/songs/DEFAULT.m8s`. Every JSON and YAML import is written back to binary
and compared byte-for-byte with its input. This gives 24 measured text round-trips
per before/after set. The temporary stage profiler wraps internal operations to
separate parsing, enum handling, validation, copying and editing; the same probe
is used before and after. CPU sampling corroborated the construction hotspots.

A repeatable public-API benchmark is now available downstream:

```sh
npm run build
node scripts/profile-song.cjs
node scripts/profile-song.cjs 6.6.x/songs/MIDI_REPL_A.m8s
node scripts/profile-song.cjs 6.5.x/songs/DEFAULT.m8s
```

It reports cold/warm timings, runtime and CPU information, and asserts exact
binary output. It is observational, with no flaky timing threshold, and does not
replace or reduce the full fixture suite. Its public-API timings can differ from
the instrumented stage probe. Individual stage medians need not sum to the median
of complete runs. Wall-clock suite timing also includes process scheduling,
builds, package checks and documentation generation.

## Findings and Implemented Scope

The original default Song took roughly 6.6 seconds for a binary read followed by
both text round-trips. Text imports dominated. JSON additionally builds a YAML
syntax tree for duplicate-key rejection; that parser path is unchanged here.
JSON Schema validation was only about 9–11 ms per import and remains unchanged.

The Song constructor created independent children, then passed the resource
container to `immutableSnapshot`, which cloned those children again. It also
rebuilt active Instrument Tables to bind the second set of Instrument objects.
The constructor now retains its newly constructed children directly in the
existing fixed-size stable collections. Caller-owned children are still copied
through the normal constructors; this is not public input adoption. Tables are
constructed against the final owned Instruments once, and Phrase context is
bound to the final live Song Instrument collection. Source metadata remains an
immutable defensive snapshot.

Previously, preserved text import decoded snapshot bytes into a complete Song,
then copied the whole Song solely to establish detached ownership and text-import
provenance. The private reader callback now constructs a detached Song with the
correct text provenance initially. Import retains that Song and applies validated
edits only after kind/schema checks. Private encoding and unknown stored values
remain available, but neither Song nor embedded Instrument metadata fabricates
source-file provenance. Binary reads and public copying/cloning keep their
existing distinct metadata contracts. Non-Song text import is unchanged.

No public API or object format changes, validation bypass, parser shortcuts,
fixture reductions, worker changes or timing assertions are part of this slice.
Repeated readable conversion and constructor-shape validation remain potential
later optimizations; public/caller getter, error and copying contracts must be
preserved before changing them.

## Measurements

Measured on Apple M1 / macOS arm64. Times below are milliseconds, rounded from
warm medians of the same instrumented stage probe before and after.

| 6.6.x DEFAULT operation | Before | After |
| --- | ---: | ---: |
| Binary read into Song | 949 | 787 |
| JSON export | 97 | 102 |
| JSON import | 2,643 | 1,920 |
| YAML export | 395 | 388 |
| YAML import | 2,502 | 1,739 |
| Binary write after JSON/YAML import | 14 / 15 | 13 / 14 |
| Complete workflow | 6,642 | 4,936 |

The complete workflow improved by 25.7% for 6.6.x DEFAULT, 23.2% for
6.6.x MIDI_REPL_A (6,843 to 5,259 ms), and 24.7% for 6.5.x DEFAULT
(6,683 to 5,031 ms). All 24 after-change text round-trips matched exactly.
These small observational samples are not latency guarantees; small export-time
variations do not establish an export optimization or regression.

A separate binary/copy benchmark measured public Song cloning at 520 to 322 ms
and the copy constructor at 491 to 276 ms. Its binary reads measured 911 to
706 ms; the low-level parseM8 call stayed about 1 ms. All copied/cloned Songs
were also checked against the fixture bytes. CPU sampling and stage probes
confirm that the extra whole-Song copy is absent from text import. Parsing and
remaining constructor conversions/validation still dominate import time.

The new uninstrumented public benchmark measured the 6.6.x DEFAULT workflow at
4,912 ms, corroborating the instrumented result, with all eight round-trips exact.
No timing threshold was added to verification.

## Verification

All 139 targeted ownership, context, copy-input, constructor-boundary and document
checks passed, including four new both-schema/both-format import regressions.
Those regressions cover exact binary output, empty text provenance, independent
imports/copies/clones, fixed banks, shared Table ownership, modulator ownership,
live Phrase FX context after replacement, and atomic rejection of forged input.
Both complete `npm run verify` suites passed. Downstream passed 2,013 runtime
tests (the existing 2,009 plus four new regressions), the installed-package check,
and generated documentation checks: 198 public exports, 154 detailed contracts,
244 HTML pages and 18,019 local links. All 169 audited fixture hashes are unchanged.
Existing test files, assertions and fixture discovery remain intact.

The full runtime suite took 858.8 seconds (14.3 minutes), versus 1,139.0 seconds
(19.0 minutes) in the previous rejection-coverage run. This is an observational
24.6% decrease with four additional tests, not a controlled latency guarantee.
Build, installed-package and documentation time are separate from that runtime
suite duration. This optimization is complete.

## Remaining Work

Consider a JSON-specific duplicate-key-aware parser without losing the current
syntax, node-budget, error-path or cause contracts. Improve test progress reporting
before considering bounded fixture parallelism; first measure memory cost. These
are separate proposals, not implemented by this optimization.
