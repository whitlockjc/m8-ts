// Public root contract: erased types must not silently leak back into the API.
import type {ModulatorSlots, AnyModulator, FXCommandValue, InstrumentTypeWithModulators} from '../src';
import {FX, Sampler, Wavsynth, Macrosynth, FMSynth, Hypersynth, External, MIDIOut} from '../src';
import type {TableCommand} from '../src/table';
import {collectionSizes} from '../generated/collection-sizes';
type Assert<T extends true> = T;
type Equal<A,B> = [A] extends [B] ? [B] extends [A] ? true : false : false;
type FXCatalogsUnchanged = Assert<Equal<FXCommandValue,TableCommand<InstrumentTypeWithModulators>>>;
type ResolvedFX = Assert<Equal<ReturnType<typeof FX.resolveCommand>,FXCommandValue | null>>;
type FourSlots = Assert<Equal<ModulatorSlots['length'],4>>;
type SlotMember = Assert<Equal<ModulatorSlots[number],AnyModulator>>;
declare const slots: ModulatorSlots;
// @ts-expect-error Fixed collections cannot grow.
slots.push(slots[0]);
// @ts-expect-error Owner methods replace slots; arrays do not.
slots[0] = slots[1];
// @ts-expect-error Fixed four-slot tuple has no fifth slot.
slots[4];
type SamplerSlots = Assert<Equal<Sampler['modulators'],ModulatorSlots>>;
type SamplerCount = Assert<Equal<(typeof collectionSizes)['Sampler']['modulators'],ModulatorSlots['length']>>;
type WavsynthSlots = Assert<Equal<Wavsynth['modulators'],ModulatorSlots>>;
type WavsynthCount = Assert<Equal<(typeof collectionSizes)['Wavsynth']['modulators'],ModulatorSlots['length']>>;
type MacrosynthSlots = Assert<Equal<Macrosynth['modulators'],ModulatorSlots>>;
type MacrosynthCount = Assert<Equal<(typeof collectionSizes)['Macrosynth']['modulators'],ModulatorSlots['length']>>;
type FMSynthSlots = Assert<Equal<FMSynth['modulators'],ModulatorSlots>>;
type FMSynthCount = Assert<Equal<(typeof collectionSizes)['FMSynth']['modulators'],ModulatorSlots['length']>>;
type HypersynthSlots = Assert<Equal<Hypersynth['modulators'],ModulatorSlots>>;
type HypersynthCount = Assert<Equal<(typeof collectionSizes)['Hypersynth']['modulators'],ModulatorSlots['length']>>;
type ExternalSlots = Assert<Equal<External['modulators'],ModulatorSlots>>;
type ExternalCount = Assert<Equal<(typeof collectionSizes)['External']['modulators'],ModulatorSlots['length']>>;
type MIDIOutSlots = Assert<Equal<MIDIOut['modulators'],ModulatorSlots>>;
type MIDIOutCount = Assert<Equal<(typeof collectionSizes)['MIDIOut']['modulators'],ModulatorSlots['length']>>;

// @ts-expect-error Stored current-note records are internal hydration data.
import type {HypersynthCurrentChord} from '../src';
// @ts-expect-error Stored-state factories are internal.
import {hypersynthParametersFromValues} from '../src';

// @ts-expect-error Chord storage state is internal.
import type {ChordState} from '../src';

// @ts-expect-error Parsed Song state is internal.
import type {SongState} from '../src';

// @ts-expect-error Stored Song-row state is internal.
import type {SongRowState} from '../src';
