// Presentation only: retain TypeDoc URLs, reflections, declarations and search entries.
import {hideInternalInheritance, simplifyInheritedPresentation} from './docs-inheritance.mjs';
import {compactTypes} from './docs-types.mjs';
import {Converter, DefaultTheme, ReflectionKind, UnionType} from 'typedoc';

class M8Theme extends DefaultTheme {
  getRenderContext(pageEvent) {
    const context=super.getRenderContext(pageEvent);
    simplifyInheritedPresentation(context);
    return context;
  }
  buildNavigation(project) {
    const categories = super.buildNavigation(project);
    const guides = categories.find(category => category.text === 'Guides');
    if (guides) guides.children = [...guides.children].sort((a, b) =>
      a.text.localeCompare(b.text, 'en', {sensitivity: 'base'}));
    const domains = categories.filter(category => category !== guides && category.text !== 'Enum Catalogs').map(category => {
      const primary = [];
      const supporting = [];
      for (const entry of category.children ?? []) {
        const isSupporting = entry.kind === ReflectionKind.Interface ||
          entry.kind === ReflectionKind.TypeAlias;
        (isSupporting ? supporting : primary).push(entry);
      }
      return {...category, children: [
        ...primary,
        ...(supporting.length ? [{text: 'Supporting Types', children: supporting}] : []),
      ]};
    });
    return [
      ...(guides ? [guides] : []),
      {text: 'API Reference', children: [...domains, {text:'Enum Catalogs', children:(project.documents ?? []).filter(doc => doc.frontmatter.schemaCatalogs).sort((a,b)=>a.name.localeCompare(b.name)).map(doc => ({text:doc.name,path:this.router.getFullUrl(doc),kind:doc.kind}))}]},
    ];
  }
}

export function load(app) {
  app.renderer.defineTheme('m8', M8Theme);
  // Compact only equivalent options/copy overloads in documentation. The real
  // declarations retain separate overloads and their excess-property checks.
  app.converter.on(Converter.EVENT_RESOLVE_END, context => {
    const project = context.project;
    for (const cls of project.getReflectionsByKind(ReflectionKind.Class)) {
      const ctor = cls.children?.find(member => member.kind === ReflectionKind.Constructor);
      if (ctor?.signatures?.length !== 2) continue;
      const [authoring, copy] = ctor.signatures;
      const a = authoring.parameters, b = copy.parameters;
      if (!a?.length || !b?.length || a.length !== b.length) continue;
      const authoringTypes = a[0].type?.type === 'union' ? a[0].type.types : [a[0].type];
      if (!authoringTypes.some(type => type?.type === 'reference' && type.name === cls.name + 'Options') ||
          authoringTypes.some(type => !(type?.type === 'reference' && type.name === cls.name + 'Options') &&
            !(type?.type === 'intrinsic' && type.name === 'undefined')) ||
          b[0].type?.type !== 'reference' || b[0].type.name !== cls.name) continue;
      // A differing context requirement is meaningful, even if optional.
      if (a.slice(1).some((param, i) => {
        const other = b[i + 1];
        return param.name !== other.name || param.flags.isOptional !== other.flags.isOptional ||
          param.flags.isRest !== other.flags.isRest || param.type?.toString() !== other.type?.toString();
      })) continue;
      authoring.parameters[0].type = new UnionType([...authoringTypes, b[0].type]);
      project.removeReflection(copy);
    }
    compactTypes(project);
    hideInternalInheritance(project);
  });
}
