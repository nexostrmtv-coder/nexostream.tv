#!/usr/bin/env node
/**
 * Exporta el catálogo y las conexiones declaradas desde index.html a data/catalog.json.
 * Uso: node scripts/extract-catalog.mjs [index.html] [data/catalog.json]
 * No requiere dependencias externas.
 */
import fs from 'node:fs';
import path from 'node:path';

const input = path.resolve(process.argv[2] || 'index.html');
const output = path.resolve(process.argv[3] || 'data/catalog.json');
const html = fs.readFileSync(input, 'utf8');

function extractArray(name) {
  const marker = `const ${name}=`;
  const start = html.indexOf(marker);
  if (start < 0) throw new Error(`No se encontró ${marker}`);
  const open = html.indexOf('[', start);
  if (open < 0) throw new Error(`No se encontró array para ${name}`);
  let depth = 0, quote = null, escaped = false;
  for (let i = open; i < html.length; i++) {
    const ch = html[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '[') depth++;
    if (ch === ']') {
      depth--;
      if (depth === 0) return html.slice(open, i + 1);
    }
  }
  throw new Error(`Array ${name} sin cierre`);
}

// Los arrays fuente son literales JavaScript controlados dentro del propio repositorio.
const films = Function(`"use strict"; return (${extractArray('FILMS')});`)();
const connections = Function(`"use strict"; return (${extractArray('FF_EDGES')});`)();
if (!Array.isArray(films) || !Array.isArray(connections)) throw new Error('Exportación inválida');
const ids = new Set();
for (const film of films) {
  if (!film.id || !film.t) throw new Error('Registro sin id o título');
  if (ids.has(film.id)) throw new Error(`ID duplicado: ${film.id}`);
  ids.add(film.id);
}
for (const edge of connections) {
  if (!ids.has(edge.a) || !ids.has(edge.b)) throw new Error(`Conexión con ID inexistente: ${edge.a} — ${edge.b}`);
}
const result = { schemaVersion: 1, source: path.relative(process.cwd(), input), films, connections };
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\\n', 'utf8');
console.log(`Exportados ${films.length} registros y ${connections.length} conexiones declaradas a ${output}`);
