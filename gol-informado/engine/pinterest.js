// Busca fotos no Pinterest e baixa em 736px: node pinterest.js "<busca>" <pasta_saida> [qtd]
const {chromium}=require('playwright');const fs=require('fs');const https=require('https');
const [,,q,out,n='12']=process.argv;fs.mkdirSync(out,{recursive:true});
const get=(u,f)=>new Promise(r=>{https.get(u,{headers:{'User-Agent':'Mozilla/5.0'}},res=>{if(res.statusCode!==200){res.resume();return r(false);}res.pipe(fs.createWriteStream(f)).on('finish',()=>r(true));}).on('error',()=>r(false));});
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:2200}});
await p.goto('https://www.pinterest.com/search/pins/?q='+encodeURIComponent(q),{waitUntil:'domcontentloaded',timeout:60000});
await p.waitForTimeout(5000);for(let i=0;i<4;i++){await p.mouse.wheel(0,2500);await p.waitForTimeout(1500);}
let s=await p.$$eval('img',im=>im.map(i=>i.src).filter(x=>/pinimg\.com\/236x\//.test(x)));await b.close();
s=[...new Set(s)].slice(0,+n);let k=0;
for(const u of s){k++;const f=`${out}/p${String(k).padStart(2,'0')}.jpg`;if(!await get(u.replace('/236x/','/originals/'),f))await get(u.replace('/236x/','/736x/'),f);}
console.log(k+' fotos em '+out);})();
