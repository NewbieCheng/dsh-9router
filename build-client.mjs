import { build } from 'esbuild';
await build({entryPoints:['src/client.js'],bundle:true,format:'cjs',platform:'browser',target:'es2022',outfile:'dist/client.js',external:['react'],banner:{js:'window.__ModuleLoader__.load({id:"dsh-9router",factory:(require)=>{var module={exports:{}};var exports=module.exports;'},footer:{js:'return module.exports;}});'}});
