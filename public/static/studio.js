import {profiles,chooseProfile} from "../engine/device.js";
'use strict';
const $=id=>document.getElementById(id), canvas=$('canvas'), ctx=canvas.getContext('2d',{alpha:false});
const colors={bone:[255,255,255],green:[208,255,106],blue:[135,218,255],pink:[250,166,209]};
let data=null, selected=null, inputMode='file', palette='bone', hovering=false, recording=false, busy=false, last=0, pointer=0, pointerY=0, smoothX=0, smoothY=0, hoverMix=0, touchUntil=0, manualBlink=-Infinity, loadedAt=performance.now(), renderFailed=false;
let autoProfile=chooseProfile(), profile=profiles[autoProfile], slowFrames=0, lastAdapt=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduced)$('motion').checked=false;
function status(s,error=false){$('status').textContent=s;$('status').classList.toggle('error',error);}
// GLYPH_UI_PATCH_5_0_1
let privacyToastTimer;
function showPrivacyToast(){
  const toast=$('privacyToast');
  clearTimeout(privacyToastTimer);
  toast.hidden=false;
  privacyToastTimer=setTimeout(()=>{toast.hidden=true;},3000);
}
function paintSelection(){
  const active=inputMode==='file'&&Boolean(selected);
  const drop=$('drop'),name=$('fileName');
  drop.classList.toggle('has-selection',active);
  $('dropIcon').textContent=active?'✓':'+';
  $('dropTitle').textContent=active?'Image selected':'Drop a portrait here';
  $('dropAction').innerHTML=active?'Choose a <u>different photo</u>':'or <u>browse your files</u>';
  $('dropHint').textContent=active?'Ready to generate · stored only on this device':'8 MB / 16 MP max · single face';
  name.classList.toggle('has-selection',active);
  name.textContent=inputMode==='file'?(active?selected.name:'No image selected'):'Direct image URL mode';
  name.title=active?selected.name:'';
}
function mode(m){inputMode=m;for(const k of ['file','url']){const on=k===m;$(k+'Tab').classList.toggle('selected',on);$(k+'Tab').setAttribute('aria-pressed',String(on));$(k+'Panel').hidden=!on;} paintSelection();}
$('fileTab').onclick=()=>mode('file');$('urlTab').onclick=()=>mode('url');
function choose(f){
  if(!f||busy||recording)return;
  if(f.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type)){
    selected=null;$('file').value='';mode('file');
    status(f.size>8*1024*1024?'Maximum file size is 8 MB.':'Choose a JPG, PNG or WebP photo.',true);
    return;
  }
  selected=f;mode('file');status('Image selected successfully. Ready to generate.');
}
$('file').onchange=e=>choose(e.target.files[0]);$('drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click();}};
for(const ev of ['dragenter','dragover'])$('drop').addEventListener(ev,e=>{e.preventDefault();$('drop').classList.add('drag');});for(const ev of ['dragleave','drop'])$('drop').addEventListener(ev,e=>{e.preventDefault();$('drop').classList.remove('drag');});$('drop').addEventListener('drop',e=>choose(e.dataTransfer.files[0]));
// V3.4: direct integration of the original Living ASCII motion engine.
const frame=$('frame'),W=1024,H=576;let engine=null,elapsed=0,lastDraw=0,focus=false,view='auto',dirty=true;
function syncMotion(){const on=$('motion').checked;$('playMotion').textContent=on?'Ⅱ PAUSE':'▶ PLAY';$('playMotion').setAttribute('aria-pressed',String(on));$('mode').textContent=on?'MOTION':'STILL';}
function syncFocus(){$('focusView').textContent=view==='fit'?'↗ FOCUS':'↙ FIT';$('focusView').setAttribute('aria-pressed',String(view!=='fit'));}
function restartReveal(){elapsed=0;lastDraw=0;view='auto';focus=false;engine?.reset();syncFocus();dirty=true;}
function replay(){if(!engine||recording)return;$('motion').checked=true;syncMotion();restartReveal();}
function toggleFocus(){if(!engine)return;view=view==='fit'?'focus':'fit';engine.setView(view);syncFocus();dirty=true;}
function applyProfile(){const key=$('quality').value==='auto'?autoProfile:$('quality').value;profile=profiles[key];$('profileHint').textContent=`${key.toUpperCase()} · ${profile.fps} FPS target`;if(!recording){engine?.setResolution(profile.dpr);engine?.setParticles(profile.particles);dirty=true;} $('resolution').value=key==='eco'?'0.75':'1';}
$('quality').onchange=()=>{slowFrames=0;applyProfile();};applyProfile();
function draw(now){if(!engine)return;const animate=recording||$('motion').checked;const rawDt=lastDraw?Math.max(0,(now-lastDraw)/1000):0,dt=Math.min(.05,rawDt);lastDraw=now;if(animate)elapsed+=rawDt;engine.setIntensity(Number($('strength').value)/100);engine.render(elapsed,dt,animate);$('mode').textContent=!animate?'STILL':elapsed<5?'ASSEMBLING':elapsed<7?'REVEAL':elapsed<10.4?'FOCUSING':'MOTION';dirty=false;}
function tick(now){requestAnimationFrame(tick);if(!engine||renderFailed||document.hidden&&!recording||now-last<1000/(recording?30:profile.fps)-1)return;last=now;if(!$('motion').checked&&!recording&&!dirty){lastDraw=now;return;}try{const before=performance.now();draw(now);const cost=performance.now()-before;if(!recording&&$('quality').value==='auto'&&elapsed>1){slowFrames=cost>1000/profile.fps*.85?slowFrames+1:Math.max(0,slowFrames-1);if(slowFrames>25&&now-lastAdapt>4000&&autoProfile!=='eco'){autoProfile=autoProfile==='ultra'?'balanced':'eco';lastAdapt=now;slowFrames=0;applyProfile();}}}catch(e){renderFailed=true;console.error(e);status('Animation failed: '+e.message,true);}}requestAnimationFrame(tick);
document.addEventListener('visibilitychange',()=>{lastDraw=0;last=0;});
function pointerPosition(e){const r=canvas.getBoundingClientRect(),s=Math.min(r.width/W,r.height/H);return [(e.clientX-r.left-(r.width-W*s)/2)/s,(e.clientY-r.top-(r.height-H*s)/2)/s];}
window.addEventListener('pointermove',e=>{if(engine&&(e.pointerType==='mouse'||e.target===canvas||canvas.hasPointerCapture?.(e.pointerId)))engine.move(...pointerPosition(e));},{passive:true});
canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'){try{canvas.setPointerCapture(e.pointerId);}catch{}}});canvas.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')engine?.leave();});
canvas.addEventListener('pointerdown',e=>engine?.tap(...pointerPosition(e)),{passive:true});document.documentElement.addEventListener('pointerleave',()=>engine?.leave());window.addEventListener('blur',()=>engine?.leave());canvas.addEventListener('pointercancel',()=>engine?.leave());
$('motion').onchange=()=>{if(!$('motion').checked&&elapsed<10.4)elapsed=10.4;syncMotion();dirty=true;};$('playMotion').onclick=()=>{$('motion').checked=!$('motion').checked;$('motion').onchange();};
$('blinkNow').onclick=()=>{if(!engine)return;if(!$('motion').checked){$('motion').checked=true;syncMotion();}engine.blink();};$('replayIntro').onclick=replay;$('focusView').onclick=toggleFocus;
$('strength').oninput=()=>{$('strengthValue').textContent=$('strength').value+'%';dirty=true;};canvas.addEventListener('dblclick',toggleFocus);syncMotion();syncFocus();
function isExpanded(){return document.fullscreenElement===frame||frame.classList.contains('fullscreen-fallback');}
function syncFullscreen(){const on=isExpanded();$('fullscreen').textContent=on?'⛶ EXIT FULLSCREEN':'⛶ FULLSCREEN';$('fullscreen').setAttribute('aria-pressed',String(on));document.body.classList.toggle('canvas-expanded',on);}
async function exitExpanded(){if(document.fullscreenElement===frame){await document.exitFullscreen();}frame.classList.remove('fullscreen-fallback');syncFullscreen();}
$('fullscreen').onclick=async()=>{
  if(isExpanded()){await exitExpanded();return;}
  try{if(!frame.requestFullscreen)throw Error('Fullscreen unavailable');await frame.requestFullscreen();}
  catch(e){frame.classList.add('fullscreen-fallback');}syncFullscreen();
};
document.addEventListener('fullscreenchange',syncFullscreen);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&frame.classList.contains('fullscreen-fallback'))exitExpanded();});
for(const el of document.querySelectorAll('.swatch'))el.onclick=()=>{palette=el.dataset.palette;for(const b of document.querySelectorAll('.swatch')){b.classList.toggle('chosen',b===el);b.setAttribute('aria-pressed',String(b===el));}engine?.setPalette(colors[palette]);dirty=true;};
function load(d,label){if(!d||!Array.isArray(d.cells)||!d.eyes)throw Error('Invalid portrait data.');data=d;engine=window.createLivingMotion(canvas,d);engine.setPalette(colors[palette]);engine.setResolution(profile.dpr);engine.setParticles(profile.particles);$('saveStill').disabled=false;renderFailed=false;restartReveal();if(!$('motion').checked)elapsed=10.4;for(const id of ['playMotion','blinkNow','fullscreen','replayIntro','focusView'])$(id).disabled=false;syncMotion();$('count').textContent=d.cells.length.toLocaleString();$('grid').textContent=`${d.cols} × ${d.rows}`;$('modeLabel').textContent=label;$('download').disabled=busy||recording;draw(performance.now());}
window.__GLYPH_MOTION__={getStats:()=>engine?{elapsed,...engine.getStats()}:null};
// Developer utility: Export new demo portrait data
window.saveDemo = function () {
    if (!data || $('modeLabel').textContent !== 'CUSTOM / LIVE') {
        alert("Generate your new portrait first.");
        return;
    }

    const blob = new Blob(
        [JSON.stringify(data)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "demo.json";
    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
async function demo(){if(busy||recording)return;const token=session;try{const r=await fetch('/static/demo.json', {
    cache: 'no-cache'
});if(!r.ok)throw Error('Example unavailable.');const d=await r.json();if(busy||recording||token!==session)return;load(d,'DEMO / LIVE');status('Example loaded · Living ASCII portrait.');}catch(e){status(e.message,true);}}
$('demo').onclick=()=>{clearSession();demo();};
async function remoteImage(signal){const u=new URL($('url').value);if(u.protocol!=='https:'||u.username||u.password)throw Error('Enter a direct HTTPS image URL.');let r;try{r=await fetch(u,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal});}catch{throw Error('Image host blocks browser access or redirects. Download the image and use file upload.');}if(!r.ok)throw Error('Could not read that image.');const type=(r.headers.get('content-type')||'').split(';')[0];if(!['image/jpeg','image/png','image/webp'].includes(type))throw Error('Link must point directly to a JPG, PNG or WebP image.');const reader=r.body.getReader(),chunks=[];let total=0;for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>8*1024*1024){await reader.cancel();throw Error('Image exceeds 8 MB.');}chunks.push(value);}return new Blob(chunks,{type});}
// V5.0 local generation. A classic Worker is used to support the WASM loader.
let worker=null,controller=null,session=0,lastActivity=Date.now(),videoURL=null,videoFile=null;
demo();
showPrivacyToast();
function dropVideo(){if(videoURL)URL.revokeObjectURL(videoURL);videoURL=null;videoFile=null;$('shareVideo').hidden=true;}
function clearSession(){if(busy||recording)return;session++;dropVideo();selected=null;$('file').value='';$('url').value='';mode('file');engine=null;data=null;ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);for(const id of ['playMotion','blinkNow','fullscreen','replayIntro','focusView','download','saveStill'])$(id).disabled=true;$('count').textContent='—';$('modeLabel').textContent='EMPTY';status('Session cleared. Select a new photograph.');lastActivity=Date.now();}
$('clearSession').onclick=()=>clearSession();for(const ev of ['pointerdown','pointermove','keydown','touchstart'])window.addEventListener(ev,()=>lastActivity=Date.now(),{passive:true});setInterval(()=>{if(!busy&&!recording&&(data||selected)&&Date.now()-lastActivity>=600000)clearSession();},15000);
function showProgress(stage,message){$('jobPanel').hidden=false;$('jobStage').textContent='ON-DEVICE AI';$('jobCapacity').textContent=`STAGE ${stage}/7`;$('jobDetail').textContent=message;$('jobProgress').max=7;$('jobProgress').value=stage-1;status(message+'…');}
function runWorker(blob,options,signal){return new Promise((resolve,reject)=>{let finished=false,timer;const finish=(err,value)=>{if(finished)return;finished=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker?.terminate();worker=null;err?reject(err):resolve(value);};const abort=()=>finish(new DOMException('Cancelled','AbortError'));if(signal.aborted){abort();return;}try{worker=new Worker(new URL('../engine/portrait.worker.js',import.meta.url));}catch(e){finish(e);return;}signal.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>finish(Error('Local AI worker timed out. Try Eco mode or a smaller image.')),180000);worker.onerror=e=>{e.preventDefault();finish(Error(e.message||'Worker unavailable'));};worker.onmessage=({data:d})=>{if(d.type==='progress')showProgress(d.stage,d.message);else if(d.type==='result')finish(null,d.portrait);else if(d.type==='error')finish(Error(d.message));};worker.postMessage({type:'generate',blob,options});});}
function compatibilityError(e){return !/timed out/i.test(e.message||'')&&/worker|offscreen|webgl|importscripts|wasm|document is not|module|canvas|fetch|network|failed to load|not supported/i.test(e.message||'');}
$('cancelJob').onclick=()=>{controller?.abort();$('cancelJob').disabled=true;status('Cancelling generation…');};
$('generate').onclick=async()=>{if(busy||recording)return;busy=true;const token=++session;controller=new AbortController();const signal=controller.signal;let timer=setTimeout(()=>controller?.abort(),240000);$('generate').disabled=true;$('download').disabled=true;$('saveStill').disabled=true;$('cancelJob').disabled=false;$('quality').disabled=true;$('clearSession').disabled=true;dropVideo();showProgress(1,'Reading photo locally');try{const blob=inputMode==='file'?selected:await remoteImage(signal);if(!blob)throw Error('Select a portrait first.');showPrivacyToast();const options={maxDimension:profile.maxDimension,bindi:$('bindi').checked,hands:$('hands').checked&&profile.hands};let result;try{if(typeof Worker!=='function'||typeof OffscreenCanvas!=='function')throw Error('Worker / OffscreenCanvas unavailable');result=await runWorker(blob,options,signal);}catch(e){if(signal.aborted||!compatibilityError(e))throw e;showProgress(1,'Using compatibility mode (interface may briefly pause)');const {processPortrait}=await import('../engine/pipeline.js');result=await processPortrait(blob,{...options,maxDimension:Math.min(1024,options.maxDimension)},showProgress,signal);}if(signal.aborted||token!==session)throw new DOMException('Cancelled','AbortError');load(result,'CUSTOM / LIVE');status('Ready · processed privately on this device.');if(matchMedia('(max-width:800px)').matches)$('frame').scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'});}catch(e){status(signal.aborted?'Generation cancelled or timed out.':e.message||'Generation failed.',!signal.aborted);}finally{clearTimeout(timer);worker?.terminate();worker=null;controller=null;selected=null;$('file').value='';$('url').value='';mode(inputMode);busy=false;$('jobPanel').hidden=true;$('generate').disabled=false;$('quality').disabled=false;$('clearSession').disabled=false;$('download').disabled=!data;$('saveStill').disabled=!data;lastActivity=Date.now();}};
$('saveStill').onclick=()=>{if(!data||busy||recording)return;canvas.toBlob(b=>{if(!b)return;const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='glyph-alive.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),15000);},'image/png');};
$('shareVideo').onclick=async()=>{if(!videoFile)return;try{await navigator.share({files:[videoFile],title:'GLYPH//ALIVE'});}catch(e){if(e.name!=='AbortError')status('Sharing unavailable. Use the downloaded video.',true);}};
$('download').onclick=async()=>{if(!data||busy||recording)return;if(!canvas.captureStream||!window.MediaRecorder){status('Video export requires a browser with MediaRecorder, such as current Chrome or Edge.',true);return;}const types=['video/mp4;codecs=avc1.420034','video/mp4','video/webm;codecs=vp8','video/webm;codecs=vp9','video/webm'];const type=types.find(t=>MediaRecorder.isTypeSupported(t));if(!type){status('No supported video recording format.',true);return;}const seconds=Number($('duration').value);if($('exportIntro').checked&&seconds<12){status('Choose 15 or 20 seconds for the full cinematic intro, or turn off Include cinematic intro.',true);return;}let stream,rec,timer;recording=true;dropVideo();$('clearSession').disabled=true;$('quality').disabled=true;$('download').disabled=true;$('generate').disabled=true;$('duration').disabled=true;$('resolution').disabled=true;try{engine.setResolution(Number($('resolution').value));draw(performance.now());stream=canvas.captureStream(30);rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:Number($('resolution').value)>1?8500000:3500000});const chunks=[];const done=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onstop=resolve;rec.onerror=e=>reject(e.error||Error('Recording failed.'));});if($('exportIntro').checked){restartReveal();}else{elapsed=Math.max(10.4,elapsed);}draw(performance.now());rec.start();status(`Recording ${seconds} seconds · keep this tab visible…`);timer=setTimeout(()=>{if(rec.state!=='inactive')rec.stop();},seconds*1000);await done;const blob=new Blob(chunks,{type:rec.mimeType||type});if(!blob.size)throw Error('No video recorded. Try again.');const ext=(rec.mimeType||type).includes('mp4')?'mp4':'webm',name=`glyph-alive-${seconds}s.${ext}`;videoURL=URL.createObjectURL(blob);const a=document.createElement('a');a.href=videoURL;a.download=name;a.click();if(typeof File==='function'&&navigator.canShare){videoFile=new File([blob],name,{type:blob.type.split(';')[0]});$('shareVideo').hidden=!navigator.canShare({files:[videoFile]});}status('Video ready · check downloads or use Share Video.');}catch(e){status(e.message,true);}finally{clearTimeout(timer);if(rec&&rec.state!=='inactive')rec.stop();stream?.getTracks().forEach(t=>t.stop());recording=false;engine.setResolution(profile.dpr);engine.setParticles(profile.particles);dirty=true;$('quality').disabled=false;$('clearSession').disabled=false;lastActivity=Date.now();$('download').disabled=false;$('generate').disabled=false;$('duration').disabled=false;$('resolution').disabled=false;}};
