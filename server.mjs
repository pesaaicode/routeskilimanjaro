import http from 'node:http';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
const origin='https://routes-kilimanjaro-adventures-2026.p7td2n2kbb.chatgpt.site';
const files=JSON.parse(readFileSync(new URL('./pages.json',import.meta.url),'utf8'));
const media=new Set(['logo.png','MountKilimanjaro.jpg','MountMeru.jpg','NgorongoroCrater.jpg','TarangireNationalPark.jpg','ZanzibarIsland.jpg','serengetiNationalPark.jpg','tanzania-film.mp4','hero.mp4']);
const mime={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',xml:'application/xml',txt:'text/plain; charset=utf-8'};
const api=new Set(['/api/bookings','/api/booking-status']);
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body))}
const server=http.createServer(async(req,res)=>{try{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const base=process.env.RENDER_EXTERNAL_URL||'http://localhost:'+ (process.env.PORT||10000);
 if(pathname==='/healthz') return json(res,200,{ok:true});
 if(pathname==='/admin.html') {res.writeHead(302,{Location:origin+'/admin.html'});return res.end()}
 if(api.has(pathname)){
  if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
  if(req.headers.origin&&req.headers.origin!==base)return json(res,403,{error:'Invalid origin'});
  const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>32768)return json(res,413,{error:'Request too large'});chunks.push(c)}
  const raw=Buffer.concat(chunks);try{JSON.parse(raw)}catch{return json(res,400,{error:'Invalid JSON'})}
  const upstream=await fetch(origin+pathname,{method:'POST',headers:{'Content-Type':'application/json','Origin':origin,'Accept':'application/json'},body:raw,redirect:'manual',signal:AbortSignal.timeout(20000)});
  if(!upstream.headers.get('content-type')?.includes('json'))return json(res,502,{error:'Booking service temporarily unavailable'});
  res.writeHead(upstream.status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(await upstream.text());
 }
 if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
 const key=pathname==='/'?'index.html':pathname.slice(1);
 if(Object.hasOwn(files,key)){res.writeHead(200,{'Content-Type':mime[key.split('.').pop()]||'text/plain','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'});return res.end(req.method==='HEAD'?undefined:files[key].replaceAll('https://demo.invalid',base));}
 if(pathname.startsWith('/assets/')&&media.has(pathname.slice(8))){const headers={};if(req.headers.range&&/^bytes=\d*-\d*$/.test(req.headers.range))headers.Range=req.headers.range;const u=await fetch(origin+pathname,{method:req.method,headers,redirect:'manual',signal:AbortSignal.timeout(30000)});if(![200,206,416].includes(u.status))return json(res,502,{error:'Media unavailable'});const out={};for(const h of ['content-type','content-range','accept-ranges','cache-control','etag','last-modified'])if(u.headers.has(h))out[h]=u.headers.get(h);res.writeHead(u.status,out);if(req.method==='HEAD'||!u.body)return res.end();return Readable.fromWeb(u.body).pipe(res);}
 json(res,404,{error:'Not found'});
}catch(e){if(!res.headersSent)json(res,502,{error:'Service temporarily unavailable'});else res.end()}});
server.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('Routes Kilimanjaro demo listening'));process.on('SIGTERM',()=>server.close());
