// usage: node still.js page.html data.json outdir f1 f2 ...
const puppeteer=require('puppeteer-core'),fs=require('fs'),serve=require('./server.js');
(async()=>{const [p,d,o,...fr]=process.argv.slice(2); fs.mkdirSync(o,{recursive:true}); const srv=await serve(8766);
 const br=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const pg=await br.newPage(); await pg.setViewport({width:1080,height:1920}); pg.on('pageerror',e=>console.log('ERR',e.message));
 pg.on('console',m=>{if(!m.text().includes('GL Driver'))console.log('PAGE',m.text())});
 await pg.goto(`http://localhost:8766/${p}?data=${d}${process.env.XQ||""}`,{waitUntil:'domcontentloaded',timeout:0}); await pg.waitForFunction('window.READY===true',{timeout:0});
 if(process.env.SECS){fr.splice(0,fr.length,...process.env.SECS.split(',').map(x=>Math.round(+x*30)));} if(process.env.SHOTS)console.log(JSON.stringify((await pg.evaluate('window.META.shots')).map(s=>[+s.t0.toFixed(1),+s.t1.toFixed(1),s.cam])));
 for(const f of fr){const u=await pg.evaluate(i=>window.renderFrame(i),+f); fs.writeFileSync(`${o}/${f}.jpg`,Buffer.from(u.split(',')[1],'base64')); console.log(f, JSON.stringify(await pg.evaluate('window.CAMPOS')));}
 await br.close(); srv.close();})();
