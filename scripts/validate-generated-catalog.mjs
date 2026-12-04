#!/usr/bin/env node
/**
 * Validación estructural de la preview generada; sin dependencias externas.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(process.argv[2]||'build/generated-catalog');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(root).filter(f=>f.endsWith('.html'));
assert(files.length>1,'No se han generado fichas HTML');
let errors=[];
for(const file of files){
 const html=fs.readFileSync(file,'utf8');
 const rel=path.relative(root,file);
 if(!/^<!doctype html>/i.test(html)) errors.push(rel+': falta doctype');
 if(!/<html lang="es">/i.test(html)) errors.push(rel+': lang es ausente');
 if(!/<title>[^<]{3,}<\/title>/i.test(html)) errors.push(rel+': title ausente/corto');
 if(!/<meta name="description" content="[^"]{20,}">/i.test(html)) errors.push(rel+': description ausente/corta');
 if(!/<meta name="robots" content="noindex,nofollow">/i.test(html)) errors.push(rel+': noindex de preview ausente');
 if(/<link rel="canonical"/i.test(html)) errors.push(rel+': canonical no esperado en preview aislada');
 const ld=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
 if(rel!=='index.html'&&!ld) errors.push(rel+': JSON-LD ausente');
 if(ld){try{JSON.parse(ld[1].replace(/\\u003c/g,'<'));}catch{errors.push(rel+': JSON-LD inválido');}}
 for(const m of html.matchAll(/href="([^"]+)"/g)){
  const href=m[1]; if(/^(https?:|mailto:|#)/i.test(href)) continue;
  const target=path.resolve(path.dirname(file),href);
  const candidates=[target,path.join(target,'index.html')];
  if(!candidates.some(p=>fs.existsSync(p))) errors.push(rel+': enlace local roto '+href);
 }
}
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log('OK: '+files.length+' HTML; title/description/lang/noindex/JSON-LD y enlaces locales validados.');
