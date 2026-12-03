# Theme Guide Before Consolidation

Historical review record from reader commit 0a05f41. Use the
[current Theme guide](../theme-guide.md) for usage.

Read a Theme into thirteen top-level named Color objects, such as theme.background. Their numeric RGB channels are
editable; the named slots are fixed. MODIFIED and DEFAULT fixtures cover RGB
channels; captured HSV inputs and saved THEME_HSV_A/B/C fixtures on 6.6.3C
support HSV conversion.

```js
const { readTheme, Color, display } = require('./dist/src');
const { readFileSync } = require('node:fs');
const theme = readTheme(readFileSync('CUSTOM.m8t'));
theme.background.r = 32;
theme.background.g = 15;
theme.background.b = 255;
console.log(display.hex(theme.background.r)); // "20"
console.log(display.hex(theme.background.g)); // "0F"
console.log(display.hex(theme.background.b)); // "FF"
```

RGB values must be integers from 0 through 255. Constructors and setters enforce
these schema-derived byte limits in JavaScript and TypeScript. Invalid edits
throw M8ValidationError with context "Color" and path ["r"], for example, and leave state
unchanged. Values are never clamped or rounded.

`display.hex(channel)` handles ordinary hexadecimal formatting. Color has no
per-channel display getters or grouped display record. It has no composite `hex` getter: M8 displays the three channels separately. Internal Theme adapter snapshots retain
their existing shape.

## Copying and Ownership

```js
const copy = theme.clone();
copy.background.r = 0;
console.log(theme.background.r); // 32

const color = new Color({ r: 1, g: 2, b: 3 });
const colorCopy = color.clone();
colorCopy.b = 255;
console.log(color.b); // 3
```

Theme.clone copies every Color and retains original-file provenance. Its source
bytes remain defensive copies of the original file, not the edited Theme.
Color.clone returns independent RGB state. `new Color(existingColor)` also copies
its channels. `new Theme(existingTheme)` copies colors without source metadata.
All three RGB components are required when constructing a Color. ThemeOptions
requires all thirteen color roles directly at the top level, each supplied as
RGB values or a Color. Theme has no colors wrapper, and its constructor does
not accept derived hex/display fields. Defaulted Theme
and Color creation remains a separate review; no defaults are invented here.

The thirteen roles cannot be added or removed. Edit a contained Color's channels
or assign a Color instance to a named role to install an independent copy. Theme name and RGB/HSV editor mode are not stored Theme
fields. There is no writer yet, and this slice does not claim an m8c round trip
of programmatically edited output.


## HSV Editing

```js
const hsvColor = theme.selection;
hsvColor.setHSV({ h: 0x80, s: 0x80, v: 0xc0 });
console.log([hsvColor.r, hsvColor.g, hsvColor.b].map(n => display.hex(n))); // ["5F", "C0", "BF"]
const snapshot = hsvColor.hsv; // frozen { h: 0x7f, s: 0x80, v: 0xc0 }
console.log(display.hex(snapshot.h)); // "7F"
```

`HSVValues` uses integer bytes 0–255 for all three channels, not degrees or
percentages. `setHSV({h, s, v})` requires all three values and rejects extra fields,
strings, fractions and out-of-range numbers with `M8ValidationError`. Its path
identifies the problem, for example context `Color.setHSV` and path `["s"]`. Validation completes before
any RGB channel changes; a rejected call leaves the color unchanged.

RGB is the stored state. `hsv` is a frozen snapshot computed from current RGB;
existing snapshots do not change after editing. Change HSV through `setHSV`,
not by assigning to `hsv` or its channels. RGB assignments also affect the next
HSV snapshot. Black and grayscale colors have hue and saturation zero.

Conversion necessarily quantizes values. For example, setting H=81/S=FF/V=FF
produces RGB 00/FF/FF, whose derived hue is 80. The M8 can retain edited HSV
values while switching modes, but saving and reloading reconstructs them from
RGB. This API derives HSV from RGB immediately and does not model that transient
editor state. Reapplying `color.hsv` is therefore not guaranteed to preserve RGB
bytes; reading the snapshot alone never changes them.

The integer conversion rules match recorded firmware 6.6.3C examples; exhaustive
M8 parity across every HSV input and other firmware releases is not established.
Zero-saturation and zero-brightness edits follow achromatic conversion semantics;
they have synthetic API coverage rather than dedicated M8 edit captures.
Clones own their RGB state independently, and HSV edits do not change original
source bytes. There is still no file writer.

<a id="remaining-named-owned-component-replacements"></a>

## Named Owned-Component Replacement

External and MIDI Out parameters, all six modulator parameter objects, named
Custom CCs and all thirteen Theme colors support validated instance replacement
with independent copying and atomic rejection. Same-context stored outliers are
preserved; cross-context Custom CC copies validate against the destination policy.
Modulators retain their actual instrument owner, type, destination and amount.
Old references detach; cloning remains independent and provenance stays original.

See [the consolidated review](../owned-component-replacement-review.md) for the API
matrix, examples, evidence boundaries and remaining separate review topics.
