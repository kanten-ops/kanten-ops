// Uso: node make_pdf.js <entrada.html> <salida.pdf>
const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});
await p.goto('file://'+path.resolve(process.argv[2]));await p.waitForTimeout(500);
await p.emulateMedia({media:'print'});
await p.pdf({path:process.argv[3],width:'1280px',height:'720px',printBackground:true,margin:{top:'0',right:'0',bottom:'0',left:'0'}});
await b.close();})();
