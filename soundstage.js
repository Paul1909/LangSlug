// Stage mixer. The normal street/club transport keeps advancing underneath the
// new arrangements. This preserves both the player's jukebox choice and the
// position of the next Klaus laser when Neonsturm fades away.
const SoundStage = (() => {
  const band = ['singer','guitar','drums','bass','sax'].map(s=>'roxy-'+s);
  const voices = ['rage','combo5','combo9','combo13','combo17','low','low-bibi',
    'kebab','kebab-bibi','laugh','laugh-bibi',
    ...['lucky','uli','marco','bibi','nora'].flatMap(id=>['victory-'+id,'perfect-'+id]),
    'low-nora','kebab-nora','laugh-nora'];
  const url = key => key==='neonsturm' ? 'assets/audio/neonsturm.wav' : 'assets/audio/new/'+key+'.wav';
  const extraKey='langstrasse.extraVoices';
  let extra=true;
  try { extra=localStorage.getItem(extraKey)!=='off'; } catch (_) {}
  function toggleExtras() {
    extra=!extra;
    if (!extra) { request=null; silence(); }
    try { localStorage.setItem(extraKey,extra?'on':'off'); } catch (_) {}
  }
  const clips=new Map(), loops=new Map(), cooldown=new Map();
  let audio, routeGain=1, wall=0, roxy=0, mix=0, overdrive=0, rageAt=0;
  let request=null, line=null, voiceUntil=0, voiceGap=0, fx=null, inBand=false;
  const smooth=(param,value,time=.013)=>{
    if (param.setTargetAtTime) param.setTargetAtTime(value,audio.currentTime,time);
    else param.value=value;
  };

  // Start independent downloads so a missing optional voice can never mute
  // the band or prevent the game from starting. file:// uses media elements.
  function load() {
    audio=AudioFX.ensure();
    if(!audio?.decodeAudioData || clips.size || typeof fetch!=='function' || location.protocol==='file:') return;
    for (const name of [...band,'neonsturm',...voices]) {
      clips.set(name,null);
      fetch(url(name)).then(r=>{
        if(!r.ok) throw new Error(name);
        return r.arrayBuffer();
      }).then(bytes=>audio.decodeAudioData(bytes)).then(buffer=>clips.set(name,buffer))
        .catch(()=>clips.set(name,false));
    }
  }

  // A pre-rendered eight-bar performance at 150 BPM. All five stems have
  // identical lengths. Late decodes and resumes pick up at the same downbeat.
  function start(name,offset,loop,gain) {
    const clip=clips.get(name);
    if(clip && audio?.state==='running') {
      const src=audio.createBufferSource(), bus=audio.createGain();
      src.buffer=clip; src.loop=loop;
      bus.gain.value=gain;
      src.connect(bus); bus.connect(audio.destination);
      src.onended=()=>bus.disconnect();
      src.start(0,offset%clip.duration);
      return {src,bus,duration:clip.duration,position:offset,rate:1,at:audio.currentTime};
    }
    if(clip===null || typeof HTMLAudioElement==='undefined') return null;
    const el=new Audio(url(name));
    el.loop=loop;el.volume=gain;
    el.currentTime=offset%(name==='neonsturm'?51.2:12.8);
    el.play()?.catch(()=>{});
    return {el,duration:el.duration||1.2};
  }
  function volume(track,v) {
    if (track.bus) smooth(track.bus.gain,v);
    else track.el.volume=clamp(v,0,1);
  }
  function stop(track) {
    if(!track) return;
    if(track.src) {
      smooth(track.bus.gain,0,.006);
      track.src.stop(audio.currentTime+.034);
    } else track.el.pause();
  }
  function layer(name,t,rate,v) {
    let track=loops.get(name);
    if(v<=.00001) {
      if(track) {stop(track);loops.delete(name);}
      return false;
    }
    if(track?.src) {
      // Recover after a background tab or a stalled animation frame.
      track.position+=(audio.currentTime-track.at)*track.rate;
      track.at=audio.currentTime;
      if(Math.abs(t-track.position)>.13) { stop(track); loops.delete(name); track=null; }
    }
    if (!track) {
      track=start(name,t,true,0);
      if(!track) return false;
      loops.set(name,track);
    }
    if(track.rate!==rate) {
      if(track.src) track.src.playbackRate.value=rate;
      else track.el.playbackRate=rate;
      track.rate=rate;
    }
    volume(track,v);
    return true;
  }
  function clearMusic() {
    for(const track of loops.values()) stop(track);
    loops.clear();routeGain=1;
  }
  function music(dt,seconds) {
    if(State.mode!=='PLAY'||State.mission!==0) return clearMusic();
    const mask=Street.bandMask();
    // A boost can start on the street before the player reaches the stage.
    // In that case bring the band in on the already-playing chorus beat.
    if(mask&&!inBand) roxy=overdrive>0 ? rageAt%12.8 : 0;
    inBand=!!mask;
    if(inBand || mix>0) roxy+=dt;
    mix=clamp(mix+(mask?seconds/.12:-seconds/.20),0,1);
    // Keep a fractional beat after a knockout for the last cymbal tail.
    if (mask) lastMask=mask;
    const boost=Night.active();
    if(boost && overdrive===0) rageAt=inBand ? roxy%12.8 : 0;
    if(boost||overdrive>0) rageAt+=inBand ? dt : seconds;
    overdrive=clamp(overdrive+(boost?seconds/.10:-seconds/.32),0,1);
    if(Music.isMuted()||Music.getLevel()===0||!Music.isDesired()) return clearMusic();
    if(!mix&&!overdrive&&!loops.size) {routeGain=1;return;}
    const gain=Music.getLevel()*.11*Music.mixState().duck;
    // The chorus of Neonsturm and Roxy's 8 bars use the same harmony.
    // During overlap, bring the hook in with the surviving musicians.
    const speed=inBand?Night.scale():1;
    const neon=layer('neonsturm',rageAt,speed,gain*overdrive*(1-mix*.28));
    let live=false;
    for(let i=0;i<band.length;i++) {
      const audible=(lastMask>>i)&1;
      const amount=audible*mix*(neon ? 1-overdrive*.44 : 1);
      if(layer(band[i],roxy,speed,gain*amount)) live=true;
    }
    routeGain=1-Math.max(neon?overdrive:0,live?mix:0);
  }
  let lastMask=0;

  // Event calls share a single announcer channel. An original special
  // recording has precedence. Ordinary barks expire rather than queue up.
  function silence() {
    if(line) stop(line);
    line=null; voiceUntil=0;
  }
  function priority() {
    if(line && line.rank<4) silence();
    if(request && request.rank<4) request=null;
  }
  function ask(key,rank,delay=0) {
    if(rank<3 && wall<voiceGap) return;
    if(request && request.rank>rank || line && line.rank>rank && wall<voiceUntil) return;
    request={key,rank,at:wall+delay,expire:wall+delay+(rank>=3 ? 1.85 : .8)};
  }
  function calls() {
    if(line && wall>=voiceUntil) silence();
    if(line) volume(line,.65*AudioFX.getLevel()*(Tunes.reserved() ? .27 : 1));
    if(!request) return;
    if(request.expire<=wall) {request=null;return;}
    if(wall<request.at || Tunes.reserved()) return;
    const {key,rank}=request;
    if(rank<3 && (line || Tunes.talking())) return;
    const item=start(key,0,false,.65*AudioFX.getLevel());
    if(!item) return;
    if(rank>=3) Tunes.hush();
    silence();
    line=item;line.rank=rank;request=null;
    voiceUntil=wall+item.duration;
    voiceGap=voiceUntil+(rank>=3?1.7:2.6);
    Music.duck(.55,item.duration);
  }

  // Short, pitched percussion is separate from the music transport. All
  // effects are routed through one gain so pause and mute can silence tails.
  function accent(event) {
    if(audio?.state!=='running') return;
    if(!fx) { fx=audio.createGain(); fx.connect(audio.destination); }
    fx.gain.value=AudioFX.getLevel();
    const ping=(from,to,dur,vol,delay=0,shape='sine')=>{
      const src=audio.createOscillator(),env=audio.createGain();
      const t=audio.currentTime+delay+.004;
      src.type=shape;
      src.frequency.setValueAtTime(from,t);
      src.frequency.exponentialRampToValueAtTime(to,t+dur);
      env.gain.setValueAtTime(.0001,t);
      env.gain.linearRampToValueAtTime(vol,t+.008);
      env.gain.exponentialRampToValueAtTime(.0001,t+dur);
      src.connect(env);env.connect(fx);
      src.start(t);src.stop(t+dur+.01);
    };
    if(event==='perfect') {
      ping(390,1760,.21,.086);ping(1175,1318,.34,.075,.079);ping(1760,1760,.34,.049,.10);
    } else if(event==='counter'||event==='finish') {
      ping(190,32,.39,.35);ping(517,82,.13,.124,0,'triangle');
      if(event==='finish') {ping(122,47,.66,.22,.083);ping(900,300,.33,.06,.031,'triangle');}
    } else if(event==='rage') {
      ping(138,37,.7,.32);
      [147,220,294,440,587].forEach((n,i)=>ping(n*.8,n,.38,.073,.032*i,'triangle'));
    } else if(event==='low'||event==='hurt') {
      ping(113,52,.18,.19);
      if(event==='low') ping(85,42,.27,.25,.16);
    } else if(event==='combo') {
      const n=440*2**(Math.min(14,State.combo-2)/12);
      ping(n,n,.105,.055,0,'triangle');ping(n*1.5,n*1.5,.13,.036,.04);
    } else if(event==='victory') {
      [294,370,440,587,880].forEach((n,i)=>ping(n,n,.46,.068,i*.082,'triangle'));
    }
  }
  function cue(event,p=State.player) {
    if(AudioFX.isMuted()||AudioFX.getLevel()<=0) return;
    if(!audio) load();
    if(event==='combo' && State.combo<2) return;
    if(!Tunes.reserved()) accent(event);
    if(!extra) return;
    const id=p?.hero||'lucky', bibi=id==='bibi', nora=id==='nora';
    const free=(name,gap)=>{
      if (wall<(cooldown.get(name)??0)) return false;
      cooldown.set(name,wall+gap);return true;
    };
    switch(event) {
      case 'rage': ask('rage',4); break;
      case 'low': if(free(event,10)) ask(bibi?'low-bibi':nora?'low-nora':'low',2); break;
      case 'kebab': if(free(event,9)) ask(bibi?'kebab-bibi':nora?'kebab-nora':'kebab',1); break;
      case 'perfect': if(free(event,8)) ask('perfect-'+id,2); break;
      case 'victory': ask('victory-'+id,5,.23); break;
      case 'combo':
        if(State.combo===5 && free('five',5)) {
          ask((fifths++)%2 ? 'combo5' : bibi?'laugh-bibi':nora?'laugh-nora':'laugh',2);
        } else if([9,13,17].includes(State.combo)) ask('combo'+State.combo,3);
        break;
    }
  }
  let fifths=0;
  function tick(dt) {
    const playing=State.mode==='PLAY', result=State.mode==='CLEAR';
    const seconds=playing?dt/Night.scale():dt;
    if(playing && !audio) load();
    if(playing || result) wall+=seconds;
    music(dt,seconds);
    const audible=(playing||result)&&!AudioFX.isMuted()&&AudioFX.getLevel()>0;
    if(!audible) {
      if(fx){fx.disconnect();fx=null;}
      request=null;silence();
    } else {
      if(fx) fx.gain.value=AudioFX.getLevel();
      calls();
    }
  }
  function reset() {
    clearMusic(); silence(); request=null;
    if(fx) {fx.disconnect();fx=null;}
    cooldown.clear(); inBand=false;
    wall=roxy=mix=overdrive=rageAt=voiceGap=lastMask=fifths=0;
  }
  return {reset,tick,cue,priority,toggleExtras,extras:()=>extra,backing:()=>routeGain,roxyBeat:()=>roxy/.4,
    talking:()=>wall<voiceUntil || !!request && request.rank>=3};
})();
