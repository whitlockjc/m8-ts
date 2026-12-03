// Documentation-only projections. Never change emitted declarations or runtime catalogs.
import fs from 'node:fs';
import {DocumentReflection, LiteralType, ReferenceType, UnionType} from 'typedoc';

export const catalogFingerprint = entries => JSON.stringify(Object.entries(entries).sort((a, b) => Number(a[0]) - Number(b[0])));
export function schemaCatalogs() {
  const source = fs.readFileSync(new URL('../generated/catalogs.ts', import.meta.url), 'utf8');
  return JSON.parse(source.slice(source.indexOf('=') + 1).replace(/as const;\s*$/, '').trim());
}
function catalogEntries(type) {
  if (type?.type !== 'reflection') return;
  const rows = type.declaration.children ?? [], entries = {};
  for (const row of rows) {
    if (!/^\d+$/.test(row.name)) return;
    const fields = row.type?.declaration?.children ?? [];
    const id = fields.find(field => field.name === 'id')?.type;
    const label = fields.find(field => field.name === 'label')?.type;
    if (id?.type !== 'literal' || label?.type !== 'literal') return;
    entries[row.name] = {id: id.value, label: label.value};
  }
  return rows.length ? entries : undefined;
}
const title = key => {
  const [, domain, major, minor, patch, field] = key.match(/^(.*?)_(\d+)_(\d+)_(\d+)_(.*)$/) ?? [];
  if (!domain) throw new Error(`Unexpected schema catalog name: ${key}`);
  const words = text => text.split('_').map(word => ({midi:'MIDI',fm:'FM',fx:'FX',eq:'EQ',cc:'CC',lfo:'LFO',dj:'DJ'}[word] ?? word[0].toUpperCase()+word.slice(1))).join('');
  return `${words(domain)}${words(field)}Catalog${major}${minor}${patch}`;
};
const cell = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('|','&#124;');
// Use resolved identities, not display strings: distinct object types can have
// the same abbreviated TypeDoc text. Leave unfamiliar element types expanded.
function tupleElementKey(type) {
  if (type.type === 'intrinsic') return JSON.stringify(['intrinsic',type.name]);
  if (type.type === 'literal') return JSON.stringify(['literal',type.value],(_key,value)=>typeof value==='bigint'?String(value)+'n':value);
  if (type.type === 'reference' && type.reflection) {
    const args=(type.typeArguments ?? []).map(tupleElementKey);
    return args.every(arg=>arg!==undefined) ? JSON.stringify(['reference',type.reflection.id,args]) : undefined;
  }
  if (type.type === 'union') {
    const parts=type.types.map(tupleElementKey);
    return parts.every(part=>part!==undefined) ? JSON.stringify(['union',parts]) : undefined;
  }
}
export function compactTypes(project) {
  const catalogs = schemaCatalogs(), byContents = new Map(), documents = new Map();
  for (const [key, entries] of Object.entries(catalogs)) {
    const fingerprint = catalogFingerprint(entries);
    if (!byContents.has(fingerprint)) byContents.set(fingerprint, []);
    byContents.get(fingerprint).push(key);
  }
  function referenceForEntries(entries) {
    const fingerprint = catalogFingerprint(entries), keys = byContents.get(fingerprint);
    if (!keys) throw new Error('Public enum catalog does not match schema-generated data');
    if (!documents.has(fingerprint)) {
      const key = keys[0];
      const content = [
        '# '+title(key), '',
        'Schema-generated numeric choices. This is a documentation reference, not a package export.',
        '', 'Source catalogs: '+keys.map(key=>'`'+key+'`').join(', ')+'.', '',
        'Unknown stored codes retain their numeric value and have no ID or label. These tables do not widen authoring limits.', '',
        '| Value (Hex) | Value (Decimal) | ID | M8 Label |', '| --- | --- | --- | --- |',
        ...Object.entries(catalogs[key]).sort((a,b)=>Number(a[0])-Number(b[0])).map(([value, entry]) =>
          `| ${Number(value).toString(16).toUpperCase().padStart(2,'0')} | ${value} | ${cell(entry.id)} | ${cell(entry.label)} |`),
      ].join('\n');
      const doc = new DocumentReflection(title(key), project, [{kind:'text',text:content}], {category:'Enum Catalogs',schemaCatalogs:keys});
      project.addChild(doc);
      project.registerReflection(doc);
      documents.set(fingerprint, doc);
    }
    const doc = documents.get(fingerprint);
    return ReferenceType.createResolvedReference(doc.name, doc, project);
  }
  function catalogReference(type) {
    const entries = catalogEntries(type);
    return entries ? referenceForEntries(entries) : type;
  }
  const fixedTuple = project.children.find(child => child.name === 'FixedTuple');
  const memo = new WeakMap();
  function compact(type) {
    if (!type || typeof type !== 'object' || !type.type) return type;
    if (memo.has(type)) return memo.get(type);
    memo.set(type, type);
    // TypeDoc sometimes fully evaluates EnumValue into its correlated object
    // union. Recover the compact name only when every branch matches the exact
    // named-value shape and the entire catalog matches schema data.
    if (type.type === 'union') {
      const choices = new Set(), extras = []; let unknown = false, valid = true;
      const choice = (value, entry) => JSON.stringify([Number(value), entry.id, entry.label]);
      for (const branch of type.types) {
        if ((branch.type === 'literal' && branch.value === null) ||
            (branch.type === 'intrinsic' && branch.name === 'undefined')) { extras.push(branch); continue; }
        const fields = branch.type === 'reflection' ? branch.declaration.children : undefined;
        if (!fields || fields.length !== 4 || !fields.every(f => ['known','id','label','value'].includes(f.name))) { valid=false; break; }
        const props = Object.fromEntries(fields.map(f => [f.name,f.type]));
        if (props.known?.type === 'literal' && props.known.value === false &&
            props.value?.type === 'intrinsic' && props.value.name === 'number' &&
            props.id?.name === 'undefined' && props.label?.name === 'undefined') { unknown=true; continue; }
        if (props.known?.type !== 'literal' || props.known.value !== true ||
            !['id','label','value'].every(key => props[key]?.type === 'literal') || typeof props.value.value !== 'number') { valid=false; break; }
        choices.add(choice(props.value.value,{id:props.id.value,label:props.label.value}));
      }
      if (valid && choices.size) {
        // Contextual destinations can have the same numeric code with different
        // labels. Keep them as a union of complete catalogs, never a merged map.
        const candidates = [...byContents.values()].map(keys => ({entries:catalogs[keys[0]], choices:Object.entries(catalogs[keys[0]]).map(([v,e])=>choice(v,e))}))
          .filter(candidate => candidate.choices.every(value => choices.has(value)));
        const remaining = new Set(choices), selected = [];
        while (remaining.size) {
          candidates.sort((a,b)=>b.choices.filter(v=>remaining.has(v)).length-a.choices.filter(v=>remaining.has(v)).length);
          const best = candidates.shift();
          if (!best || !best.choices.some(v=>remaining.has(v))) break;
          selected.push(best.entries);
          best.choices.forEach(value => remaining.delete(value));
        }
        if (!remaining.size) {
          const name = unknown ? 'EnumValue' : 'KnownEnumValue';
          const result = ReferenceType.createResolvedReference(name, project.children.find(child => child.name === name), project);
          const refs = selected.map(referenceForEntries);
          result.typeArguments = [refs.length === 1 ? refs[0] : new UnionType(refs)];
          const compacted = extras.length ? new UnionType([result,...extras]) : result;
          memo.set(type,compacted);
          return compacted;
        }
      }
    }
    if (type.type === 'reference' && ['EnumValue','KnownEnumValue'].includes(type.name)) {
      type.typeArguments = type.typeArguments?.map(arg => {
        if (arg.type === 'union') { arg.types = arg.types.map(catalogReference); return arg; }
        return catalogReference(arg);
      });
    }
    if (type.type === 'typeOperator' && type.operator === 'readonly' && type.target?.type === 'tuple') {
      const elements = type.target.elements;
      const elementKey=elements.length ? tupleElementKey(elements[0]) : undefined;
      if (elementKey !== undefined && elements.every(element => tupleElementKey(element) === elementKey)) {
        const result = ReferenceType.createResolvedReference('FixedTuple', fixedTuple, project);
        result.typeArguments = [compact(elements[0]), new LiteralType(elements.length)];
        memo.set(type,result);
        return result;
      }
    }
    // Traverse type-bearing fields, never reflection/project backreferences.
    for (const key of ['typeArguments','types','elements']) if (Array.isArray(type[key])) type[key] = type[key].map(compact);
    for (const key of ['elementType','target','checkType','extendsType','trueType','falseType','objectType','indexType','parameterType','templateType','nameType'])
      if (type[key]?.type) type[key] = compact(type[key]);
    return type;
  }
  for (const reflection of Object.values(project.reflections)) {
    if (reflection.type) reflection.type = compact(reflection.type);
    if (reflection.default?.type) reflection.default = compact(reflection.default);
    for (const key of ['extendedTypes','implementedTypes']) if (reflection[key]) reflection[key] = reflection[key].map(compact);
  }
}
