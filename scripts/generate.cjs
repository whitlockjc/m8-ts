const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { root, revision, verifySource } = require('./source.cjs');
verifySource();
assert.equal(execFileSync('kaitai-struct-compiler', ['--version'], { encoding: 'utf8' }).trim(), 'kaitai-struct-compiler 0.11');
const { load, resolve, fixedSize } = require(path.join(root, 'tools/ksy-layout'));
const { targets, schemaVersions } = require(path.join(root, 'tools/firmware-targets'));
const out = path.resolve(__dirname, '../generated');
fs.mkdirSync(out, { recursive: true });
// Canonical semantic defaults and File interchange schema.
execFileSync(process.execPath, [path.join(root, 'tools/generate-defaults.js'), '--check'], {stdio:'pipe'});
fs.copyFileSync(path.join(root, 'defaults/generated/defaults.json'), path.join(out, 'defaults.json'));
fs.copyFileSync(path.join(root,'object-format/v1.schema.json'),path.join(out,'object-format.json'));
fs.copyFileSync(path.join(root,'tools/object-format/yaml.js'),path.join(out,'object-yaml.js'));
fs.copyFileSync(path.join(root,'tools/object-format/enums.js'),path.join(out,'object-enums.js'));
fs.copyFileSync(path.join(root,'tools/object-format/decimal.js'),path.join(out,'object-decimal.js'));
const camel = s => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
const pascal = s => { const c = camel(s); return c[0].toUpperCase() + c.slice(1); };
const contexts = new Map();
function visit(ctx) {
  if (contexts.has(ctx.file)) return;
  contexts.set(ctx.file, ctx);
  ctx.imports.forEach(visit);
}
const rows = [];
for (const [firmware, target] of Object.entries(targets)) {
  const entry = load(path.join(root, target.entry));
  visit(entry);
  execFileSync('kaitai-struct-compiler', ['-t', 'javascript', '--outdir', out, entry.file], { stdio: 'pipe' });
  const versions = schemaVersions(target);
  const header = entry.imports.find(c => c.data.meta.id === 'file_header');
  for (const [key, type] of Object.entries(entry.data.seq.find(f => f.id === 'body').type.cases)) {
    const kind = key.split('::').at(-1);
    const [owner] = resolve(entry, type);
    const kindId = Object.entries(header.data.enums.file_kind).find(([, v]) => v.id === kind)[0];
    rows.push({ firmware, kind, kindId: Number(kindId), version: versions.get(kind), body: pascal(owner.data.meta.id), parser: pascal(entry.data.meta.id), layout: path.relative(root, owner.file) });
  }
}
// Preserve exact Instrument data records without duplicating schema offsets.
const instrumentRecords = {};
for (const row of rows.filter(r => r.kind === 'song' || r.kind === 'instrument')) {
  const entry = load(path.join(root, targets[row.firmware].entry));
  const body = load(path.join(root, row.layout));
  const headerSize = fixedSize(entry.data.seq[0], entry);
  const name = row.kind === 'song' ? 'instruments' : 'instrument';
  let offset = headerSize;
  for (const field of body.data.seq) {
    if (field.id === name) {
      const [owner] = resolve(body, field.type);
      const schemaVersion = owner.data.meta.id.replace('instrument_', '').replaceAll('_', '.');
      instrumentRecords[row.kind + ':' + row.version] = {
        schemaVersion, offset, size: fixedSize({...field, repeat: undefined}, body),
        count: field['repeat-expr'] ?? 1,
      };
      break;
    }
    offset += fixedSize(field, body);
  }
}
fs.writeFileSync(path.join(out, 'instrument-records.ts'),
  '// Generated from canonical schema layouts; do not edit.\nexport const instrumentRecords = '
  + JSON.stringify(instrumentRecords, null, 2) + ' as const;\n');

// Directory capacity and location are canonical Song layout facts.
const songDirectories = {};
for (const row of rows.filter(r=>r.kind==='song')) {
  const entry=load(path.join(root,targets[row.firmware].entry)),body=load(path.join(root,row.layout));
  let offset=fixedSize(entry.data.seq[0],entry);
  for(const field of body.data.seq) {
    if(field.id==='directory') {songDirectories[row.version]={offset,size:fixedSize(field,body)};break;}
    offset+=fixedSize(field,body);
  }
  assert.ok(songDirectories[row.version],'Song directory layout must be reviewed');
}
fs.writeFileSync(path.join(out,'song-directory.ts'),'// Generated from canonical schemas; do not edit.\nexport const songDirectories = '+JSON.stringify(songDirectories,null,2)+' as const;\n');

// Context relationships and capabilities follow resolved canonical fields, not firmware conditionals.
const schemaContexts = {};
for (const row of rows) {
  const body = load(path.join(root, row.layout));
  const id = `${row.kind}:${row.version}`;
  if (schemaContexts[id]) { schemaContexts[id].firmware.push(row.firmware); continue; }
  const info = {kind:row.kind, version:row.version, id:body.data.meta.id, firmware:[row.firmware], components:{}, capabilities:{}};
  const component = (fieldId) => {
    const field = body.data.seq.find(f=>f.id===fieldId);
    if (!field) return undefined;
    const [owner, definition] = resolve(body,field.type);
    return {owner,definition,id:owner.data.meta.id};
  };
  if (row.kind === 'song') {
    for (const [name,field] of Object.entries({instrument:'instruments',scale:'scales'})) {
      const c=component(field);
      const route=rows.find(r=>r.kind===name && load(path.join(root,r.layout)).data.meta.id===c.id);
      assert.ok(route,`Unregistered embedded component ${c.id}`);
      info.components[name]=`${name}:${route.version}`;
    }
    info.capabilities.rowColors=body.data.seq.some(f=>f.id==='row_bookmark_colors');
    const effects=component('effects_and_scope');
    const type=effects.definition.seq.find(f=>f.id==='mod_fx_type');
    info.capabilities.modFxCatalog=effects.id+'_'+type.enum;
  }
  if (row.kind === 'instrument') {
    const shape=body.data.types.hypersynth_body.seq.find(f=>f.id==='shape');
    info.capabilities.hypersynthShapeCatalog=shape ? shape.enum.replace('::','_') : null;
  }
  schemaContexts[id]=info;
}
fs.writeFileSync(path.join(out,'schema-contexts.ts'), '// Generated from canonical schema relationships; do not edit.\nexport const schemaContexts = '+JSON.stringify(schemaContexts,null,2)+' as const;\n');

// Writer support is opt-in: a new layout needs reviewed semantics and a fixture default.
const scaleDefaults = {'4.0.1':'fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n'};
function encodingFields(context, definition, start=0, prefix=[]) {
  const fields=[]; let offset=start;
  for(const field of definition.seq) {
    assert.ok(!field.if && !field['size-eos'] && !field.pos, 'Conditional or dynamic writer field needs explicit support');
    const count=field.repeat ? field['repeat-expr'] : 1;
    assert.ok(!field.repeat || field.repeat==='expr' && Number.isInteger(count), 'Writer requires fixed repetition');
    const unit={...field};delete unit.repeat;delete unit['repeat-expr'];
    for(let i=0;i<count;i++) {
      const fieldPath=[...prefix,field.id,...(field.repeat?[i]:[])];
      const size=fixedSize(unit,context);
      if(Number.isInteger(field.size)||typeof field.contents==='string') {
        fields.push({path:fieldPath,offset,size,type:'bytes',littleEndian:true});
      } else if(['u1','u2','s2','f4'].includes(field.type)) {
        assert.ok(['le','be'].includes(context.data.meta.endian), 'Writer endian must be explicit');
        fields.push({path:fieldPath,offset,size,type:field.type,littleEndian:context.data.meta.endian==='le'});
      } else {
        const [owner,child]=resolve(context,field.type);
        fields.push(...encodingFields(owner,child,offset,fieldPath));
      }
      offset+=size;
    }
  }
  return fields;
}
const scaleLayouts={},scaleRecords={};
for(const row of rows.filter(r=>r.kind==='scale'||r.kind==='song')) {
  const entry=load(path.join(root,targets[row.firmware].entry));
  const body=load(path.join(root,row.layout));
  const headerSize=fixedSize(entry.data.seq[0],entry);
  if(row.kind==='song') {
    let offset=headerSize;
    for(const field of body.data.seq) {
      if(field.id==='scales') {
        const [owner]=resolve(body,field.type);
        const route=rows.find(r=>r.kind==='scale'&&load(path.join(root,r.layout)).data.meta.id===owner.data.meta.id);
        assert.ok(route,'Embedded Scale must have a registered standalone layout');
        scaleRecords[`song:${row.version}`]={version:route.version,offset,size:fixedSize({...field,repeat:undefined},body),count:field['repeat-expr']};
        break;
      }
      offset+=fixedSize(field,body);
    }
    continue;
  }
  const size=fixedSize({type:body.data.meta.id},body);
  scaleRecords[`scale:${row.version}`]={version:row.version,offset:headerSize,size,count:1};
  if(!scaleDefaults[row.version]||scaleLayouts[row.version])continue;
  const [header]=resolve(entry,entry.data.seq[0].type);
  const defaultBytes=[...fs.readFileSync(path.join(root,scaleDefaults[row.version]))];
  assert.equal(defaultBytes.length,headerSize+size,'Scale default must match the schema size');
  scaleLayouts[row.version]={headerSize,bodySize:size,fields:encodingFields(body,body.data),headerFields:encodingFields(header,header.data),defaultBytes};
}
fs.writeFileSync(path.join(out,'scale-encoding.ts'), '// Generated from canonical layouts and reviewed default fixture; do not edit.\nexport const scaleLayouts = '+JSON.stringify(scaleLayouts,null,2)+' as const;\nexport const scaleRecords = '+JSON.stringify(scaleRecords,null,2)+' as const;\n');

// Instrument writing is opt-in per type and schema. Unsupported switches fail generation.
function instrumentEncodingFields(context,definition,start=0,prefix=[]) {
  const fields=[];let offset=start;
  for(const field of definition.seq) {
    assert.ok(!field.if && !field['size-eos'] && !field.pos);
    const count=field.repeat?field['repeat-expr']:1;
    assert.ok(Number.isInteger(count));
    const unit={...field,repeat:undefined};const size=fixedSize(unit,context);
    for(let i=0;i<count;i++) {
      const p=[...prefix,field.id,...(field.repeat?[i]:[])];
      if(typeof field.type==='object') {
        const cases=Object.fromEntries(Object.entries(field.type.cases).map(([key,type])=>{
          const [owner,child]=resolve(context,type);return [key,instrumentEncodingFields(owner,child)];
        }));
        fields.push({path:p,offset,size,type:'switch',cases});
      } else if(Number.isInteger(field.size)||typeof field.contents==='string'||field.type==='u1') {
        fields.push(...encodingFields(context,{seq:[unit]},offset,prefix).map(f=>({...f,path:p})));
      } else {
        const [owner,child]=resolve(context,field.type);fields.push(...instrumentEncodingFields(owner,child,offset,p));
      }
      offset+=size;
    }
  }
  return fields;
}
const instrumentLayouts={},instrumentPreservation={};
for(const row of rows.filter(r=>r.kind==='instrument')) {
  if(instrumentLayouts[row.version])continue;
  assert.ok(['6.0.1','6.0.2'].includes(row.version),'Review new Instrument writer layout');
  const body=load(path.join(root,row.layout)),record=instrumentRecords[`instrument:${row.version}`];
  const prefixSize=fixedSize(body.data.types.data.seq[0],body);
  instrumentPreservation[row.version]={};
  for(const [typeKey,type]of Object.entries(body.data.types.data.seq[1].type.cases)) {
    const [owner,definition]=resolve(body,type);let offset=prefixSize;
    for(const field of definition.seq) {
      if(field.id==='modulators') {
        const [modOwner,slot]=resolve(owner,field.type);
        const packed=slot.instances.modulation_type.value;
        assert.equal(packed,'type_and_destination >> 4','Review modulator packing');
        let payloadOffset=0;
        for(const sf of slot.seq) {if(sf.id==='params')break;payloadOffset+=fixedSize(sf,modOwner);}
        instrumentPreservation[row.version][typeKey.split('::')[1]]={offset,size:fixedSize({...field,repeat:undefined},owner),count:field['repeat-expr'],payloadOffset,payloadSize:fixedSize(slot.seq.find(f=>f.id==='params'),modOwner)};
      }
      offset+=fixedSize(field,owner);
    }
  }
  const table=body.data.seq.find(f=>f.id==='table');const [tableOwner,tableType]=resolve(body,table.type);
  instrumentLayouts[row.version]={};
  for(const [kind,prefix]of Object.entries({none:'NONE',sampler:'SAM',wavsynth:'WAV',macrosynth:'MAC',fm_synth:'FM',hypersynth:'HYP',external:'EXT',midi_out:'MID'})) {
    const selected=body.data.types.data.seq[1].type.cases[`type::${kind}`];
    assert.ok(selected,'Writer type must exist in canonical schema');
    const data={seq:body.data.types.data.seq.map(f=>f.id==='body'?{...f,type:selected}:f)};
    const defaults=[...fs.readFileSync(path.join(root,`fixtures/${row.firmware}/instruments/${prefix}_DEFAULT.m8i`))];
    assert.equal(defaults.length,record.offset+record.size+fixedSize(table,body));
    const fields=instrumentEncodingFields(body,data);
    const parameterFields=fields.filter(f=>f.path[0]==='body'&&f.path[1]==='params');
    const parameterOffset=parameterFields.length?Math.min(...parameterFields.map(f=>f.offset)):0;
    const parameterSize=parameterFields.length?Math.max(...parameterFields.map(f=>f.offset+f.size))-parameterOffset:0;
    instrumentLayouts[row.version][kind]={headerSize:record.offset,recordSize:record.size,
      tableSize:fixedSize(table,body),defaults,
      fields,parameterOffset,parameterSize,tableFields:instrumentEncodingFields(tableOwner,tableType),
      typeCode:Number(Object.entries(body.data.enums.type).find(([,v])=>v.id===kind)[0])};
  }
}
fs.writeFileSync(path.join(out,'instrument-encoding.ts'),'// Generated from reviewed Kaitai layouts and default fixtures; do not edit.\nexport const instrumentLayouts = '+JSON.stringify(instrumentLayouts,null,2)+' as const;\nexport const instrumentPreservation = '+JSON.stringify(instrumentPreservation,null,2)+' as const;\n');

// Compact Song writer tree. Unknown spans are explicit; opaque embedded records
// are handled by the existing component writers. Never expand bank repetitions.
function songEncodingFields(context,definition,rootLevel=false) {
  let offset=0;
  return definition.seq.map(field=>{
    assert.ok(!field.if && !field['size-eos'] && !field.pos,'Review dynamic Song layout');
    const count=field.repeat?field['repeat-expr']:1;
    assert.ok(Number.isInteger(count) && (!field.repeat || field.repeat==='expr'));
    const size=fixedSize({...field,repeat:undefined},context);
    const node={id:field.id,offset,size,count,repeated:!!field.repeat};offset+=size*count;
    if(field.id.startsWith('unknown'))return {...node,type:'preserve'};
    if(rootLevel && ['instruments','scales'].includes(field.id))return {...node,type:'bytes'};
    if(Number.isInteger(field.size))return {...node,type:'bytes'};
    if(['u1','u2','s2','f4'].includes(field.type)) {
      assert.equal(context.data.meta.endian,'le','Review Song endian');return {...node,type:field.type};
    }
    assert.equal(typeof field.type,'string','Review Song switch');
    const [owner,child]=resolve(context,field.type);
    return {...node,type:'record',fields:songEncodingFields(owner,child)};
  });
}
const songLayouts={};
for(const row of rows.filter(r=>r.kind==='song')) {
  assert.ok(['6.5.0','6.6.2'].includes(row.version),'Review new Song writer schema');
  const body=load(path.join(root,row.layout)),entry=load(path.join(root,targets[row.firmware].entry));
  songLayouts[row.version]={headerSize:fixedSize(entry.data.seq[0],entry),bodySize:fixedSize({type:body.data.meta.id},body),fields:songEncodingFields(body,body.data,true)};
}
// Reviewed opaque baselines, not inferred firmware defaults. Retain only header
// and schema-classified unknown spans; no fixture names, directories or banks.
const songBaselineFixtures={'6.5.0':'fixtures/6.5.x/songs/DEFAULT.m8s','6.6.2':'fixtures/6.6.x/songs/DEFAULT.m8s'};
const songBaselines={};
for(const [version,fixture]of Object.entries(songBaselineFixtures)) {
  const row=rows.find(r=>r.kind==='song'&&r.version===version),layout=songLayouts[version];
  assert.ok(row&&layout,'Baseline requires a registered Song layout');
  const bytes=fs.readFileSync(path.join(root,fixture));
  assert.equal(bytes.length,layout.headerSize+layout.bodySize);
  const Parser=require(path.join(out,row.parser+'.js'))[row.parser];
  const parsed=new Parser(new (require('kaitai-struct/KaitaiStream'))(bytes));
  assert.equal(parsed.header.fileKind,row.kindId);
  assert.equal([parsed.header.schemaVersionMajor,parsed.header.schemaVersionMinor,parsed.header.schemaVersionPatch].join('.'),version);
  assert.equal(parsed._io.pos,bytes.length);
  const preserved=[];
  function collect(fields,base,path=[]) {
    for(const f of fields)for(let i=0;i<f.count;i++) {
      const offset=base+f.offset+i*f.size,p=[...path,f.id,...(f.repeated?[i]:[])];
      if(f.type==='preserve')preserved.push({path:p,offset,bytes:[...bytes.subarray(offset,offset+f.size)]});
      else if(f.fields)collect(f.fields,offset,p);
    }
  }
  collect(layout.fields,layout.headerSize);
  songBaselines[version]={fixture,sha256:require('node:crypto').createHash('sha256').update(bytes).digest('hex'),header:[...bytes.subarray(0,layout.headerSize)],preserved};
}
assert.deepEqual(Object.keys(songBaselines).sort(),Object.keys(songLayouts).sort(),'Every writable Song schema needs an explicitly reviewed baseline');
// Fail generation if the packing assumptions used by the public projection change.
const eq=load(path.join(root,'schemas/file-versions/6.5.0/song/eq.ksy'));
assert.equal(eq.data.types.band.instances.filter_type.value,'type_and_mode & 0x1f');
assert.equal(eq.data.types.band.instances.filter_mode.value,'type_and_mode >> 5');
fs.writeFileSync(path.join(out,'song-encoding.ts'),'// Generated from canonical Song schemas; do not edit.\nexport const songLayouts = '+JSON.stringify(songLayouts,null,2)+' as const;\nexport const songBaselines = '+JSON.stringify(songBaselines,null,2)+' as const;\n');

// Theme output writes RGB directly; the fixture supplies only a validated header.
const themeHeaderFixtures = {'1.0.2':'fixtures/6.5.x/themes/DEFAULT.m8t'};
const themeLayouts = {};
for (const row of rows.filter(r=>r.kind==='theme')) {
  if (!themeHeaderFixtures[row.version] || themeLayouts[row.version]) continue;
  const entry=load(path.join(root,targets[row.firmware].entry));
  const body=load(path.join(root,row.layout));
  const headerSize=fixedSize(entry.data.seq[0],entry);
  const bodySize=fixedSize({type:body.data.meta.id},body);
  const fixture=fs.readFileSync(path.join(root,themeHeaderFixtures[row.version]));
  assert.equal(fixture.length,headerSize+bodySize,'Theme header fixture must match the schema size');
  const fields=encodingFields(body,body.data).map(field=>{
    assert.ok(field.type==='u1' && field.path.length===2, 'New Theme field requires reviewed writer support');
    return {...field,path:field.path.map(camel)};
  });
  themeLayouts[row.version]={headerSize,bodySize,fields,headerBytes:[...fixture.subarray(0,headerSize)]};
}
fs.writeFileSync(path.join(out,'theme-encoding.ts'), '// Generated from canonical layouts and reviewed header fixture; do not edit.\nexport const themeLayouts = '+JSON.stringify(themeLayouts,null,2)+' as const;\n');

const declarations = [`// Generated from m8-lib ${revision}. Do not edit.`];
function reference(ctx, name) {
  const [owner, definition] = resolve(ctx, name);
  const local = Object.entries(owner.data.types || {}).find(([, d]) => d === definition)?.[0];
  return pascal(owner.data.meta.id) + (local ? '_' + pascal(local) : '');
}
function fieldType(ctx, field) {
  let type;
  if (typeof field.type === 'object') {
    const types = Object.values(field.type.cases).map(t => reference(ctx, t));
    // An unvalidated switch can leave body undefined; keep that possibility explicit.
    type = [...new Set(types), 'undefined'].join(' | ');
  } else if (/^[us][1248]$|^f[48]$/.test(field.type)) type = 'number';
  else if (field.type === 'str' || field.type === 'strz') type = 'string';
  else if (field.type) type = reference(ctx, field.type);
  else type = 'Uint8Array';
  return field.repeat ? `ReadonlyArray<${type}>` : type;
}
for (const ctx of contexts.values()) {
  for (const [local, definition] of [['', ctx.data], ...Object.entries(ctx.data.types || {})]) {
    const name = pascal(ctx.data.meta.id) + (local ? '_' + pascal(local) : '');
    const fields = (definition.seq || []).map(f => `  readonly ${camel(f.id)}${f.if ? '?' : ''}: ${fieldType(ctx, f)};`);
    for (const [key, instance] of Object.entries(definition.instances || {})) {
      assert.match(String(instance.value), /^[a-z_0-9() &<>!=x]+$/);
      const valueType = String(instance.value).includes('!=') ? 'boolean' : 'number';
      fields.push(`  readonly ${camel(key)}: ${valueType};`);
    }
    declarations.push(`export interface ${name} {\n${fields.join('\n')}\n}`);
  }
}
const groups = new Map();
for (const r of rows) {
  const key = r.kind + ':' + r.version;
  const group = groups.get(key) || [];
  group.push(r); groups.set(key, group);
}
const variants = [];
for (const group of groups.values()) {
  const r = group[0];
  variants.push(`{ readonly kind: ${JSON.stringify(r.kind)}; readonly schemaVersion: ${JSON.stringify(r.version)}; readonly data: ${r.body}; readonly compatibleFirmware: readonly Firmware[]; readonly bytes: Uint8Array }`);
}
declarations.push(`/** Registered compatible firmware targets, not exact creator provenance. @category Values and Metadata */\nexport type Firmware = ${Object.keys(targets).map(JSON.stringify).join(' | ')};`);
declarations.push(`/** Low-level parsed records and original bytes. Prefer domain readers for application code. @category Utilities */\nexport type M8File =\n  ${variants.join(' |\n  ')};`);
fs.writeFileSync(path.join(out, 'model.d.ts'), declarations.join('\n\n') + '\n');
fs.writeFileSync(path.join(out, 'registry.json'), JSON.stringify(rows, null, 2) + '\n');
console.log(`Generated ${contexts.size} schema models and ${groups.size} file variants from ${revision}`);

const catalogs = {};
for (const ctx of contexts.values()) {
  for (const [name, values] of Object.entries(ctx.data.enums || {})) {
    catalogs[ctx.data.meta.id + '_' + name] = Object.fromEntries(
      Object.entries(values).map(([code, value]) => [code, { id: value.id, label: value['-label'] || value.id }]));
  }
}
fs.writeFileSync(path.join(out, 'catalogs.ts'), '// Generated from pinned schemas; do not edit.\nexport const catalogs = ' + JSON.stringify(catalogs, null, 2) + ' as const;\n');

// Contextual modulation FX labels come from schema metadata, not a second map.
const sequencing = [...contexts.values()].find(ctx => ctx.data.meta.id === 'sequencing_6_5_0');
const mods = sequencing.data.meta['-fx-instrument-mods'];
const modCommands = sequencing.data.enums.instrument_mod_fx_command;
const modFxCatalogs = {};
for (const [type, prefixes] of Object.entries(mods.prefixes)) {
  assert.equal(prefixes.length, mods['parameters-per-slot']);
  modFxCatalogs[type] = {};
  for (let slot=0; slot<mods.slots; slot++) {
    for (let parameter=0; parameter<mods['parameters-per-slot']; parameter++) {
      const code = mods.base + slot * mods['parameters-per-slot'] + parameter;
      assert.equal(modCommands[code].id, `mod_${slot+1}_parameter_${parameter+1}`);
      modFxCatalogs[type][code] = {id: modCommands[code].id, label: `${prefixes[parameter]}${slot+1}`};
    }
  }
}
fs.writeFileSync(path.join(out, 'fx-catalogs.ts'), '// Generated from pinned schema metadata; do not edit.\n'
  + 'export const modFxLayout = ' + JSON.stringify({base:mods.base,slots:mods.slots,parametersPerSlot:mods['parameters-per-slot']}) + ' as const;\n'
  + 'export const modFxCatalogs = ' + JSON.stringify(modFxCatalogs,null,2) + ' as const;\n');

// Expand evidenced MIDI templates using the canonical slot layout; retain provenance.
const midi = [...contexts.values()].find(ctx => ctx.data.meta.id === 'midi_mapping_6_5_0');
const midiLayout = midi.data.meta['-midi-modulation-layout'];
assert.ok(Number.isInteger(midiLayout.base) && midiLayout.slots === 4 && midiLayout['codes-per-slot'] === 6);
const midiModulationCatalogs = midi.data.meta['-midi-modulation-catalogs'].flatMap(route => {
  assert.ok(Number.isInteger(route.slot) && route.slot >= 0 && route.slot < 4);
  assert.ok(Object.values(catalogs.modulation_6_0_1_type).some(value => value.id === route['modulation-type']));
  assert.ok(Object.values(catalogs.instrument_6_0_2_type).some(value => value.id === route.instrument));
  const catalog = catalogs[midi.data.meta.id + '_' + route.enum];
  assert.ok(catalog, `Missing MIDI parameter enum ${route.enum}`);
  return Array.from({length: midiLayout.slots}, (_, slot) => {
    const shifted = Object.fromEntries(Object.entries(catalog).map(([code, entry]) => {
      const relative = Number(code) - midiLayout.base - route.slot * midiLayout['codes-per-slot'];
      assert.ok(relative >= 0 && relative < midiLayout['codes-per-slot']);
      assert.ok(entry.id.startsWith(`mod_${route.slot+1}_`) && entry.label.startsWith(`MOD${route.slot+1} `));
      return [midiLayout.base + slot * midiLayout['codes-per-slot'] + relative, {
        id: entry.id.replace(`mod_${route.slot+1}_`, `mod_${slot+1}_`),
        label: entry.label.replace(`MOD${route.slot+1} `, `MOD${slot+1} `)
      }];
    }));
    const verified = slot === route.slot || midiLayout['additional-verified-placements'].some(p =>
      p.instrument === route.instrument && p.slot === slot && p['modulation-type'] === route['modulation-type']);
    return {instrument: route.instrument, slot, modulationType: route['modulation-type'],
      evidence: verified ? 'verified' : 'inferred', catalog: shifted};
  });
});
assert.equal(new Set(midiModulationCatalogs.map(r => `${r.instrument}:${r.slot}:${r.modulationType}`)).size, midiModulationCatalogs.length);
fs.writeFileSync(path.join(out, 'midi-catalogs.ts'), '// Generated from pinned schema metadata; do not edit.\n'
  + 'export const midiModulationCatalogs = ' + JSON.stringify(midiModulationCatalogs, null, 2) + ' as const;\n');

const samplerMidiModeCatalogs = midi.data.meta['-sampler-mode-catalogs'].map(route => {
  assert.ok(Number.isInteger(route.minimum) && Number.isInteger(route.maximum) && route.minimum <= route.maximum);
  const catalog = catalogs[midi.data.meta.id + '_' + route.enum];
  assert.ok(catalog, `Missing Sampler MIDI mode enum ${route.enum}`);
  return {minimum: route.minimum, maximum: route.maximum, catalog};
});
for (const mode of Object.keys(catalogs.sampler_6_0_1_play_mode).map(Number)) {
  assert.equal(samplerMidiModeCatalogs.filter(route => mode >= route.minimum && mode <= route.maximum).length, 1);
}
fs.appendFileSync(path.join(out, 'midi-catalogs.ts'), 'export const samplerMidiModeCatalogs = '
  + JSON.stringify(samplerMidiModeCatalogs, null, 2) + ' as const;\n');

// Numbered EQ targets follow the bank range; global names remain explicit.
const eqLayout = midi.data.meta['-numbered-eq-targets'];
assert.equal(eqLayout.minimum, 0); assert.equal(eqLayout.maximum, 127);
assert.equal(eqLayout.radix, 16); assert.equal(eqLayout.width, 2); assert.equal(eqLayout.uppercase, true);
const eqTargetCatalog = {...catalogs.midi_mapping_6_5_0_eq_target};
for (let value = eqLayout.minimum; value <= eqLayout.maximum; value++) {
  const digits = value.toString(eqLayout.radix).padStart(eqLayout.width, '0');
  const entry = {id: eqLayout['id-prefix'] + digits, label: digits.toUpperCase()};
  if (eqTargetCatalog[value]) assert.deepEqual(eqTargetCatalog[value], entry);
  eqTargetCatalog[value] = entry;
}
fs.appendFileSync(path.join(out, 'midi-catalogs.ts'), 'export const eqTargetCatalog = '
  + JSON.stringify(eqTargetCatalog, null, 2) + ' as const;\n');

// Runtime validation uses the same loaded schema graph as parser generation.
const constraints = {};
for (const ctx of contexts.values()) {
  for (const [local, definition] of [['',ctx.data],...Object.entries(ctx.data.types||{})]) {
    const prefix=ctx.data.meta.id+(local?'.'+local:'');
    constraints[prefix] = {fields:(definition.seq||[]).map(f=>f.id)};
    for(const f of definition.seq||[]) {
      const c={type:f.type, count:f['repeat-expr'], size:f.size, valid:f.valid};
      const m=typeof f.type==='string' && /^([us])([124])$/.exec(f.type);
      if(m){const bits=8*Number(m[2]);c.min=m[1]==='s'?-(2**(bits-1)):0;c.max=m[1]==='s'?2**(bits-1)-1:2**bits-1;c.integer=true;}
      if(f.type==='f4'){c.min=-3.4028234663852886e38;c.max=3.4028234663852886e38;c.integer=false;}
      constraints[prefix+'.'+f.id]=c;
    }
    for(const [name,instance] of Object.entries(definition.instances||{})) {
      // Supported public packed numeric fields: source & mask, source >> shift.
      const expression=String(instance.value), match=/^([a-z_0-9]+) (\&|>>) (0x[0-9a-f]+|[0-9]+)$/.exec(expression);
      if(match){const source=constraints[prefix+'.'+match[1]],n=Number(match[3]);
        if(source?.max!==undefined)constraints[prefix+'.'+name]={min:0,max:match[2]==='&'?n:source.max>>n,integer:true,expression};}
    }
  }
}
fs.writeFileSync(path.join(out,'schema-constraints.ts'),'// Generated from Kaitai fields; do not edit.\nexport const schemaConstraints: Record<string, any> = '+JSON.stringify(constraints)+';\n');
fs.writeFileSync(path.join(out,'validation-rules.ts'),'// Generated from schema field bindings; do not edit.\nexport const validationRules: Record<string, Record<string, any>> = '+JSON.stringify(require('./validation-bindings.cjs')(constraints))+';\n');
const collectionSizes = Object.fromEntries(Object.entries(require('./validation-bindings.cjs')(constraints)).map(([name,rules]) => [name,Object.fromEntries(Object.entries(rules).filter(([,r])=>r.length!==undefined).map(([path,r])=>[path,r.length]))]));
fs.writeFileSync(path.join(out,'collection-sizes.ts'),'// Generated from schema-backed collection bindings; do not edit.\nexport const collectionSizes = '+JSON.stringify(collectionSizes)+' as const;\n');
require('./generate-validation.cjs')(out);
