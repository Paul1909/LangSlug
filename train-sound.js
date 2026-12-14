// The roof ride has a separate effects channel so the train follows SFX,
// while the regular music and the crew recordings keep their own faders.
const RailAudio = (() => {
  let ride, ac, bus, rideLevel, wheels, rolling, air;
  const smooth=(param,val)=>{
    if (param.setTargetAtTime) param.setTargetAtTime(val,ac.currentTime,.035);
    else param.value=val;
  };

  // Render two seconds of rail joints once. Paired axle strikes sit over
  // low, band-limited wheel noise. Pitch and cadence follow the train speed.
  // Use a private noise sequence so synthesizing audio never changes a run.
  function samples() {
    const rate=22050;
    rolling=ac.createBuffer(1,rate*2,rate);
    air=ac.createBuffer(1,rate,rate);
    const track=rolling.getChannelData(0), hiss=air.getChannelData(0);
    let seed=31, low=0, rumble=0, wind=0;
    for(let i=0;i<track.length;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const n=seed/2147483648-1;
      low+=.075*(n-low);
      rumble+=.016*(low-rumble);
      wind+=.55*(n-wind);
      if(i<hiss.length) hiss[i]=wind-low;
      const edge=Math.min(1,i/256,(track.length-1-i)/256);
      track[i]=edge*(.14*(low-rumble)+.006*wind);
    }
    for(const [at,level] of [[.06,1],[.153,.68],[.53,.84],[.623,.58],
                               [1.06,.72],[1.153,.59],[1.53,.9],[1.623,.72]]) {
      for(let i=0;i<rate*.18;i++) {
        const t=i/rate, turn=2*Math.PI*t;
        const hit=.135*Math.sin(turn*(186-570*t))*Math.exp(-33*t)
          + .037*Math.sin(turn*847)*Math.exp(-58*t)
          + .14*hiss[i]*Math.exp(-120*t);
        track[Math.round(at*rate)+i]+=hit*level;
      }
    }
  }

  function reset() {
    if(wheels) wheels.src.stop();
    if(bus) bus.disconnect();
    bus=wheels=ride=null;
  }
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) reset(); });

  function ready() {
    const train=State.level?.train;
    if(ride && train!==ride) reset();
    if(!train || State.mode!=='PLAY' || document.hidden || AudioFX.isMuted() || !AudioFX.getLevel()) {
      if(bus) reset();
      return false;
    }
    if(!bus) {
      if(!ac || ac.state==='closed') ac=AudioFX.ensure();
      if(ac?.state!=='running') return false;
      ride=train;
      bus=ac.createGain();
      bus.gain.value=rideLevel=AudioFX.getLevel();
      bus.connect(ac.destination);
      if(!rolling) samples();
    }
    return true;
  }

  function tick() {
    if(!ready()) return;
    const speech=Tunes.talking() || SoundStage.talking();
    const target=AudioFX.getLevel()*(speech ? .4 : 1);
    if(rideLevel!==target) {
      smooth(bus.gain,target);
      rideLevel=target;
    }
    const speed=Math.min(1,Math.max(0,ride.speed||0)/Train.cruise);
    if(!speed) {
      if(wheels) {wheels.src.stop();wheels=null;}
      return;
    }
    if(!wheels) {
      const src=ac.createBufferSource(), gain=ac.createGain();
      src.buffer=rolling; src.loop=true; gain.gain.value=0;
      src.connect(gain);gain.connect(bus);
      src.onended=()=>gain.disconnect();
      if(src.playbackRate) src.playbackRate.value=.28+.82*speed;
      src.start(0,(ride.t||0)%2);
      wheels={src,gain};
    }
    if(wheels.speed!==speed) {
      if(wheels.src.playbackRate) smooth(wheels.src.playbackRate,.28+.82*speed);
      smooth(wheels.gain.gain,.5*speed);
      wheels.speed=speed;
    }
  }

  // Exponential tails give the station bells a little room to ring.
  function play(src,delay,duration,volume,attack) {
    const t=ac.currentTime+delay+.005, gain=ac.createGain();
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    src.connect(gain);gain.connect(bus);
    src.onended=()=>gain.disconnect();
    src.start(t);src.stop(t+duration+.01);
  }
  function tone(delay,hz,end,duration,volume,shape='sine',attack=.006) {
    const src=ac.createOscillator();
    src.type=shape;
    src.frequency.setValueAtTime(hz,ac.currentTime+delay+.005);
    src.frequency.exponentialRampToValueAtTime(end,ac.currentTime+delay+duration+.005);
    play(src,delay,duration,volume,attack);
  }
  function vent(delay,duration,volume) {
    const src=ac.createBufferSource();
    src.buffer=air;
    play(src,delay,duration,volume,.013);
  }
  function cue(event) {
    if(!ready()) return;
    if(event==='station' || event==='arrival') {
      // A fourth, a step, and an answering note on arrival.
      const notes=event==='station' ? [494,659,740] : [740,659,494,587];
      notes.forEach((hz,i)=>{
        const t=i*.195;
        tone(t,hz,hz,.92,.104);
        tone(t,hz*2.01,hz*2,.33,.029);
        tone(t+.113,hz,hz,.68,.015);
      });
    } else if(event==='jump') {
      // Short door warning before the traction motor rises.
      for(const t of [0,.19,.38]) tone(t,1175,1175,.155,.055,'triangle',.046);
    } else if(event==='depart') {
      vent(0,.71,.16);
      tone(.04,142,66,.22,.15);
      tone(.15,163,74,.21,.115);
      tone(.14,82,364,2.15,.068,'triangle',.75);
      tone(.21,165,728,1.85,.032,'sine',.64);
    } else if(event==='inspection') {
      tone(0,660,660,.105,.06,'triangle',.025);
      tone(.107,990,990,.205,.075,'triangle',.04);
    } else if(event==='shove') {
      // The die closes on the ticket, then the punch springs open.
      for(const t of [0,.068]) {
        vent(t,.067,.22);
        tone(t,660,287,.058,.065,'triangle');
      }
      tone(0,147,44,.29,.165);
    } else if(event==='brake') {
      tone(0,794,335,1.37,.038,'sine',.26);
      tone(.12,1584,679,1.1,.012,'sine',.22);
      vent(.16,.92,.13);
      vent(.54,.9,.093);
    } else if(event==='fall') {
      tone(0,538,55,.68,.11,'triangle');
      vent(.06,.61,.125);
    }
  }
  return {tick,cue,reset};
})();
