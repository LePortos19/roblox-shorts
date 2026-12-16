// petit serveur statique pour la page de rendu
const http=require('http'),fs=require('fs'),path=require('path');
const root=__dirname; const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary'};
module.exports=function(port){return new Promise(r=>{const s=http.createServer((q,res)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));
 if(!p.startsWith(root)){res.writeHead(403);return res.end();}
 fs.readFile(p,(e,d)=>{if(e){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(d);});}).listen(port,()=>r(s));});};
