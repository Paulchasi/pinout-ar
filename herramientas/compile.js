// Compila el marcador PNG a .mind (MindAR) en Chromium sin interfaz.
// Uso: servir la carpeta web en http://localhost:8765 y ejecutar
//   node herramientas/compile.js pic18f46k80/marcador/marcador_pic18f46k80.png
const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{const img=process.argv[2]; const out=img.replace(/\.png$/,'.mind');
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();
p.on('pageerror',e=>console.log('err:',e.message));
await p.goto('http://localhost:8765/herramientas/compilar.html?img=../'+img); await p.waitForFunction(()=>document.title==='done',{timeout:300000,polling:2000});
fs.writeFileSync(out,Buffer.from(await p.evaluate(()=>window.__mind),'base64'));
console.log(out, JSON.stringify(await p.evaluate(()=>window.__info))); await b.close();})();
