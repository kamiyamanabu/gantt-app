import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yamljs';

const root = process.cwd();
const specPath = path.join(root, 'openapi', 'openapi.yaml');
const outPath = path.join(root, 'src', 'generated', 'openapi-routes.ts');

const spec = YAML.load(specPath);
const routes = [];

for (const [rawPath, methods] of Object.entries(spec.paths ?? {})) {
  for (const [method, op] of Object.entries(methods)) {
    const operationId = op.operationId || `${method}_${rawPath.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const expressPath = rawPath.replace(/\{([^}]+)\}/g, ':$1');
    routes.push({
      method: method.toLowerCase(),
      openApiPath: rawPath,
      expressPath,
      operationId,
      summary: op.summary || ''
    });
  }
}

const content = `/* AUTO-GENERATED FILE. DO NOT EDIT. */
export type HttpMethod = 'get' | 'post' | 'put' | 'delete' | 'patch';

export interface GeneratedRoute {
  method: HttpMethod;
  openApiPath: string;
  expressPath: string;
  operationId: string;
  summary: string;
}

export const generatedRoutes: GeneratedRoute[] = ${JSON.stringify(routes, null, 2)};
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, content, 'utf8');
console.log(`Generated ${routes.length} routes into ${outPath}`);
