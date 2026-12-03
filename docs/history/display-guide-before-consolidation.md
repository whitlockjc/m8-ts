# Display Guide Before Consolidation

Historical review record from reader commit d6142f5. Use the
[current Display guide](../display-guide.md) for usage.

Import `display` from the library for ordinary numeric and boolean formatting.
No separate package or domain object is needed.

```js
const { display } = require('./dist/src');
console.log(display.hex(15)); // "0F"
console.log(display.hex(256, 4)); // "0100"
console.log(display.hex(256)); // "100" — no truncation
console.log(display.decimal(7, 3)); // "007"
console.log(display.boolean(false)); // "OFF"
```

Numbers in JavaScript are not intrinsically hex or decimal: 0x20 and 32 are the
same number. Both numeric helpers accept nonnegative safe integers. Width is a
positive safe integer giving a minimum digit count, defaulting to two. Formatting
never clamps to a byte, wraps, rounds or truncates. The boolean helper accepts only
true or false, not truthy/falsy alternatives. Invalid input throws M8ValidationError
with a helper context such as `display.hex` and path `["value"]` or `["width"]`.
Output string allocation is subject to JavaScript runtime limits.

Use `display.hex(color.r)` for a Color channel. M8 displays RGB channels separately;
Color provides neither a composite hex getter nor rDisplay/gDisplay/bDisplay getters.
The display helper collection is read-only.

## Domain-Specific Formatting

Generic helpers do not interpret units, sentinels, visibility or owner context.
Keep these rules with their domain objects:

- ScaleInterval.enabledDisplay renders ON or --, while the generic boolean helper uses ON/OFF.
- ScaleInterval.offsetDisplay formats signed hundredths and hides the offset for disabled notes.
- Scale.tuneDisplay formats tuning to two decimal places.
- Scale.noteDisplay(index, key) and Song.scaleNoteDisplay(index) resolve contextual note names.

`{parameter}Display` remains the naming convention when domain-specific formatting
is needed. It does not require a display getter for every parameter. Existing
internal snapshot adapters keep their regression formatting; public Mixer/input
and Effects objects use shared helpers and named values instead of generic snapshots.


Widths must be positive safe integers and representable by the JavaScript runtime.
A padding RangeError is reported as M8ValidationError with context display.hex or
display.decimal, path ["width"], and the original error as cause. No arbitrary
M8-specific width cap is imposed, and values are never truncated to fit the width.
