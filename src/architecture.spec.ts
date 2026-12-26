import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
type Layer = 'domain' | 'application' | 'infrastructure';
type InnerLayer = Exclude<Layer, 'infrastructure'>;

const SOURCE_ROOT = import.meta.dirname;
const IMPORT_PATTERN =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;
const ALLOWED_PACKAGES: Record<InnerLayer, RegExp> = {
  domain: /^node:/,
  application: /^(node:|@nestjs\/common$)/,
};
const ALLOWED_LAYERS: Record<InnerLayer, Layer[]> = {
  domain: ['domain'],
  application: ['domain', 'application'],
};


function layerOf(path: string): Layer {
  const folders = relative(SOURCE_ROOT, path).split(/[\\/]/);
  if (folders.includes('domain')) return 'domain';
  if (folders.includes('application')) return 'application';
  return 'infrastructure';
}

function violations(file: string, code: string): string[] {
  const layer = layerOf(file);
  if (layer === 'infrastructure') return [];

  return [...code.matchAll(IMPORT_PATTERN)]
    .map(([, specifier]) => specifier)
    .filter((specifier) =>
      specifier.startsWith('.')
        ? !ALLOWED_LAYERS[layer].includes(
            layerOf(resolve(dirname(file), specifier)),
          )
        : !ALLOWED_PACKAGES[layer].test(specifier),
    )
    .map((specifier) => `${relative(SOURCE_ROOT, file)} -> ${specifier}`);
}

const sourceFiles = readdirSync(SOURCE_ROOT, {
  recursive: true,
  encoding: 'utf8',
})
  .filter((path) => path.endsWith('.ts'))
  .map((path) => join(SOURCE_ROOT, path));

describe('architecture', () => {
  it('keeps domain and application independent from outer layers', () => {
    const inner = sourceFiles.filter(
      (file) => layerOf(file) !== 'infrastructure',
    );
    expect(inner.length).toBeGreaterThan(0);
    expect(
      inner.flatMap((file) => violations(file, readFileSync(file, 'utf8'))),
    ).toEqual([]);
  });

  it('detects forbidden imports', () => {
    const domainFile = join(SOURCE_ROOT, 'modules/x/domain/a.ts');
    const applicationFile = join(SOURCE_ROOT, 'modules/x/application/a.ts');

    expect(
      violations(
        domainFile,
        `import { a } from '../application/b.js';
         import { c } from '../infrastructure/c.js';
         import 'ioredis';`,
      ),
    ).toHaveLength(3);
    expect(
      violations(
        applicationFile,
        `import type { Server } from 'socket.io';
         export { d } from '../infrastructure/d.js';
         await import('../../../shared/redis/redis-keys.js');`,
      ),
    ).toHaveLength(3);
  });
});
