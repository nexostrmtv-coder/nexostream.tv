#!/usr/bin/env node
/**
 * Genera fichas HTML estáticas de catálogo en una carpeta aislada de preview.
 * Uso: node scripts/generate-catalog-pages.mjs [data/catalog.json] [build/generated-catalog]
 * No modifica fichas editoriales existentes ni archivos del sitio.
 */
import fs from 'node:fs';
import path from 'node:path';

const dataPath = path.resolve(process.argv[2] || 'data/catalog.json');
const outRoot = path.resolve(process.argv[3] || 'build/generated-catalog');
const catalog = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
if (!Array.isArray(catalog.films) || !Array.isArray(catalog.connections)) throw new Error('Catálogo no válido');

const slugify = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const items = catalog.films;
const ids = new Set(items.map(x => x.id));
const slugById = new Map();
const used = new Set();
for (const item of items) {
  let slug = slugify(item.t), candidate = slug, n = 2;
  while (used.has(candidate)) candidate = slug + '-' + n++;
  used.add(candidate); slugById.set(item.id, candidate);
}
const byId = new Map(items.map(x => [x.id,x]));
const related = new Map(items.map(x => [x.id,[]]));
for (const edge of catalog.connections) {
  if (!ids.has(edge.a) || !ids.has(edge.b)) throw new Error('Edge apunta a id inexistente');
  related.get(edge.a).push({id:edge.b,score:edge.s});
  related.get(edge.b).push({id:edge.a,score:edge.s});
}
fs.rmSync(outRoot,{recursive:true,force:true});
let count=0;
for (const item of items) {
  const category = item.tipo === 'series' || item.tipo === 'serie' ? 'series' : 'films';
  const slug = slugById.get(item.id);
  const dir = path.join(outRoot,category,slug);
  fs.mkdirSync(dir,{recursive:true});
  const peers = related.get(item.id).sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,12);
  const tags = [...(item.temas||[]),...(item.mitos||[]),...(item.clusters||[])];
  const poster = item.poster || '';
  const description = item.sinopsis || 'Explora sus temas, arquetipos y conexiones dentro del catálogo NexoStream.';
  const schemaType = category === 'series' ? 'TVSeries' : 'Movie';
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(item.t)} (${esc(item.y||'')}) · Conexiones | NexoStream</title>
<meta name="description" content="${esc(description.slice(0,155))}">
<meta name="robots" content="noindex,nofollow">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(item.t)} | NexoStream">
<meta property="og:description" content="${esc(description.slice(0,200))}">${poster?`<meta property="og:image" content="${esc(poster)}">`:''}
<script type="application/ld+json">${JSON.stringify({"@context":"https://schema.org","@type":schemaType,name:item.t,datePublished:item.y||undefined,image:poster||undefined,description}).replace(/</g,'\\u003c')}</script>
<style>
:root{color-scheme:dark;--bg:#060914;--panel:#101729;--ink:#eef2ff;--muted:#aab6d0;--accent:#e8c84a;--line:#283653}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 system-ui,Arial}header,main,footer{max-width:980px;margin:auto;padding:22px}header,footer{border-bottom:1px solid var(--line);color:var(--muted)}a{color:#8edcff}.brand{color:var(--accent);font-weight:800;text-decoration:none;letter-spacing:.12em}.crumb{color:var(--muted)}.hero{display:grid;grid-template-columns:minmax(130px,230px) 1fr;gap:28px;align-items:start;margin:28px 0}.poster{width:100%;border-radius:12px;aspect-ratio:2/3;object-fit:cover}.eyebrow{color:var(--accent);letter-spacing:.15em;text-transform:uppercase;font-size:.8rem}h1{font-size:clamp(2rem,6vw,4rem);line-height:1.1;margin:.15em 0}.muted{color:var(--muted)}section{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:22px;margin:22px 0}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.card{padding:16px;border:1px solid var(--line);border-radius:10px}.card h3{margin:0}.chips{display:flex;flex-wrap:wrap;gap:8px;padding:0;list-style:none}.chips li{border:1px solid var(--line);border-radius:99px;padding:4px 11px;color:var(--muted)}@media(max-width:600px){header,main,footer{padding:16px}.hero{grid-template-columns:110px 1fr;gap:16px}section{padding:16px}}
</style></head><body><header><a class="brand" href="../../../">NEXOSTREAM</a> · Catálogo exploratorio</header><main>
<p class="crumb">Preview aislada · ${category==='films'?'Películas':'Series'} · ${esc(item.id)}</p><p class="eyebrow">${category==='films'?'Película':'Serie'}</p>
<div class="hero">${poster?`<img class="poster" src="${esc(poster)}" alt="Póster de ${esc(item.t)}" loading="eager">`:''}<div><h1>${esc(item.t)}</h1><p class="muted">${esc(item.y||'')} · ${esc(item.dir||'Dirección no disponible')}</p><p>${esc(description)}</p><p class="muted">Ficha de prueba generada automáticamente a partir del catálogo estructurado. No es contenido editorial definitivo.</p></div></div>
<section><h2>Temas, mitos y arquetipos</h2><ul class="chips">${tags.map(t=>'<li>'+esc(t)+'</li>').join('')}</ul></section>
<section><h2>Conexiones declaradas</h2><p class="muted">Relaciones presentes explícitamente en FF_EDGES. No incluye vínculos calculados dinámicamente por el motor del catálogo.</p><div class="cards">${peers.map(p=>{const target=byId.get(p.id);const cat=target.tipo==='series'||target.tipo==='serie'?'series':'films';return `<article class="card"><h3><a href="../../${cat}/${slugById.get(p.id)}/">${esc(target.t)}</a></h3><p class="muted">${esc(target.y||'')} · Afinidad declarada: ${esc(p.score??'—')}</p></article>`;}).join('')||'<p>No hay conexiones declaradas disponibles para esta ficha.</p>'}</div></section>
</main><footer>Preview generada por NexoStream · No publicada · <a href="../../../">Volver al índice de preview</a></footer></body></html>`;
  fs.writeFileSync(path.join(dir,'index.html'),html,'utf8'); count++;
}
console.log(`Generadas ${count} fichas HTML en ${outRoot}`);


const landing = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Preview de fichas de catálogo | NexoStream</title><meta name="robots" content="noindex,nofollow"><meta name="description" content="Vista previa aislada de fichas generadas desde catalog.json."><style>body{font:17px/1.6 system-ui;max-width:980px;margin:40px auto;padding:20px;background:#060914;color:#eef2ff}a{color:#8edcff}li{margin:.5em 0}</style></head><body><h1>NexoStream · Preview de catálogo</h1><p>Área de revisión aislada. No publicada ni indexable.</p><h2>Fichas generadas</h2><ul>${items.map(item=>{const category=item.tipo==='series'||item.tipo==='serie'?'series':'films';return `<li><a href="./${category}/${slugById.get(item.id)}/">${esc(item.t)} (${esc(item.y||'')})</a></li>`;}).join('')}</ul></body></html>`;
fs.writeFileSync(path.join(outRoot,'index.html'),landing,'utf8');
console.log(`Índice de preview generado; total HTML: ${count+1}`);
