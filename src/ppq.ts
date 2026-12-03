import { catalogs as c, enumValue } from './values';

/** Pulses per quarter note, decoded from the stored selector.
 * @category Values and Metadata
 */
export enum Ppq {
  PPQ24 = 24,
  PPQ48 = 48,
  PPQ96 = 96,
  PPQ192 = 192,
}

export function decodePpq(selector: number): Ppq | undefined {
  switch (enumValue(c.sequencing_6_5_0_groove_ppq, selector).id) {
    case 'ppq_24': return Ppq.PPQ24;
    case 'ppq_48': return Ppq.PPQ48;
    case 'ppq_96': return Ppq.PPQ96;
    case 'ppq_192': return Ppq.PPQ192;
    default: return undefined;
  }
}
