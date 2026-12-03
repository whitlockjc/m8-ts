import type {Rule} from './object-data';

type SchemaNode = Record<string, any>;

/** @internal Diagnostic-only schema: select recognized constant-discriminator
 * branches without changing the canonical validator used for acceptance.
 * Unknown/missing discriminators retain the original union diagnostics.
 */
export function diagnosticSchema(schema: Rule & {$defs: Record<string, Rule>}): SchemaNode {
  const deref=(rule: SchemaNode): SchemaNode => rule.$ref
    ? deref(schema.$defs[rule.$ref.split('/').at(-1)!]!) : rule;
  function visit(value: any): any {
    if(Array.isArray(value))return value.map(visit);
    if(value===null || typeof value!=='object')return value;
    const result: SchemaNode=Object.fromEntries(Object.entries(value).map(([key,child])=>[key,visit(child)]));
    if(!Array.isArray(value.oneOf))return result;
    const branches=value.oneOf.map((r: SchemaNode)=>deref(r));
    if(!branches.length || branches.some((r: SchemaNode)=>r.type!=='object'))return result;
    // Find a shared, unique constant field (including normalized enum types).
    const key=Object.keys(branches[0].properties??{}).find(key=>{
      const constants=branches.map((r: SchemaNode)=>{
        const field=r.properties?.[key];
        if(!field || !r.required?.includes(key))return undefined;
        const resolved=deref(field);
        return resolved['x-m8-enum']?.numeric.const ?? resolved.const;
      });
      return constants.every((v: unknown)=>v!==undefined) && new Set(constants).size===branches.length;
    });
    if(key===undefined)return result;
    let choice: SchemaNode={oneOf:result.oneOf};
    for(let i=branches.length-1;i>=0;i--){
      const field=deref(branches[i].properties[key]);
      choice={if:{type:'object',required:[key],properties:{[key]:{const:field['x-m8-enum']?.numeric.const ?? field.const}}},
        then:result.oneOf[i],else:choice};
    }
    const {oneOf,...rest}=result;
    return {...rest,...choice};
  }
  return visit(schema);
}
