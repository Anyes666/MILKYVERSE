// A test-only entry point used by Playwright. No production files are written.
import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
const result=await build({write:false,entryPoints:['tests/vistas.ts'],bundle:true,minify:true,
  define:{__PARTY_ASSET_VERSIONS__:'{}',__VALLEY_KIT_URL__:JSON.stringify('assets/valley-kit.glb')},
  format:'esm',target:'es2020',legalComments:'none'});
await writeFile(process.argv[2],result.outputFiles[0].contents);
