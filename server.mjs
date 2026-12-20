import http from 'node:http';
import { readFileSync } from 'node:fs';
const origin='https://routes-kilimanjaro-adventures-2026.p7td2n2kbb.chatgpt.site';
const files=JSON.parse(readFileSync(new URL('./pages.json',import.meta.url),'utf8'));
const media=new Set(['logo.png','MountKilimanjaro.jpg','MountMeru.jpg','NgorongoroCrater.jpg','TarangireNationalPark.jpg','ZanzibarIsland.jpg','serengetiNationalPark.jpg','tanzania-film.mp4','hero.mp4']);
const mime={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',xml:'application/xml',txt:'text/plain; charset=utf-8'};
const mediaCache=new Map();
const mediaLoads=new Map();
async function loadMedia(pathname){
 if(mediaCache.has(pathname))return mediaCache.get(pathname);
 if(mediaLoads.has(pathname))return mediaLoads.get(pathname);
 const promise=(async()=>{const r=await fetch(origin+pathname,{redirect:'error',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Media source unavailable');const bytes=Buffer.from(await r.arrayBuffer());if(!bytes.length||bytes.length>20*1024*1024)throw Error('Invalid media size');const item={bytes,type:pathname.endsWith('.mp4')?'video/mp4':pathname.endsWith('.png')?'image/png':'image/jpeg',etag:r.headers.get('etag')};mediaCache.set(pathname,item);return item;})().finally(()=>mediaLoads.delete(pathname));mediaLoads.set(pathname,promise);return promise;
}
function sendMedia(req,res,item){
 const size=item.bytes.length;let start=0,end=size-1,status=200;
 const headers={'Content-Type':item.type,'Accept-Ranges':'bytes','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'};
 if(item.etag)headers.ETag=item.etag;
 const range=req.headers.range;
 if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2])){res.writeHead(416,{...headers,'Content-Range':`bytes */${size}`,'Content-Length':0});return res.end()}
 if(m[1]){start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1;}else{const suffix=Number(m[2]);start=Math.max(0,size-suffix);}
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end){res.writeHead(416,{...headers,'Content-Range':`bytes */${size}`,'Content-Length':0});return res.end()}
 status=206;headers['Content-Range']=`bytes ${start}-${end}/${size}`;}
 headers['Content-Length']=end-start+1;res.writeHead(status,headers);res.end(req.method==='HEAD'?undefined:item.bytes.subarray(start,end+1));
}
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
 if(pathname.startsWith('/assets/')&&media.has(pathname.slice(8)))return sendMedia(req,res,await loadMedia(pathname));
 json(res,404,{error:'Not found'});
}catch(e){if(!res.headersSent)json(res,502,{error:'Service temporarily unavailable'});else res.end()}});
server.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>{console.log('Routes Kilimanjaro demo listening');loadMedia('/assets/tanzania-film.mp4').catch(()=>{});});process.on('SIGTERM',()=>server.close());
