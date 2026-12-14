// Run with node tests/run.js. Canvas and audio are simulated in this test.
// Local smoke test harness. Use trusted scripts only. No rasterization or audio playback.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const noop = () => {};
let nowMs = 0, nextId = 0;
const timers = new Map(), raf = new Map();
const mock = {
  gameDir: root, imageCount: 0, drawCount: 0, soundCount: 0,
  heroes: ['lucky','uli','marco','bibi'],
  errors: [], missing: [], texts: [], tracks: [],
  key(key, down = true) {
    sandbox.dispatchEvent({type: down?'keydown':'keyup', key, preventDefault:noop});
  },
  frames(n = 1, delta = 1000/60 + 1e-8) {
    for (let i = 0; i < n; ++i) {
      nowMs += delta;
      for (const [id,t] of Array.from(timers)) if (t.time <= nowMs) {
        timers.delete(id);
        t.cb(...t.args);
      }
      const cbs = Array.from(raf.values());
      raf.clear();
      mock.texts.length = 0;
      for (const cb of cbs) cb(nowMs);
      check();
    }
  }
};
function check() {
  if (mock.errors.length) throw Error(mock.errors.join('\n'));
}
function events(target) {
  const listeners = {};
  target.addEventListener = (type, fn) => (listeners[type] || (listeners[type]=new Set())).add(fn);
  target.removeEventListener = (type, fn) => listeners[type] && listeners[type].delete(fn);
  target.dispatchEvent = event => {
    for (const f of listeners[event.type] || []) f.call(target, event);
    if (target['on'+event.type]) target['on'+event.type](event);
    return true;
  };
  return target;
}
class Image {
  constructor(w=0,h=0) {events(this);this.width=w;this.height=h;this.complete=false;}
  get src() {return this._src;}
  set src(src) {
    this._src=src;
    const data = src.startsWith('data:');
    const fileName = data ? '' : path.join(root,src.split(/[?#]/)[0]);
    let header;
    if (data) {
      const i = src.indexOf(',')+1;
      header=Buffer.from(src.slice(i,i+40),'base64');
    } else if (fs.existsSync(fileName)) {
      const fd=fs.openSync(fileName,'r');
      header=Buffer.alloc(32);
      try {fs.readSync(fd,header,0,32,0);} finally {fs.closeSync(fd);}
    }
    if (!header || header.toString('ascii',1,4)!=='PNG') {
      mock.missing.push(src.slice(0,100));
      this.dispatchEvent({type:'error'});return;
    }
    this.width=this.naturalWidth=header.readUInt32BE(16);
    this.height=this.naturalHeight=header.readUInt32BE(20);
    this.complete=true;mock.imageCount++;
    this.dispatchEvent({type:'load'});
  }
  decode(){return Promise.resolve();}
}
const gradient=()=>({addColorStop:noop,setTransform:noop});
function graphics(canvas) {
  const stack=[];
  let errorLines = 0;
  const g = {
    canvas,font:'10px monospace',globalAlpha:1,globalCompositeOperation:'source-over',
    createLinearGradient:gradient, createRadialGradient:gradient,createPattern:gradient,createConicGradient:gradient,
    save(){stack.push(Object.assign({},g));},
    restore(){if(stack.length)Object.assign(g,stack.pop());},
    fillText(text,x,y) {
      text=String(text);
      if (text.startsWith('RENDER ERR')) {errorLines=9;}
      if (errorLines>0) {errorLines--;if(mock.errors.length<10)mock.errors.push(text);}
      if (mock.texts.length<3000) mock.texts.push(text);
    },
    measureText(s) {return {width:String(s).length*(Number((g.font.match(/([\d.]+)px/)||[])[1])||10)*0.60};},
    drawImage(image,...args) {
      if(!image) throw Error('drawImage missing image');
      if (args.some(v=>!Number.isFinite(v))) throw Error('drawImage invalid arguments: '+args.join(','));
      // Retain the source crop through cached sprite canvases so tests can
      // distinguish variants even after the first frame has been rendered.
      if (canvas.id!=='game' && image!==canvas) {
        canvas.sourceCrop=image.src ? [image,...args.slice(0,4)] : image.sourceCrop;
      }
      mock.drawCount++;
      if(mock.onDraw)mock.onDraw(image,...args);
    },
    getImageData(x,y,w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};},
    createImageData(w,h){return this.getImageData(0,0,w,h);}
  };
  return new Proxy(g,{get:(t,p)=>p in t?t[p]:noop});
}
function element(tag='div',id='') {
  let ctx;
  return events({
    tagName:tag.toUpperCase(),id,width:384,height:224,offsetHeight:18,style:{setProperty:noop},dataset:{},textContent:'',
    getContext(){return ctx || (ctx=graphics(this));},
    getBoundingClientRect(){return {x:0,y:0,top:0,left:0,width:this.width,height:this.height};},
    classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
    focus:noop,click:noop,appendChild:noop,remove:noop,setAttribute:noop,setPointerCapture:noop,releasePointerCapture:noop
  });
}
const elements = new Map();
const document = events({
  body:element('body'),documentElement:element('html'),readyState:'complete',hidden:false,
  createElement:tag=>element(tag),
  getElementById(id) {
    if(!elements.has(id)) elements.set(id,element(id==='game'?'canvas':'div',id));
    return elements.get(id);
  },
  querySelector:sel=>sel[0]==='#'?document.getElementById(sel.slice(1)):null,querySelectorAll:()=>[]
});
class Audio {
  constructor(src){
    events(this);this.src=src;this.volume=1;this.playbackRate=1;mock.tracks.push(this);
  }
  get src(){return this._src;}
  set src(src){
    this._src=src;this.paused=true;this.currentTime=0;this.duration=NaN;
    if(src.split(/[?#]/)[0].endsWith('.wav')) {
      const bytes=fs.readFileSync(path.join(root,src.split(/[?#]/)[0]));
      if(bytes.toString('ascii',0,4)!=='RIFF' || bytes.toString('ascii',8,12)!=='WAVE' || bytes.length<12000)
        throw Error('Missing audio data in '+src);
      if(src.includes('/voices/')) {
        // Keep duration unavailable to the player, as before metadata arrives.
        this.fileSeconds=bytes.readUInt32LE(40)/bytes.readUInt32LE(28);
      } else {
        if(bytes.readUInt32LE(4)+8!==bytes.length || bytes.readUInt16LE(22)!==2)
          throw Error('Incomplete stereo loop in '+src);
        this.duration=bytes.readUInt32LE(40)/bytes.readUInt32LE(28);
      }
    }
  }
  play(){this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;}
  load(){}
}
const param=()=>({value:0,setValueAtTime(v){this.value=v;return this;},linearRampToValueAtTime(v){this.value=v;return this;},exponentialRampToValueAtTime(v){this.value=v;return this;},cancelScheduledValues:noop});
function audioNode() {
  return {connect:out=>out,disconnect:noop,start(){mock.soundCount++;},stop:noop,setPeriodicWave:noop,
    gain:param(),frequency:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()};
}
class AudioContext {
  constructor(){this.state='running';this.destination=audioNode();this.sampleRate=44100;}
  get currentTime(){return nowMs/1000;}
  resume(){this.state='running';return Promise.resolve();}
  createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)};}
  createPeriodicWave(real,imag){return {real,imag};}
}
for (const name of ['createOscillator','createGain','createDynamicsCompressor','createBufferSource']) AudioContext.prototype[name]=audioNode;
const storage=new Map();
// Repeat a given street event mix and pacing run with CREW_SEED.
let seed=Number(process.env.CREW_SEED || 31)>>>0;
const math=Object.create(Math);
math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const sandbox=events({
  Math:math,
  assert:require('assert').strict,console,URLSearchParams,URL,document,Image,Audio,AudioContext,mock,
  performance:{now:()=>nowMs},innerWidth:1440,innerHeight:900,devicePixelRatio:1,
  navigator:{userAgent:'crew-vm'},location:new URL('http://localhost:9092/langstrasse-slug/'+(process.env.CREW_URL||'')),
  history:{length:1,back:noop},matchMedia:()=>({matches:false}),getComputedStyle:el=>({display:el.style.display||'block'}),
  localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
  requestAnimationFrame(cb){raf.set(++nextId,cb);return nextId;},cancelAnimationFrame:id=>raf.delete(id),
  setTimeout(cb,wait=0,...args){timers.set(++nextId,{time:nowMs+wait,cb,args});return nextId;},clearTimeout:id=>timers.delete(id)
});
sandbox.self=sandbox.window=sandbox;
const mixerTest=process.argv.includes('--audio');
if(mixerTest) require('./audio-fixture')({root,fs,path,mock,AudioContext,audioNode,sandbox});
const context=vm.createContext(sandbox);
function run(code,filename,lineOffset=0) {
  try {
    new vm.Script(code,{filename,lineOffset}).runInContext(context);
    check();
  } catch (e) {
    if(mock.errors.length && !String(e).includes('RENDER ERR'))console.error(mock.errors.join('\n'));
    throw e;
  }
}
try {
  for (const s of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const src=s[1].match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if(src) {
      if(/^(https?:)?\/\//.test(src[1]))continue;
      const file=path.resolve(root,src[1].split(/[?#]/)[0]);
      run(fs.readFileSync(file,'utf8'),file);
    } else if(!/\btype=['"]application\//i.test(s[1])) {
      run(s[2],path.join(root,'index.html'),html.slice(0,s.index).split('\n').length-1);
    }
  }
  if(mock.missing.length)console.warn('Missing/unsupported images',mock.missing);
  if(!sandbox.__gameBooted)throw Error('Boot failed');
  if (mixerTest) {
    run('mock.frames(4);State.heroIndex=0;Venues.start(3,false);SoundStage.tick(0);','setup');
    const stage=path.join(__dirname,'soundstage.js');
    // Flush the decoding promises before testing the mixer.
    setImmediate(()=>run(fs.readFileSync(stage,'utf8'),stage));
  } else for (const name of ['route.js','campaign.js','street.js','crew.js','music.js','smash.js','melee.js','hero-extras.js','receipt.js','wardrobe.js','events.js','night.js','drops.js','inspectors.js','train.js']) {
    const testFile=path.join(__dirname,name);
    run(fs.readFileSync(testFile,'utf8'),testFile);
  }
} catch (e) {
  console.error((e.stack||String(e)).split('\n').slice(0,28).map(l=>l.slice(0,350)).join('\n'));
  process.exitCode=1;
}
