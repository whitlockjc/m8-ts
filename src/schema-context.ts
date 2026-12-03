import { schemaContexts } from '../generated/schema-contexts';
import { validationError, validationAt } from './validation';
/** Select a schema directly or resolve it through a registered firmware family. Never converts content.
 * @category Values and Metadata
 */
export type SchemaOptions = {
    readonly schemaVersion: string;
    readonly firmwareVersion?: never;
} | {
    readonly firmwareVersion: string;
    readonly schemaVersion?: never;
};
/** Immutable current encoding/capability context, separate from original-file metadata.
 * @category Values and Metadata
 */
export interface SchemaContext {
    /** File family owning this component's version. */ readonly kind: 'song' | 'instrument' | 'scale' | 'theme';
    /** Domain component; distinguishes a nested component from its enclosing file. */ readonly component: string;
    /** Owning file-schema version, never a firmware version. */ readonly version: string;
    /** Stable component identity within this registered context. */ readonly id: string;
}
type Kind = SchemaContext['kind'];
/** @internal Registered versions derived from generated schemas. */
export type SchemaVersion<K extends Kind> = Extract<(typeof schemaContexts)[keyof typeof schemaContexts], {
    kind: K;
}>['version'];
type Entry = {
    kind: Kind;
    version: string;
    id: string;
    firmware: readonly string[];
    components: Readonly<Record<string, string>>;
    capabilities: Readonly<Record<string, string | boolean | null>>;
};
const entries: Readonly<Record<string, Entry>> = schemaContexts;
const contexts = new WeakMap<object, SchemaContext>();
const descriptors = new Map<string, SchemaContext>();
function family(component: string): Kind {
    if (['effects', 'modFx', 'songRow'].includes(component))
        return 'song';
    if (component === 'hypersynthParameters')
        return 'instrument';
    return component as Kind;
}
export function schemaOf(value: object): SchemaContext { const c = contexts.get(value); if (!c)
    throw validationError('schema', 'a schema-aware domain instance'); return c; }
export function schemaEntry(context: SchemaContext): Entry { return entries[context.kind + ':' + context.version]!; }
export function selectSchema(component: string, options: SchemaOptions | undefined, context: string, copy?: SchemaContext): SchemaContext {
    const kind = family(component);
    let version: string | undefined;
    if (options !== undefined) {
        if (!options || typeof options !== 'object' || Array.isArray(options))
            throw validationError(validationAt(context, 'schema'), 'schemaVersion or firmwareVersion options');
        const keys = Reflect.ownKeys(options);
        if (keys.length !== 1 || !['schemaVersion', 'firmwareVersion'].includes(String(keys[0])))
            throw validationError(validationAt(context, 'schema'), 'exactly one of schemaVersion or firmwareVersion');
        const key = keys[0] as 'schemaVersion' | 'firmwareVersion';
        const value = options[key];
        if (typeof value !== 'string')
            throw validationError(validationAt(context, key), 'a version string');
        if (key === 'schemaVersion')
            version = value;
        else {
            if (!/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.((0|[1-9][0-9]*)|x)$/.test(value))
                throw validationError(validationAt(context, 'firmwareVersion'), 'an exact numeric firmware version or minor range');
            const firmware = value.split('.').slice(0, 2).join('.') + '.x';
            const candidates = Object.values(entries).filter(e => e.kind === kind && e.firmware.includes(firmware));
            if (candidates.length !== 1)
                throw validationError(validationAt(context, 'firmwareVersion'), 'a uniquely registered firmware family for ' + kind);
            version = candidates[0]!.version;
        }
    }
    else if (copy)
        version = copy.version;
    else {
        const candidates = Object.values(entries).filter(e => e.kind === kind);
        if (candidates.length === 1)
            version = candidates[0]!.version;
    }
    const entry = entries[kind + ':' + version];
    if (!entry)
        throw validationError(validationAt(context, 'schemaVersion'), 'an explicit supported ' + kind + ' schema context');
    if (copy && (copy.kind !== kind || copy.version !== version))
        throw validationError(validationAt(context, 'schemaVersion'), 'the original schema context; conversion is not supported');
    const key = kind + ':' + version + ':' + component;
    if (!descriptors.has(key))
        descriptors.set(key, Object.freeze({ kind, component, version: entry.version, id: entry.id + '::' + component }));
    return descriptors.get(key)!;
}
export function bindSchema(target: object, component: string, options: SchemaOptions | undefined, context: string, copy?: object): SchemaContext {
    const c = selectSchema(component, options, context, copy ? schemaOf(copy) : undefined);
    contexts.set(target, c);
    return c;
}
export function childSchema(parent: SchemaContext, component: string): SchemaOptions {
    const key = schemaEntry(parent).components[component];
    return { schemaVersion: key ? entries[key]!.version : parent.version };
}
export function requireSchema(value: object, parent: SchemaContext, component: string, path: string): void {
    const expected = selectSchema(component, childSchema(parent, component), path);
    const actual = schemaOf(value);
    if (actual.kind !== expected.kind || actual.version !== expected.version)
        throw validationError(path, expected.kind + ' schema ' + expected.version + '; conversion is not supported');
}
