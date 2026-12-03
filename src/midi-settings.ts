import type { Project650_Midi } from '../generated/model';
import { catalogs as c, enumValue, toggle } from './values';

/** Readable saved MIDI configuration, without simulating MIDI processing. */
export function createMidiSettings(raw: Project650_Midi) {
  const sync = raw.syncSettings;
  return {
    syncIn: {
      clock: toggle(sync.syncInClock),
      transport: enumValue(c.project_6_5_0_sync_transport, sync.syncInTransport),
    } as const,
    syncOut: {
      clock: toggle(sync.syncOutClock),
      transport: enumValue(c.project_6_5_0_sync_transport, sync.syncOutTransport),
    } as const,
    recording: {
      noteChannel: raw.recordNoteChannel,
      velocity: toggle(raw.recordVelocity),
      delayKill: enumValue(c.project_6_5_0_record_delay_kill, raw.recordDelayKill),
    } as const,
    controlMapChannel: enumValue(c.project_6_5_0_control_map_channel, raw.controlMapChannel),
    songRowCueChannel: raw.songRowCueChannel,
    trackInput: raw.trackMidiInputChannels.map((channel, index) => {
      const instrument = raw.trackMidiInputInstruments[index];
      if (instrument === undefined) throw new TypeError(`Missing MIDI input instrument for track ${index}`);
      return { channel, instrument } as const;
    }) as ReadonlyArray<Readonly<{ channel: number; instrument: number }>>,
    programChange: toggle(raw.programChange),
    mode: enumValue(c.project_6_5_0_input_mode, raw.mode),
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface MidiSettingsView extends ReturnType<typeof createMidiSettings> {}
