# Error-contract review

Reviewed 2026-11-18 after reader commit `5bcf0c1` and schema commit `25b4a79`.
The original findings below are retained as a review baseline; their implementation
is recorded below. The subsequent [final consistency review](error-contract-final-review.md)
identified propagation, path and diagnostic-constructor gaps, all now implemented. No new
M8 firmware evidence is claimed.

The findings and probes are historical; current follow-up sequencing is in the
[Song editing audit](song-editing-audit.md).

## Keep the existing basic model

- `M8ValidationError` extends TypeError and exposes code `INVALID_VALUE`, path,
  and expected. Constructors, edits and resolvers use it for invalid API values.
- `M8ReadError` exposes file-reading categories and can retain an underlying
  cause. Keep INVALID_FILE, UNSUPPORTED_FORMAT, AMBIGUOUS_FORMAT, TRAILING_BYTES
  and WRONG_FILE_KIND distinct.
- Preserve unknown stored values through reading/copying where supported;
  authoring limits must not become file rejection rules during error cleanup.
- Failed supported edits must leave values, identities, ownership and mapping
  associations unchanged. Existing replacement, duplicate-mapping, numeric-edit
  and fixed-collection regressions already cover many of these cases.
- Direct mutation of read-only/fixed objects uses normal JavaScript semantics.
  In strict mode, assignment throws native TypeError; sloppy-mode assignment can
  silently do nothing. Array operations such as pop may throw independently of
  strict mode. Do not add proxies solely to replace these with library errors.
- Do not make exact diagnostic message wording a stable machine contract.
  Code/path identify the issue; expected explains how to correct it.

## Findings and proposed order

| Priority | Finding | Proposed contract and focused checks |
| --- | --- | --- |
| Completed | `parseM8` copies input before its try/catch. A Symbol produces native TypeError; a plain array containing valid Theme bytes is accepted despite the Uint8Array signature. All readers share this route. | Validate Uint8Array/Buffer explicitly. Recommend M8ValidationError for a wrong JavaScript argument type and M8ReadError for malformed supported byte inputs. Preserve Buffer-slice copying. Test all five readers and parseM8 for wrong input kinds, truncated bytes, wrong file kind and causes. Update throws docs. |
| Completed | Forged instance handling differs between constructors and replacement methods. `new Scale(Object.create(Scale.prototype))` leaks a native private-field TypeError, while Song.setScale rejects the same object with M8ValidationError. | Validate instance authenticity at public copy boundaries using existing instance registries or private-state checks. Apply the same rule across classes. Preserve valid subclasses where supported; do not blanket-catch arbitrary errors from caller getters or turn internal bugs into validation failures. |
| Completed | Nested path rewriting is inconsistent. Song mapping validation collapses a child path to the mapping slot and places the entire child message into expected. Instrument construction includes a concrete class in the middle of the path. Metadata paths use lowercase file kinds. | Standardize public access paths, e.g. Song.midiMappings[0].range.minimum, Song.instruments[0].name and Theme.metadata.source.bytes. Retain the child's expected text rather than its full message. Add one internal path-rebasing helper and optional standard Error cause support to M8ValidationError. Keep INVALID_VALUE; no new error taxonomy is needed yet. |
| Completed | Some storage-adapter functions throw native Error/TypeError; domain adaptation occurs after parseM8's catch. These are source-level observations, not proof that every throw is reachable from a supported file. | Establish which failures are malformed-file failures, deliberate domain validation failures, or internal invariant bugs before wrapping them. Keep parseM8 low-level access and lossless unknown values. Add targeted malformed-byte probes only where needed. |
| Completed | Metadata checking accepts extra keys and has coarse nested validation; display width validation permits enormous safe integers that can lead to native RangeError from padStart. | Review these boundaries separately: retain the intentional metadata-copy contract, reject malformed provenance consistently, and define a practical formatting-width policy before adding a limit. Do not infer an arbitrary bound in an error-only patch. |

## Recorded runtime observations

Using the existing 6.5.x DEFAULT Theme and 6.6.x DEFAULT Song fixtures:

| Operation | Observed result |
| --- | --- |
| parseM8(Symbol('bytes')) | Native TypeError before parser error wrapping. |
| parseM8([...themeBytes]) | Accepted and returns kind theme. |
| readSong(themeBytes) | M8ReadError, WRONG_FILE_KIND. |
| new Scale({extra: 1}) | M8ValidationError, Scale.extra, expected an editable option. |
| new Scale(Object.create(Scale.prototype)) | Native private-field TypeError. |
| song.setScale(0, Object.create(Scale.prototype)) | M8ValidationError, Song.scales[0], expected a valid Scale instance. |
| Theme copy with source.bytes set to an array | M8ValidationError at theme.metadata.source.bytes. |
| EQ options with lowBand.q set to zero | M8ValidationError at EQ.lowBand.q, expected an integer 1–99. |
| Song instrument options with None name set to a number | M8ValidationError at Song.instruments[0].None.name. |
| Song mapping options containing undeclared range.min | Path is Song.midiMappings[0]; expected contains the entire MIDIMapping.range.min error message. |
| Strict-mode assignment to a Scale interval collection slot | Native TypeError; the collection remains fixed. |

A scan of source throws is not an exhaustive behavioral test. Callback/getter
exceptions, all forged-instance variants, malformed-file adapter branches and
all atomicity interactions still need focused regression coverage during their
respective implementation slices. Existing 1,060 passing reader tests are the
baseline, not a claim that those remaining cases have already been verified.

## Original recommended first slice (now implemented)

Implement the explicit byte-input contract across parseM8/readM8/readSong/
readInstrument/readScale/readTheme. Keep read error codes and routing unchanged,
report invalid argument types with M8ValidationError, and document the distinction.
No new hardware fixture is needed. Then review copy authenticity and path/cause
normalization in separate slices before the final documentation consolidation.


## Reader byte-input validation implemented

parseM8, readM8, readSong, readInstrument, readScale and readTheme require an
actual Uint8Array, including Node Buffer and byte views from another realm.
Plain arrays, strings, numbers, ArrayBuffer, DataView, other typed-array kinds,
proxies and forged byte-array prototypes are rejected without coercion.
The error is M8ValidationError with code INVALID_VALUE and the public entry
point's input path (for example readSong.input or parseM8.input).

Once the argument is a byte array, malformed/truncated content retains
M8ReadError INVALID_FILE and its underlying cause; an unreadable detached
buffer also produces INVALID_FILE. Other routing codes, wrong-kind errors and
domain adaptation behavior remain unchanged. Readers copy only the supplied
view, preserve Buffer slice boundaries, and retain independent original bytes.
Unknown stored-value support and lossless copies are unchanged. No public
helper, coercion overload, new error code or schema change is added.

Regression checks exercise all six entry points, both fixture firmware ranges,
wrong argument types, malformed bytes, detached buffers, Buffer/subarray/realm
inputs and independent source retention. Existing routing tests remain the
regression gate for unsupported formats and trailing bytes. Remaining error
review: copy authenticity, nested paths/causes and adapter failure classification.


## Copy-input authenticity implemented

Public domain constructors and clone methods now check genuine completed domain
construction before accessing private state. A private registry records the
constructing domain prototype; prototype lookalikes, copied descriptors,
prototype descendants and proxy-wrapped instances do not acquire copy privileges.
Nested authoring inputs and internal projections enforce the same boundary before
calling instance methods. No public branding API or compatibility alias is added.

Genuine instances, supported subclasses, internal hydration and lossless cloning
retain their existing behavior. Copies stay independent and preserve unknown
codes, stored outliers, exact tuning offsets, source bytes and owner context.
Forged copy inputs fail with M8ValidationError instead of leaking private-field
TypeErrors. Invalid clone receivers also use M8ValidationError. Existing owner
replacement validation remains atomic. Caller getter exceptions are not blanket-
caught; fixed-collection mutation still follows normal JavaScript semantics.

Regressions cover every exported concrete domain class's forged constructor and
clone inputs, nested Song/Scale/Theme inputs, proxy/descriptors/newTarget forgeries,
valid Scale subclasses, getter exception identity and both firmware fixtures.
The existing full fixture/copy tests remain the losslessness gate. No new device
fixtures or schema-layout changes are needed. Next: nested path/cause consistency;
adapter failure classification and metadata diagnostics remain separate reviews.


Structured validation paths and nested causes are implemented. See the
[contract](contracts.md#validation-paths-and-causes).
Remaining error-contract review: adapter failure classification and final
public-contract consistency; no new hardware fixtures are needed.


## Reader adaptation error classification

Kaitai schemas remain the authority for byte layouts, primitive types, routing,
and structural constraints. `parseM8` uses generated Kaitai parsers and retains
an exact independent copy of input bytes. The canonical Scale tuning offset and
Song tempo fields are `f4`; their schema definitions do not prohibit IEEE-754
NaN or infinities. Those encodings can therefore be parsed at the low level.
They are not API defaults, unset sentinels, or new observations from M8 hardware.

Domain readers require representable domain values. If adaptation raises a
`M8ValidationError`, `readM8` and the four typed readers now raise `M8ReadError`
with code `INVALID_FILE` and that original validation error as `cause`. This
code covers failure to build a domain document as well as malformed byte
structure; it does not assert that Kaitai rejected the file. `parseM8` remains
available to inspect schema-decodable inputs that the domain API cannot represent.
Wrong JavaScript argument types still raise `M8ValidationError`; wrong-file-kind
and routing errors keep their existing categories. Native adapter errors are
not blanket-wrapped as invalid files, so implementation bugs remain visible.

Synthetic copies of existing 6.5.x/6.6.x fixtures test NaN (including a specific
payload), positive/negative infinity in standalone Scale tuning, embedded Scale
tuning and Song tempo. The tests verify exact low-level input bytes, reader error
causes, wrong-kind precedence and unchanged caller input. Existing regressions
continue to cover finite stored outliers, unknown choices and independent clones.
The unreachable EQ constructor NaN fallback after validated gain input was removed;
no successfully authored domain value used it.

Source review classifies missing instrument-record layouts, missing fixed bank
entries and unsupported adapter variants as internal consistency guards under the
current registry and schema-generated counts/discriminator validation. This is a
bounded source finding, not a claim that every possible corrupt byte stream was
fuzz-tested. No additional schema constraints or hardware fixtures were invented.

No writer is introduced. Future serialization must use the canonical schema
layouts and preserve source unknown/reserved bytes; ergonomic API authoring
limits must not silently become file-layout rules or normalize stored outliers.
Original source bytes describe the input, not serialized edits.


## Metadata and display boundaries implemented

The concrete metadata and display-width findings are resolved. The full contract
is recorded in [Metadata boundaries and display-width errors](contracts.md#metadata-and-schema-versions).
Fields are captured once; metadata and readers share intrinsic byte-array identity;
source copies are independent; registered schema/firmware claims are validated;
extra fields and sparse lists are rejected. Runtime padding RangeErrors become
structured M8ValidationErrors retaining their cause, without an arbitrary width cap.

Next: final error-contract consistency review across public API documentation and
regressions. No new hardware fixture or writing API is required for this review.
