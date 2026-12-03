---
title: Shared Display Helpers
---

# Shared Display Helpers

Import the read-only display helper collection for ordinary numeric and boolean
formatting. This CommonJS example runs from the built repository root.

```js
const { display } = require('./dist/src');
console.log(display.hex(15)); // "0F"
console.log(display.hex(256, 4)); // "0100"
console.log(display.hex(256)); // "100" — no truncation
console.log(display.decimal(7, 3)); // "007"
console.log(display.boolean(false)); // "OFF"
```

## Numeric and Boolean Formatting

JavaScript numbers are not intrinsically hexadecimal or decimal: 0x20 and 32 are
the same number. display.hex and display.decimal accept nonnegative safe integers.
Width is a positive safe integer specifying a minimum digit count, defaulting to
two. Formatting never clamps to a byte, wraps, rounds, or truncates. display.boolean
accepts only true or false and returns ON or OFF, without truthiness coercion.

Invalid inputs throw M8ValidationError with the helper context, such as
display.hex, and path ["value"] or ["width"]. Width is also subject to the runtime's
string capacity: a padding RangeError becomes M8ValidationError at ["width"],
with the original error retained as cause. There is no arbitrary M8-specific
width cap; other exceptions propagate unchanged. See
[Diagnostic Constructors and Formatting Errors](contracts.md#diagnostic-constructors-and-formatting-errors).

## Choose the Appropriate Presentation

Generic helpers do not interpret units, sentinels, visibility, or owner context.
Use the representation that matches the field:

| Field | Presentation |
| --- | --- |
| Ordinary numeric value, such as a Color channel | display.hex(color.r), or display.decimal when decimal is appropriate |
| Generic boolean | display.boolean(value) for ON/OFF |
| Named choice | Its EnumValue.label, with display.hex(choice.value) when the UI also shows the number |
| Contextual or domain-specific value | The domain object's formatting or resolution method |

An unknown named value has no invented label; do not assume every EnumValue.label
is present. Context-sensitive FX labels have their own resolution rules. See
[Units, Labels, and Visibility](contracts.md#units-labels-and-visibility) and
[FX Commands](contracts.md#fx-commands).

## Domain-Specific Formatting

- ScaleInterval.enabledDisplay renders ON or --, while the generic boolean helper uses ON/OFF.
- ScaleInterval.offsetDisplay formats signed hundredths and returns null for disabled intervals.
- Scale.tuneDisplay formats tuning to two decimal places.
- Scale.noteDisplay(index, key) and Song.scaleNoteDisplay(index) resolve contextual note names.

Use {parameter}Display when domain-specific formatting is needed; ordinary numeric
parameters use the shared helpers. M8 displays RGB channels separately, so format
each Color channel individually. See the [Scale guide](scale-guide.md) and
[Theme guide](theme-guide.md) for examples.
