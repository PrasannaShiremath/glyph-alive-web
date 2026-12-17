import {cp,rm,mkdir,readdir,stat,access} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),src=resolve(root,'public'),dst=resolve(root,'dist');const demo=process.argv.includes('--demo-only');
if(!demo)for(const p of ['vendor/vision_bundle.mjs','vendor/wasm/vision_wasm_internal.js','vendor/wasm/vision_wasm_internal.wasm','vendor/wasm/vision_wasm_nosimd_internal.js','vendor/wasm/vision_wasm_nosimd_internal.wasm','models/face_landmarker.task','models/hand_landmarker.task','models/selfie_multiclass_256x256.tflite'])await access(join(src,p));
async function check(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())await check(p);else if((await stat(p)).size>25*1024*1024)throw Error('Cloudflare Pages asset exceeds 25 MiB: '+p);}}await check(src);await rm(dst,{recursive:true,force:true});await mkdir(dst,{recursive:true});await cp(src,dst,{recursive:true});console.log(`Built ${dst}${demo?' (demo-only: inference assets not required)':''}`);
