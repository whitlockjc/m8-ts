Read Dirtywave M8 files into JavaScript classes, edit their controls, and make
independent copies. Use the guides for examples and the API reference for exact
constructor inputs, properties, and methods.

## Guides

- [Behavioral Contracts](contracts.md)
- [Coverage and Limitations](coverage.md)
- [Creating and Editing a Scale](scale-guide.md)
- [Editing and Cloning a Song](song-guide.md)
- [Editing and Cloning a Theme](theme-guide.md)
- [Editing and Cloning Modulators](modulator-guide.md)
- [Editing Common Instrument Properties](instrument-guide.md)
- [Editing Instrument Tables](table-guide.md)
- [JSON and YAML Files](file-format-guide.md)
- [Schema Context](schema-context-guide.md)
- [Shared Display Helpers](display-guide.md)

## API Reference

- **File Operations:** {@link readM8}, {@link readSong}, {@link readInstrument},
  {@link readScale}, {@link readTheme}, {@link writeScale}, {@link writeTheme}, {@link writeInstrument}, {@link writeSong}
- **File Objects:** {@link Song}, {@link Instrument}, {@link Scale}, {@link Theme}
- **Sequencing:** {@link Chain}, {@link Phrase}, {@link Table}, {@link Groove}, {@link FX}
- **Sound and MIDI:** {@link Mixer}, {@link Effects}, {@link EQ},
  {@link MIDISettings}, {@link MIDIMapping}
- **Utilities:** {@link display}, {@link findSchemaVersion}, {@link parseM8}
- **Errors:** {@link M8ValidationError}, {@link M8ReadError}

The sidebar groups reference pages by domain. Each domain's **Supporting Types**
section contains constructor options and related input/result types. These types
are also linked from the classes, functions, and properties that use them.
