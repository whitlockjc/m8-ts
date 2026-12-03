---
title: Editing and Cloning a Theme
---

# Editing and Cloning a Theme

A Theme contains thirteen named Color objects, such as theme.background. Edit
RGB channels directly or convert HSV values into RGB. These CommonJS examples
run in page order from the built repository root. Shared validation, copying,
and provenance rules are in [Behavioral Contracts](contracts.md).

## Load and Edit RGB Channels

```js
const { readTheme, Theme, Color, display } = require('./dist/src');
const { readFileSync } = require('node:fs');
const theme = readTheme(readFileSync('CUSTOM.m8t'));
theme.background.r = 32;
theme.background.g = 15;
theme.background.b = 255;
console.log(display.hex(theme.background.r)); // "20"
console.log(display.hex(theme.background.g)); // "0F"
console.log(display.hex(theme.background.b)); // "FF"
```

RGB channels are integers from 0 through 255. Constructors and setters validate
these limits without clamping or rounding. Invalid edits leave the color
unchanged; see [Construction and Validation](contracts.md#construction-and-validation)
and [Validation Paths and Causes](contracts.md#validation-paths-and-causes).

Use display.hex(channel) to format each channel separately, as the M8 does.
Theme name and RGB/HSV editor mode are not stored Theme fields.

## Copy and Replace Colors

```js
const copy = theme.clone();
copy.background.r = 0;
console.log(theme.background.r); // 32

const color = new Color({ r: 1, g: 2, b: 3 });
const colorCopy = color.clone();
colorCopy.b = 255;
console.log(color.b); // 3
```

All three RGB components are required when constructing a standalone Color.
Theme completes omitted roles and channels with the M8's default colors for its
selected schema. Undefined means omitted; zero remains an explicit value, and
null is invalid for RGB channels. Existing Color instances are copied whole.

```js
const customTheme = new Theme({ textTitles: { r: 0 } });
console.log(customTheme.textTitles.g); // 32: the default title color's green channel
const defaultTheme = new Theme();
```

The thirteen roles cannot be added or removed, but their colors are editable.
Assign a Color instance to a role to install an independent copy; retained
references to the replaced Color remain detached from the Theme.

Theme.clone copies every Color and retains original-file provenance.
Color.clone and new Color(existingColor) copy RGB state independently;
new Theme(existingTheme) copies colors without source metadata. See
[Copying and Replacement](contracts.md#copying-and-replacement).

Original source bytes never reflect edits, including HSV changes. See
[Metadata and Schema Versions](contracts.md#metadata-and-schema-versions)
and [Coverage and Limitations](coverage.md).

## Edit and Inspect HSV

```js
const hsvColor = theme.selection;
hsvColor.setHSV({ h: 0x80, s: 0x80, v: 0xc0 });
console.log([hsvColor.r, hsvColor.g, hsvColor.b].map(n => display.hex(n))); // ["5F", "C0", "BF"]
const snapshot = hsvColor.hsv; // frozen { h: 0x7f, s: 0x80, v: 0xc0 }
console.log(display.hex(snapshot.h)); // "7F"
```

HSVValues uses integers from 0 through 255 for all three channels, not degrees
or percentages. setHSV({h, s, v}) requires all three values and rejects extra
fields, strings, fractions, and out-of-range numbers with M8ValidationError.
Validation completes before any RGB channel changes. For example, an invalid
saturation reports context Color.setHSV and path ["s"].

RGB is the stored state. hsv is a frozen snapshot computed from current RGB;
existing snapshots do not change after editing. Change HSV through setHSV,
not by assigning to hsv or its channels. RGB assignments also affect the next
HSV snapshot. Black and grayscale colors have hue and saturation zero.

### Conversion Precision and Evidence

Conversion quantizes values. For example, setting H=81/S=FF/V=FF (hex) produces
RGB 00/FF/FF, whose derived hue is 80. The M8 can retain edited HSV values while
switching modes, but saving and reloading reconstructs them from RGB. This API
derives HSV from RGB immediately and does not model that transient editor state.
Reapplying color.hsv is therefore not guaranteed to preserve RGB bytes; reading
the snapshot alone never changes them.

MODIFIED and DEFAULT fixtures cover RGB channels. Captured HSV inputs and saved
THEME_HSV_A/B/C fixtures on firmware 6.6.3C support the integer conversion rules.
Exhaustive M8 parity across every HSV input and other firmware releases is not
established. Zero-saturation and zero-brightness edits follow achromatic
conversion semantics; they have synthetic API coverage rather than dedicated
M8 edit captures. This evidence does not establish an m8c round trip of
programmatically edited output.


## Encode a Theme File

```js
const { writeTheme } = require('./dist/src');
const themeOutput = writeTheme(theme);
const reloadedTheme = readTheme(themeOutput);
console.log(reloadedTheme.background.r); // 32
```

{@link writeTheme} accepts a genuine Theme and returns fresh Uint8Array file
bytes. Your application decides whether and where to save them. Writing does
not mutate the Theme, its Colors, or metadata.source.bytes. It uses theme.schema,
with no version override or conversion options. Invalid instances, unsupported
writer schemas, or unencodable values raise M8ValidationError with structured
paths. See [Theme Output Contracts](contracts.md#theme-output).

Schema 1.0.2 is shared by the supported firmware families. Kaitai generates the
color order, offsets, and channel widths: thirteen RGB triples after the file
header. New Themes already contain all thirteen colors completed by their constructor;
the writer does not fill missing public data. The reviewed DEFAULT fixture supplies only the new file's
header. Loaded Themes retain private encoding independently of public metadata,
including through new Theme(existingTheme) and clone(). The current Theme body
contains no unknown regions or padding.

Writing uses RGB as stored state. It does not call hsv or setHSV and does not
store an RGB/HSV editing-mode flag, theme name, or transient editor state.
Unchanged reads, copies, and clones round-trip exactly. All six existing Theme
files are also recreated byte-for-byte through independent literal RGB
constructor and setter recipes. Recorded HSV edits reproduce A/B/C in full;
B's untouched cursor retains its RGB rather than reapplying its derived HSV.
These are programmatic fixture comparisons. An M8 reload of newly authored
output remains an additional integration check, not a prerequisite for them.

See [JSON and YAML Files](file-format-guide.md) for explicit format selection,
complete document shapes, optional byte preservation, and import validation.
