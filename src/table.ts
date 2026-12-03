import type { Table601, Modulation601_Slot } from '../generated/model';
import { catalogs as c, enumValue, unknownEnum } from './values';
import type { EnumValue } from './values';
import type { InstrumentContext } from './modulation';
import { modFxCatalogs, modFxLayout } from '../generated/fx-catalogs';

import {instrumentCommands} from './fx-command';
type TableOwner = keyof typeof instrumentCommands;
// Distribute over catalogs so overlapping numeric codes retain every valid label.
type ContextualModCommand = { [K in keyof typeof modFxCatalogs]: EnumValue<typeof modFxCatalogs[K]> }[keyof typeof modFxCatalogs];
/** Internal table adapter type used by domain hydration.
 * @internal
 */
export type TableCommand<T extends TableOwner> = EnumValue<typeof instrumentCommands[T]>
  | EnumValue<typeof c.sequencing_6_5_0_fx_command> | ContextualModCommand;
/** Internal table adapter type used by domain hydration.
 * @internal
 */
export type InstrumentTable<T extends TableOwner> = Readonly<{
  rows: ReadonlyArray<Readonly<{
    transpose: number;
    volume: number | null;
    fx: ReadonlyArray<Readonly<{ command: TableCommand<T>; value: number }>>;
  }>>;
}>;

/** Internal catalog lookup; callers supply current domain or parsed context. */
export function resolveTableCommand(value: number, type?: TableOwner, modulatorTypes?: readonly (keyof typeof modFxCatalogs | undefined)[]): TableCommand<TableOwner> {
  if (type) {
    const position = value - modFxLayout.base;
    if (position >= 0 && position < modFxLayout.slots * modFxLayout.parametersPerSlot) {
      const modType = modulatorTypes?.[Math.floor(position / modFxLayout.parametersPerSlot)];
      return modType ? enumValue(modFxCatalogs[modType], value) as ContextualModCommand : unknownEnum(value);
    }
    const catalog = instrumentCommands[type];
    if (Object.prototype.hasOwnProperty.call(catalog, value)) return enumValue(catalog, value);
  }
  return enumValue(c.sequencing_6_5_0_fx_command, value);
}

/** Internal command resolver shared by table and Phrase display adapters. */
export function createCommandResolver<T extends TableOwner>(
  owner: InstrumentContext<T>, modulators: readonly Modulation601_Slot[],
) {
  if (owner.schemaVersion !== '6.0.1' && owner.schemaVersion !== '6.0.2') {
    throw new TypeError('Unsupported owning instrument format');
  }
  if (!instrumentCommands[owner.type]) throw new TypeError('Unsupported table owner');
  function command(value: number): TableCommand<T> {
    return resolveTableCommand(value, owner.type, modulators.map(slot => enumValue(c.modulation_6_0_1_type, slot.modulationType).id)) as TableCommand<T>;
  }
  return command;
}

/** Internal snapshot adapter. Uses saved owner context; does not execute FX. */
export function createInstrumentTable<T extends TableOwner>(
  table: Table601, owner: InstrumentContext<T>, modulators: readonly Modulation601_Slot[],
): InstrumentTable<T> {
  const command = createCommandResolver(owner, modulators);
  return { rows: tableRows(table, fx => {
    const resolved = command(fx.command);
    return {command: resolved, value: fx.value};
  }) };
}

/** Shared structural row conversion; command interpretation belongs to the caller. */
function tableRows<T>(table: Table601, fxView: (fx: Table601['rows'][number]['fx'][number]) => T) {
  return table.rows.map(row => ({
    transpose: row.transpose,
    volume: row.volume === 0xff ? null : row.volume,
    fx: row.fx.map(fxView),
  } as const));
}

/** Context-free Song table. Only shared commands are resolved; arguments remain numeric. */
export function createSongTable(raw: Table601) {
  return {
    rows: tableRows(raw, fx => {
      const command = enumValue(c.sequencing_6_5_0_fx_command, fx.command);
      return {command, value: fx.value} as const;
    }),
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface SongTableView extends ReturnType<typeof createSongTable> {}

/** Internal command-family classification from generated catalogs. */
export function requiresInstrument(value: number): boolean {
  // Modulator placeholders in the shared catalog still need a slot type. Other
  // shared entries (including unset) are independent of instrument catalogs.
  if (value >= modFxLayout.base && value < modFxLayout.base + modFxLayout.slots * modFxLayout.parametersPerSlot) return true;
  return !Object.prototype.hasOwnProperty.call(c.sequencing_6_5_0_fx_command, value) &&
    Object.values(instrumentCommands).some(catalog => Object.prototype.hasOwnProperty.call(catalog, value));
}

/** Internal name-family hint for actionable missing-context errors. No fallback selection. */
export function instrumentCommandName(name: string): boolean {
  return [...Object.values(instrumentCommands), ...Object.values(modFxCatalogs)].some(catalog =>
    Object.entries(catalog).some(([code, entry]) => requiresInstrument(Number(code)) && (entry.id === name || entry.label === name)));
}
