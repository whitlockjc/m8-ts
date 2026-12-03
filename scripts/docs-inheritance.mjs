// Presentation only: retain signatures and source comments in the documentation
// model, but render shared inherited contracts once on their defining class.
import {JSX, ReflectionKind} from 'typedoc';

const internalBase = reference => reference?.name === 'DomainObject' || reference?.name?.startsWith('DomainObject.');
export function hideInternalInheritance(project) {
  for (const reflection of Object.values(project.reflections)) {
    if (reflection.extendedTypes) {
      reflection.extendedTypes = reflection.extendedTypes.filter(type => !internalBase(type));
      if (!reflection.extendedTypes.length) delete reflection.extendedTypes;
    }
    for (const key of ['inheritedFrom','overwrites','implementationOf'])
      if (internalBase(reflection[key])) delete reflection[key];
  }
}
function publicHierarchy(level) {
  if (!level) return;
  const next=publicHierarchy(level.next), types=level.types.filter(type=>!internalBase(type));
  if (!types.length) return next;
  return {...level,types,next};
}
const commentKey = comment => comment ? JSON.stringify({
  summary:comment.summary.map(part=>[part.kind,part.tag,part.text,part.target?.id ?? part.target?.toString()]),
  tags:comment.blockTags.map(tag=>[tag.tag,tag.content.map(part=>[part.kind,part.tag,part.text,part.target?.id ?? part.target?.toString()])]),
}) : '';
function descriptionKey(signature) {
  return JSON.stringify([commentKey(signature.comment),signature.parameters?.map(param=>[param.name,commentKey(param.comment),param.defaultValue])]);
}
export function simplifyInheritedPresentation(context) {
  const hierarchy=context.hierarchy;
  context.hierarchy = tree => {
    const visible=publicHierarchy(tree);
    return visible?.isTarget && !visible.next ? undefined : hierarchy(visible);
  };
  const body=context.memberSignatureBody;
  context.memberSignatureBody=(signature,options) => {
    const member=signature.parent;
    const owner=member?.parent;
    const shared=member?.inheritedFrom?.reflection;
    // Native Error members and overrides keep their own descriptions. Only
    // genuine inherited members with a public defining class use this layout.
    if (!shared || !shared.parent?.kindOf(ReflectionKind.Class) ||
        !context.page.project.children?.includes(shared.parent)) {
      // Show repeated overload prose once without merging distinct signatures.
      const signatures=member?.signatures ?? [];
      if (signatures.length > 1 && signatures[0].comment &&
          signatures.every(item=>descriptionKey(item)===descriptionKey(signatures[0]))) {
        if (signature !== signatures[0]) return undefined;
        return JSX.createElement(JSX.Fragment,null,
          JSX.createElement('p',{class:'m8-overload-contract'},'Descriptions apply to all overloads; each signature specifies its parameter and return types.'),
          body(signature,options));
      }
      return body(signature,options);
    }
    const first=member.signatures?.[0] ?? member.getSignature ?? member.setSignature;
    if (signature !== first) return undefined;
    const unsupported=owner.name === 'None' && ['getModulator','setModulator','enableTranspose','disableTranspose'].includes(member.name);
    return JSX.createElement(JSX.Fragment,null,
      unsupported
        ? JSX.createElement('p',{class:'m8-concrete-restriction'},'Unsupported on None. Calling this method throws M8ValidationError; None has no editable modulators or transpose setting.')
        : context.commentSummary(signature),
      JSX.createElement('p',{class:'m8-shared-contract'},'See ',
        JSX.createElement('a',{href:context.urlTo(shared)},`${shared.parent.name}.${shared.name}`),
        ' for the shared contract.'),
    );
  };
}
