// usage: node capture.js page.html data.json outdir [from] [to]
const puppeteer=require('puppeteer-core'),fs=require('fs'),serve=require('./server.js');
(async()=>{
 const [page_, data, out, from_, to_]=process.argv.slice(2);
 fs.mkdirSync(out,{recursive:true});
 const PORT=+(process.env.PORT||8765); const srv=await serve(PORT);
 const br=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,
   args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const pg=await br.newPage(); await pg.setViewport({width:1080,height:1920,deviceScaleFactor:1});
 pg.on('console',m=>console.log('PAGE',m.text())); pg.on('pageerror',e=>console.log('ERR',e.message));
 await pg.goto(`http://localhost:${PORT}/${page_}?data=${data}${process.env.XQ||''}`,{waitUntil:'domcontentloaded',timeout:0}); await pg.waitForFunction('window.READY===true',{timeout:0});
 const nf=await pg.evaluate('window.NF');
 const meta=await pg.evaluate('JSON.stringify(window.META||{})'); fs.writeFileSync(`${out}/meta.json`,meta); const a=+(from_||0), b=Math.min(+(to_||nf),nf);
 const t0=Date.now();
 for(let i=a;i<b;i++){
   const f=`${out}/${String(i).padStart(5,'0')}.jpg`; if(fs.existsSync(f)) continue;
   const url=await pg.evaluate(i=>window.renderFrame(i),i);
   fs.writeFileSync(f+'.tmp',Buffer.from(url.split(',')[1],'base64')); fs.renameSync(f+'.tmp',f);
   if(i%60==0) console.log('frame',i,'/',nf,((Date.now()-t0)/1000).toFixed(0)+'s');
 }
 await br.close(); srv.close();
})();
