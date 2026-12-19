// Gol Informado — gerador de vídeo. Uso: node build.js <pasta-do-projeto> [saida.mp4]
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');const {spawn,execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'..');const proj=path.resolve(process.argv[2]);const out=process.argv[3]||path.join(proj,'video.mp4');
const spec=JSON.parse(fs.readFileSync(path.join(proj,'spec.json')));const fps=spec.fps||30;const W=1080,H=1920;
const cache=path.join(proj,'.cache');fs.mkdirSync(cache,{recursive:true});
const rel=p=>'/'+path.relative(ROOT,p).split(path.sep).join('/');
const ff=(args)=>execFileSync('ffmpeg',['-v','error','-y',...args]);
const COVER=`scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
// 0. escudo solto precisa ser PNG transparente: se o recorte for um quadrado opaco, para com erro
spec.scenes.forEach(s=>(s.fx||[]).forEach(f=>{if(f.type!=='sticker'||!f.src||f.label||f.boxed)return;
  const m=parseFloat(execFileSync('convert',[path.join(proj,f.src),'-trim','+repage','-alpha','extract','-format','%[fx:mean]','info:']).toString());
  if(m>0.95)throw new Error(`escudo com fundo quadrado (não é PNG transparente): ${f.src}`);}));
// 1. pré-processa os clipes (início, velocidade, recorte vertical)
spec.scenes.forEach((s,i)=>{
  if(s.bg.type!=='clip')return;
  const d=path.join(cache,'scene'+i);fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d);
  // "end": o clipe termina nesse ponto do vídeo original (ex.: logo depois da bola na rede);
  // se também houver "start" e o trecho não couber, acelera (até 1.6x) em vez de cortar o gol
  if(s.bg.end!=null){const sp0=s.bg.speed||1;
    if(s.bg.start!=null&&(s.bg.end-s.bg.start)>s.dur*sp0)s.bg.speed=Math.min(1.6,(s.bg.end-s.bg.start)/s.dur);
    s.bg.start=Math.max(0,s.bg.end-s.dur*(s.bg.speed||1));}
  const sp=s.bg.speed||1;
  // borda preta (vídeo com faixa em cima/embaixo ou nos lados): detecta e recorta, o COVER dá o zoom pra preencher
  if(s.bg.type==='clip'&&!s.bg.crop&&!s.bg.noAutoCrop){try{
    const lg=require('child_process').spawnSync('ffmpeg',['-hide_banner','-ss',String(s.bg.start||0),'-t',String(Math.max(1,s.dur*sp)),'-i',path.join(proj,s.bg.src),'-an','-vf','cropdetect=limit=24:round=2:reset=0','-f','null','-'],{encoding:'utf8'}).stderr;
    const m=[...lg.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)].pop();
    const dim=require('child_process').spawnSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',path.join(proj,s.bg.src)],{encoding:'utf8'}).stdout.trim().split(',').map(Number);
    if(m){const [cw,ch,cx,cy]=m.slice(1).map(Number);
      if(cw>dim[0]*0.3&&ch>dim[1]*0.3&&(cw<dim[0]*0.96||ch<dim[1]*0.96)){s.bg.crop=[cw,ch,cx,cy];console.log(`cena ${i}: borda preta recortada (${dim.join('x')} -> ${cw}x${ch})`);}}
  }catch(e){}}
  const cxe=Array.isArray(s.bg.cropX)?`(${s.bg.cropX[0]}+(${s.bg.cropX[1]}-${s.bg.cropX[0]})*min(1\\,t/${(s.dur*sp).toFixed(3)}))`:s.bg.cropX;   // [início, fim]: câmera acompanha a jogada (vídeo horizontal)
  // fit: mostra o vídeo inteiro (menos zoom, mais qualidade) sobre um fundo desfocado do próprio vídeo; número = zoom do vídeo da frente
  const fitv=s.bg.fit===true?1:s.bg.fit;
  const FIT=fitv?`split[fa][fb];[fa]${COVER},boxblur=28:2,eq=brightness=-0.12[fbg];[fb]scale=${Math.round(W*fitv/2)*2}:-2[ffg];[fbg][ffg]overlay=(W-w)/2:(H-h)/2`:null;
  const cvr=s.bg.cropX!=null?`scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}:(iw-${W})*${cxe}:(ih-${H})/2`:COVER;
  const cr=s.bg.crop?`crop=${s.bg.crop.join(':')},`:'';const dl=(s.bg.crop?cr:'')+(s.bg.delogo?`delogo=x=${s.bg.delogo[0]}:y=${s.bg.delogo[1]}:w=${s.bg.delogo[2]}:h=${s.bg.delogo[3]},`:'');
  if(s.bg.hd){  // vídeo de baixa resolução: recorta o 9:16 na resolução original e passa Real-ESRGAN 4x quadro a quadro (com cache)
    const X=s.bg.cropX??0.5,key=require('crypto').createHash('md5').update(JSON.stringify([s.bg.src,s.bg.start,sp,s.dur,s.bg.crop,s.bg.delogo,X,fps])).digest('hex').slice(0,12);
    const hd=path.join(cache,'hd',key),raw=path.join(hd,'raw'),up=path.join(hd,'up');
    if(!fs.existsSync(path.join(hd,'ok'))){fs.mkdirSync(raw,{recursive:true});
      ff(['-ss',String(s.bg.start||0),'-t',String(s.dur*sp+0.2),'-i',path.join(proj,s.bg.src),'-an','-vf',`${dl}setpts=PTS/${sp},fps=${fps},crop='min(iw,ih*9/16)':'min(ih,iw*16/9)':'(iw-ow)*${X}':'(ih-oh)/2'`,path.join(raw,'%04d.png')]);
      execFileSync('python3',[path.join(__dirname,'upscale_dir.py'),raw,up],{stdio:'inherit'});fs.writeFileSync(path.join(hd,'ok'),'');}
    for(const f of fs.readdirSync(up))fs.copyFileSync(path.join(up,f),path.join(d,f));
  } else
  ff(['-ss',String(s.bg.start||0),'-t',String(s.dur*sp+0.2),'-i',path.join(proj,s.bg.src),'-an','-vf',`${dl}setpts=PTS/${sp},fps=${fps},${FIT||cvr}`,'-q:v','3',path.join(d,'%04d.jpg')]);
  s._n=fs.readdirSync(d).length;
});
// imagens usadas (para detecção de rosto)
const images=new Set();
for(const s of spec.scenes){const b=s.bg;
  if(['photo','card'].includes(b.type))images.add(b.src);
  if(b.type==='split')for(const k of ['left','right'])if(b[k]&&b[k].src)images.add(b[k].src);}
// servidor estático
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.bin':'application/octet-stream'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':MIME[path.extname(f).toLowerCase()]||'application/octet-stream'});r.end(b);});}).listen(0);
const port=srv.address().port,U=p=>`http://127.0.0.1:${port}${p}`;
(async()=>{
  const br=await chromium.launch();
  // 2. detecção de rostos (coordenadas da imagem original)
  const fp=await br.newPage();await fp.goto(U(rel(path.join(__dirname,'faces.html'))));await fp.evaluate(()=>window.ready);
  const faces={},STEP=3;
  // cache: se os fundos (src/start/dur/crop) não mudaram desde o último render, reaproveita os rostos
  const fkey=require('crypto').createHash('md5').update(JSON.stringify([...images,spec.scenes.map(s=>[s.bg.src,s.bg.start,s.bg.speed,s.bg.crop,s.bg.cropX,s._n])])).digest('hex');
  const fcache=path.join(cache,'faces.json');let cached=null;
  try{const c=JSON.parse(fs.readFileSync(fcache));if(c._key===fkey||process.env.FACES_CACHE)cached=c;}catch(e){}
  if(process.env.NO_FACES)cached={};  // pula a detecção (render rápido; círculo usa box manual)
  if(cached){Object.assign(faces,cached);delete faces._key;console.log('rostos: cache reaproveitado');}
  else{
  for(const im of images)faces[im]=await fp.evaluate(u=>detect(u),U(rel(path.join(proj,im))));
  for(const [i,s] of spec.scenes.entries()){
    if(s.bg.type!=='clip')continue;const fr=[];
    for(let k=0;k<s._n;k+=STEP)fr.push(await fp.evaluate(u=>detect(u),U(rel(path.join(cache,'scene'+i,String(k+1).padStart(4,'0')+'.jpg')))));
    faces['scene'+i]={step:STEP,frames:fr};
  }
  }
  // rostos marcados à mão no spec têm prioridade
  for(const [k,v] of Object.entries(spec.faces||{}))faces[k]=v.map(([x,y,w,h])=>({x,y,w,h}));
  fs.writeFileSync(fcache,JSON.stringify({...faces,_key:fkey}));
  console.log('rostos:',Object.entries(faces).map(([k,v])=>path.basename(k)+':'+(Array.isArray(v)?v.length:v.frames.filter(f=>f.length).length+'/'+v.frames.length)).join('  '));
  await fp.close();
  // 3. render quadro a quadro
  const pg=await br.newPage({viewport:{width:W,height:H}});
  pg.on('pageerror',e=>console.error('erro na página:',e.message));
  await pg.goto(U(rel(path.join(__dirname,'render.html'))));
  const TD=path.join(__dirname,'transicoes'),trans={};if(fs.existsSync(TD))for(const d of fs.readdirSync(TD))trans[d]=fs.readdirSync(path.join(TD,d)).length;
  const total=await pg.evaluate(([b,s,f,t])=>init(b,s,f,t),[rel(proj),spec,faces,trans]);
  const N=Math.round(total*fps);const vtmp=path.join(cache,'video_noaudio.mp4');
  const enc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p',vtmp]);
  const only=process.env.FRAMES?process.env.FRAMES.split(',').map(Number):null;
  const t0=Date.now();
  for(let n=0;n<N;n++){
    if(only&&!only.includes(n))continue;
    await pg.evaluate(t=>render(t),n/fps);const buf=await pg.screenshot({type:'jpeg',quality:93});
    if(only){fs.writeFileSync(path.join(cache,`frame_${n}.jpg`),buf);continue;}
    if(!enc.stdin.write(buf))await new Promise(r=>enc.stdin.once('drain',r));
    if(n%90===0)process.stdout.write(`\rquadro ${n}/${N}`);}
  enc.stdin.end();await new Promise(r=>enc.on('close',r));
  if(only){console.log('quadros salvos em .cache');await br.close();srv.close();return;}
  console.log(`\rrender ok: ${N} quadros em ${((Date.now()-t0)/1000).toFixed(0)}s`);
  const ev=await pg.evaluate(()=>events());await br.close();srv.close();
  // 4. áudio: narração + efeitos sonoros sintetizados
  const sfx={pop:'sine=f=700:d=0.09,volume=0.5,afade=t=out:st=0.02:d=0.07',
    hit:'sine=f=70:d=0.35,volume=1.6,afade=t=out:st=0.03:d=0.32',
    whoosh:'anoisesrc=d=0.35:c=pink:a=0.5,highpass=f=500,lowpass=f=4000,afade=t=in:d=0.2,afade=t=out:st=0.2:d=0.15',
    swish:'anoisesrc=d=0.4:c=white:a=0.15,bandpass=f=2500:w=1800,afade=t=in:d=0.15,afade=t=out:st=0.15:d=0.25',
    reveal:'sine=f=1200:d=0.12,volume=0.35,afade=t=out:st=0.02:d=0.1'};
  const sv=spec.sfxVolume??(spec.audio?0.35:1);
  const args=['-f','lavfi','-t',String(total),'-i','anullsrc=r=48000:cl=stereo'];let fc='',n0=2,mixIn='[1]';
  if(spec.audio){args.push('-i',path.join(proj,spec.audio));fc+=`[2]aformat=sample_rates=48000:channel_layouts=stereo[nar];`;mixIn+='[nar]';n0=3;}
  const LIB=path.join(__dirname,'sfx'),VOL={click:0.7,idea:0.55,awkward:0.6,vineboom:0.22,cash:0.6,cash2:0.6,marker:0.45,riser_metallic:0.32,pop1:0.4,pop3:0.3,pop4:0.3,pop5:0.3,hit:0.4,burn_laranja:1.5,burn_azul:1.5,burn_vermelho:1.5,burn_amarelo:1.5};for(let i=1;i<=20;i++)VOL['whoosh'+i]=0.18;
  ev.forEach((e,k)=>{const lf=path.join(LIB,e.k+'.wav');if(fs.existsSync(lf))args.push('-i',lf);else args.push('-f','lavfi','-i',sfx[e.k]);const ms=Math.max(0,Math.round(e.t*1000));fc+=`[${k+n0}]aformat=sample_rates=48000:channel_layouts=stereo,volume=${sv},adelay=${ms}|${ms},volume=${e.vol??VOL[e.k]??1}[a${k}];`;mixIn+=`[a${k}]`;});
  let nin=1+(spec.audio?1:0)+ev.length;
  if(spec.music){  // trilha de fundo baixa, com ducking automático sob a narração
    const mi=args.filter(a=>a==='-i').length+1;args.push('-stream_loop','-1','-i',path.join(__dirname,'musica',spec.music+'.mp3'));
    const mv=spec.musicVolume??0.10;
    fc+=`[${mi}]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${total},volume=${mv},afade=t=in:d=0.6,afade=t=out:st=${Math.max(0,total-1.2)}:d=1.2[mus0];`;
    if(spec.audio){fc=fc.replace('[nar];','[nar0];[nar0]asplit=2[nar][narsc];');fc+=`[mus0][narsc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=350[mus];`;}
    else fc+='[mus0]anull[mus];';
    mixIn+='[mus]';nin++;
  }
  fc+=`${mixIn}amix=inputs=${nin}:normalize=0,atrim=0:${total},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[mix]`;
  ff(['-i',vtmp,...args,'-filter_complex',fc,'-map','0:v','-map','[mix]','-c:v','copy','-c:a','aac','-b:a','192k','-shortest',out]);
  console.log('pronto:',out);
})().catch(e=>{console.error(e);process.exit(1);});
