// YumYum release verification bot. Runs on untouched index.html; all data is synthetic.
// Never connect to production, Gemini, or a recovery code. Browser scope is loopback only.
const { chromium } = require('playwright');
const fs = require('node:fs'), https = require('node:https'), path = require('node:path');
const crypto = require('node:crypto'), assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || 'candidate');
const out = path.resolve(process.argv[3] || 'qa-evidence');
fs.mkdirSync(out, {recursive:true});
const candidate = fs.readFileSync(path.join(root,'index.html'));
const sha = crypto.createHash('sha256').update(candidate).digest('hex');
if (process.env.EXPECTED_INDEX_SHA256) assert.equal(sha, process.env.EXPECTED_INDEX_SHA256, 'candidate hash');
const result={indexSha256:sha,commit:process.env.CANDIDATE_SHA||'local',tests:[],nativeAndroid:'NOT TESTED: desktop Chromium touch emulation, not Samsung OS'};
const recipe = {isRecipe:true,title:'QA synthetic screenshot recipe',ingredients:['1 cup rice'],steps:['Rinse the rice.','Cook the rice.'],time:20,servings:2,guesses:[]};
let gemCalls=0;
const certDir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'yumyum-qa-cert-'));
require('node:child_process').execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',path.join(certDir,'key.pem'),'-out',path.join(certDir,'cert.pem'),'-subj','/CN=127.0.0.1','-days','1'],{stdio:'ignore'});
const srv=https.createServer({key:fs.readFileSync(path.join(certDir,'key.pem')),cert:fs.readFileSync(path.join(certDir,'cert.pem'))},(req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1');
 if (u.pathname==='/api/video') {
   gemCalls++;
   req.resume(); res.writeHead(200,{'Content-Type':'application/json'});
   return res.end(JSON.stringify({ok:true,recipe}));
 }
 if (u.pathname.startsWith('/api/')) {
   req.resume();res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,items:[]}));
 }
 if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(candidate);}
 res.writeHead(404);res.end();
});
const cookies=`Test Spice Cookies
Ingredients
1/32 tsp cayenne
1/128 tsp saffron
1 cup flour (125 g)
½ cup sugar plus 2 tbsp cornstarch
1 tbsp butter
Directions
Melt 1 tbsp butter. Stir in 2 tbsp almond butter, then add 1 cup flour (125 g) and the cayenne.
Fold in 1 cup butter beans.
Bake at 350°F for 20 minutes.
Freeze at -18°C until firm, then refrigerate at 40°F.`;
const chili=`Test Slow Cooker Chili
Ingredients
1 lb ground turkey
1 onion
Directions
Thaw the ground turkey in the refrigerator.
Put everything in the slow cooker and cook on low for 8 hours.
Or cook it in the Instant Pot on high pressure for 15 minutes, then let the pressure release naturally.`;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==','base64');
const states=[['phone-light',390,844,'light'],['phone-dark',390,844,'dark'],['tablet',800,1280,'light']];
const check=(condition,label)=>assert.ok(condition,label);
const text=async(p,s)=>await p.locator(s).innerText();
const match=async(p,s,re)=>assert.match(await text(p,s),re);
async function paste(p,fixture,name){
 await p.locator('#tabs .addbtn').click();
 await p.locator('[data-act="f-pastetext"]').click();
 await p.locator('#f-paste').fill(fixture);
 await p.locator('[data-act="f-parsetext"]').click();
 assert.equal(await p.locator('#f-title').inputValue(),name,'pasted title');
 await p.locator('button[form="edform"]').click();
 await p.locator('#sec-ing').waitFor();
}
async function unit(p,u){await p.locator('[data-act="svunits"][data-units="'+u+'"]').click();}
async function scale(p,f){await p.locator('[data-act="svset"][data-sv="'+f+'"]').click();}
async function noOverflow(p){check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal page overflow');}
async function print(p,tag,layout){
 await p.locator('[data-act="print"]').click();
 await p.locator('[data-act="printsize"][data-k="'+layout+'"]').click();
 await p.locator('[data-act="printgo"]').click();
 await p.locator('#yprint').waitFor({state:'attached'});
 const t=await p.locator('#yprint').textContent();
 assert.match(t,/Test Spice Cookies/);assert.match(t,/2 cups flour \(250 g\)/);assert.match(t,/cornstarch \(as written\)/);
 await p.pdf({path:path.join(out,tag+'-'+layout+'.pdf'),preferCSSPageSize:true,printBackground:false});
}
async function suite(browser,url,[tag,w,h,scheme]){
 const c=await browser.newContext({viewport:{width:w,height:h},screen:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2,colorScheme:scheme,locale:'en-US',serviceWorkers:'block',ignoreHTTPSErrors:true,
   userAgent:'Mozilla/5.0 (Linux; Android 16; Samsung QA emulator) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'});
 // Any non-loopback request is aborted; no Vercel / Gemini connection even if preview isolation regresses.
 await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await c.addInitScript(()=>{window.print=()=>{};});
 const p=await c.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
 const run=async(name,fn)=>{try{await fn();result.tests.push({device:tag,name,status:'PASS'});console.log('PASS',tag,name);}catch(e){result.tests.push({device:tag,name,status:'FAIL',error:String(e)});console.error('FAIL',tag,name,String(e));await p.screenshot({path:path.join(out,tag+'-failure.png'),fullPage:true}).catch(()=>{});throw e;}};
 try{
 await run('isolated preview and version',async()=>{
  await p.goto(url);await p.locator('#tabs [data-tab="me"]').click();
  check(await p.locator('html[data-preview]').count()===1,'not preview');
  await match(p,'.ver',/2\.9\.3/);
  check(await p.locator('link[rel="manifest"]').count()===0,'manifest active in preview');
  await noOverflow(p);
 });
 await run('paste and save test recipe via UI',()=>paste(p,cookies,'Test Spice Cookies'));
 await run('2x and half scale; ambiguous lines retained',async()=>{
  await scale(p,2);await match(p,'#sec-ing',/1\/16 tsp cayenne/);await match(p,'#sec-ing',/1\/64 tsp saffron/);await match(p,'#sec-ing',/2 cups flour \(250 g\)/);await match(p,'#sec-ing',/Use 2× each/);
  await match(p,'body',/2 tbsp almond butter\s*as written/);await match(p,'body',/1 cup butter beans\s*as written/);
  await p.screenshot({path:path.join(out,tag+'-scaled.png'),fullPage:true});
  await scale(p,.5);await match(p,'#sec-ing',/1\/256 tsp saffron/);await match(p,'#sec-ing',/Use ½× each/);await noOverflow(p);
 });
 await run('signed/cold temperature and paired units',async()=>{
  await scale(p,1);await unit(p,'us');await match(p,'body',/-1°F \(-18°C\)/);await match(p,'#sec-ing',/1 cup flour/);await unit(p,'metric');
  await match(p,'#sec-ing',/125 g flour/);await match(p,'body',/175°C \(350°F\)/);await match(p,'body',/4°C \(40°F\)/);await unit(p,'asis');
 });
 await run('standard and large PDF output',async()=>{await scale(p,2);await print(p,tag,'standard');await print(p,tag,'large');await scale(p,1);});
 await run('three technique cards via recipe UI',async()=>{
  await paste(p,chili,'Test Slow Cooker Chili');
  const names=[['Thawing meat and poultry safely',/40°F[\s\S]*slow cooker/i],['Slow cooker food safety',/165°F[\s\S]*140°F/],['Instant Pot says',/fully depressurized/i]];
  for (const [name,re] of names){await p.locator('.tipchip').filter({hasText:name}).first().click();await match(p,'#sheet',re);await p.locator('#sheet [data-act="closesheet"]').last().click();}
 });
 await run('cooking mode and rotation',async()=>{
  await p.locator('[data-act="cookstart"]').click();await p.locator('.cm-body').waitFor();
  if(await p.locator('.cm-prepbody').count()) await p.locator('.cm-foot [data-act="cooknext"]').last().click();
  await p.locator('.cm-text').waitFor();await p.locator('.cm-more .tipchip').first().click();await match(p,'#sheet',/40°F/);await p.locator('#sheet [data-act="closesheet"]').last().click();
  await noOverflow(p);
  if(w>=768){await p.setViewportSize({width:h,height:w});await noOverflow(p);await p.screenshot({path:path.join(out,tag+'-landscape.png'),fullPage:true});}
  await p.locator('[data-act="cookleave"]').click();
 });
 // Privacy is tested at the app's real UI; server supplies a deterministic mock response.
 if(tag==='phone-light') await run('Gemini opt-in, one item only, auto on',async()=>{
   await p.locator('#tabs [data-tab="me"]').click();const sw=p.locator('[data-gemauto]');if(await sw.isChecked())await sw.uncheck();
   await p.locator('#tabs [data-tab="yums"]').click();const initial=gemCalls;
   const add=async()=>{await p.locator('#pvib-image').setInputFiles({name:'qa-recipe.png',mimeType:'image/png',buffer:png});};
   await add();await p.locator('.ibitem').first().waitFor();await add();
   await p.waitForFunction(()=>document.querySelectorAll('.ibitem').length>=2);
   await p.waitForFunction(()=>[...document.querySelectorAll('.ibitem')].every(a=>a.innerText.includes('Not read yet')));
   assert.equal(gemCalls,initial,'file sent without consent');
   await p.locator('.ibitem [data-act="ibgem"]').first().click();
   await p.waitForFunction(()=>[...document.querySelectorAll('.ibitem')].some(a=>a.innerText.includes('Ready')));
   assert.equal(gemCalls,initial+1);check(await p.locator('.ibitem').filter({hasText:'Not read yet'}).count()===1,'other item did not wait');
   await p.locator('#tabs [data-tab="me"]').click();check(!(await p.locator('[data-gemauto]').isChecked()),'one-off changed consent');
   await p.locator('[data-gemauto]').check();await p.locator('#tabs [data-tab="yums"]').click();await add();
   await p.waitForFunction(()=>[...document.querySelectorAll('.ibitem')].length>=3 && [...document.querySelectorAll('.ibitem')].every(a=>/Ready|Looks like one you have/.test(a.innerText)),null,{timeout:20000});
   assert.equal(gemCalls,initial+3);
 });
 await run('no uncaught app errors',async()=>assert.deepEqual(errors,[]));
 }finally{await c.close();}
}
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const url='https://127.0.0.1:'+srv.address().port+'/';
 let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const state of states){try{await suite(browser,url,state);}catch(e){console.error('Suite ended:',state[0],String(e));}}
 }catch(e){result.tests.push({device:'runner',name:'launch',status:'FAIL',error:String(e)});}
 finally{
  if(browser)await browser.close();
  srv.close();fs.rmSync(certDir,{recursive:true,force:true});
  result.summary={passed:result.tests.filter(t=>t.status==='PASS').length,failed:result.tests.filter(t=>t.status==='FAIL').length};
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result.summary));process.exitCode=result.summary.failed?1:0;
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
