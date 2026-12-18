// Original arcade calls. Notes are MIDI pitches, with rests marked by zero.
const Tunes = (() => {
  const voices = {
    lucky: {
      color: '#ffdf77', instrument: 'keys',
      attack: [62, 66, 69, 74], hit: [74, 78, 81],
      calls: ['HÄSCH GHÖRT?', 'ZUGAB!']
    },
    uli: {
      color: '#ffb1d1', instrument: 'accordion',
      attack: [69, 66, 64, 66], hit: [69, 76, 73], specialHit: [81, 78, 69, 57],
      special: [66, 69, 66, 74, 0, 69, 76, 78],
      calls: ['EIS HANI NO!', "JETZT CHLÖPFT'S!"]
    },
    marco: {
      color: '#99f5fe', instrument: 'horn',
      attack: [50, 57, 62, 66], hit: [57, 64, 69], specialHit: [50, 62, 69, 74],
      special: [50, 0, 57, 62, 0, 69, 76, 81],
      calls: ['HA’S GWÜSST!', 'MIT CHÖPFLI!']
    },
    arty: {
      color: '#ffa06b', instrument: 'bell',
      attack: [57, 50, 54, 57], hit: [62, 57, 50], specialHit: [81, 76, 69, 62],
      special: [50, 57, 62, 66, 69, 74, 78, 81],
      calls: ['VOLL TROFFE!', 'ES BRÄNNT!']
    },
    bibi: {
      color: '#abf5bd', instrument: 'dulcimer',
      attack: [74, 81, 78, 76], hit: [81, 74, 78], specialHit: [86, 78, 81, 74],
      special: [74, 81, 0, 74, 78, 76, 81, 0, 86],
      calls: ['DE FINKE!', 'HOPP, WÜRSTLI!']
    },
    // Nora's cowbell. The notes are only a fallback while her samples load.
    nora: {
      color: '#ffb27a', instrument: 'bell',
      attack: [76, 79, 76, 81], hit: [81, 76, 79], specialHit: [57, 52, 45, 40],
      special: [64, 0, 64, 0, 59, 0, 52],
      calls: ['DING!', 'MUUUH!']
    }
  };
  const lines = {
    lucky: {attack:'Tortello, tortello!', special:null},
    marco: {attack:'A Bombazza', special:'Grande Drago'},
    bibi:  {attack:'Miao Miao', special:'Ottini'},
    uli:   {attack:'Cento Percento', special:'Dio Kan'},
    nora:  {attack:'Und los!', special:'Lauf, Berta, lauf!'}
  };
  // [regular, special] in seconds. Used while decoding and for file: playback
  // where a media element may have no metadata when the attack begins.
  const defaultBank='announcer';
  const lengths={
    announcer:{lucky:[2.247], uli:[2.240,2.197], marco:[2.189,2.194]},
    original:{lucky:[1.144,1.480], uli:[.848,1.152], marco:[1.246,1.539], bibi:[.698,.993]},
    clean:   {lucky:[.955], uli:[.882,.822], marco:[1.133,1.486], bibi:[.682,.941]},
    synth:   {lucky:[1.18], uli:[.999,.899], marco:[1.056,1.107], bibi:[.990,.843]},
    nora:    {nora:[1.142,2.045]}
  };
  const answers = {
    marco: {attack:[50,57], special:[57,62,69]},
    bibi:  {attack:[78,81,86], special:[81,74,78]},
    uli:   {attack:[66,69,74], special:[74,69,62]}
  };
  const clips=new Map();
  let speaking=null, nextCall=0, regularAt=0, gameBank=defaultBank, reviewBank=defaultBank;
  const bank=()=>State.mode==='CREW' ? reviewBank : gameBank;
  const line=(id,event)=>id==='lucky' && event==='attack' && bank()==='synth' ? 'AHAHAHHA' : lines[id]?.[event];
  // Voice comparisons never change the instrumental wave.
  const isWave=(id,event)=>id==='lucky' && event==='special';
  function sourceBank(id,event,version=bank()) {
    // The new set only replaces five lines. Share the original clips and
    // their timing for Bibini and the instrumental Synth Wave.
    if (isWave(id,event) || (version==='announcer' && id==='bibi')) return 'original';
    // Nora has one German set, played in every version.
    if (id==='nora') return 'nora';
    return version;
  }
  const keyFor=(id,event,version)=>sourceBank(id,event,version)+'/'+id+'-'+event;
  const duration=(id,event)=>clips.get(keyFor(id,event))?.buffer?.duration ||
    lengths[sourceBank(id,event)][id][event==='special'?1:0];

  // Load the default at boot. Decode the alternatives only on demand.
  function load(version=defaultBank) {
    const ac=AudioFX.ensure();
    loadNora();
    for (const id of Object.keys(lines)) {
      for (const event of ['attack','special']) {
        const key=keyFor(id,event,version);
        if (clips.has(key)) continue;
        const folder={announcer:'announcer/', original:'play/', clean:'clean/', synth:'', nora:'nora/'}[sourceBank(id,event,version)];
        const url='assets/audio/voices/'+folder+id+'-'+event+'.wav';
        const clip={url};
        clips.set(key,clip);
        if (ac?.decodeAudioData && typeof fetch==='function' && location.protocol!=='file:') {
          fetch(url).then(r=>{
            if (!r.ok) throw new Error(url);
            return r.arrayBuffer();
          }).then(bytes=>ac.decodeAudioData(bytes))
            .then(buffer=>{clip.buffer=buffer;}).catch(()=>{ /* play the WAV directly */ });
        }
      }
    }
  }
  // Nora's cowbell, Berta's charge and the trample, decoded once at boot.
  const noraSounds=new Map();
  function loadNora() {
    const ac=AudioFX.ensure();
    if (noraSounds.size || !ac?.decodeAudioData || typeof fetch!=='function' || location.protocol==='file:') return;
    for (const event of ['attack','hit','special','specialHit']) {
      const sound={};
      noraSounds.set(event,sound);
      fetch('assets/audio/nora/'+event+'.wav').then(r=>r.ok ? r.arrayBuffer() : Promise.reject())
        .then(bytes=>ac.decodeAudioData(bytes)).then(buffer=>{sound.buffer=buffer;}).catch(()=>{});
    }
  }
  function noraSound(event, hit) {
    const buffer=noraSounds.get(event)?.buffer;
    if (!buffer || !effects) return false;
    const source=audio.createBufferSource(), gain=audio.createGain();
    source.buffer=buffer;
    source.playbackRate.value=event==='attack' ? 1+(Math.random()-.5)*.08 : 1;
    gain.gain.value={attack:.35, hit:.7, special:.75, specialHit:.85}[event]*(hit && speaking ? .5 : 1);
    source.connect(gain); gain.connect(effects);
    source.onended=()=>gain.disconnect();
    source.start();
    return true;
  }
  function choose(version=gameBank) {
    stopPreview();
    reviewBank=version;
    if (version!=='synth') gameBank=version;
    load(version);
  }
  function stopCall() {
    if (speaking) {
      if (speaking.source) speaking.source.stop();
      else speaking.media.pause();
      speaking=null;
    }
    nextCall=0;
  }
  function speak(id,event) {
    const clip=clips.get(keyFor(id,event));
    if (!clip) return;
    // A held attack fires several times per second. Play whole phrases, never
    // layer them. A special always takes priority over the current regular line.
    const playing=State.mode==='PLAY';
    if(playing && event==='attack' &&
      (State.runTime<Math.max(nextCall,regularAt) || SoundStage.talking())) return;
    if(playing && event==='special') {
      SoundStage.priority();
      // A cut-off first line gets one clean take after the special ends.
      if(speaking && !speaking.special && State.runTime<nextCall) regularAt=0;
    }
    stopCall();
    const call=speaking={wave:isWave(id,event),special:event==='special'};
    const ended=()=>{ if (speaking===call) speaking=null; };
    const volume=.8*AudioFX.getLevel();
    if (clip.buffer && audio?.state==='running') {
      call.source=audio.createBufferSource();
      call.source.buffer=clip.buffer;
      call.source.playbackRate.value=1;
      call.output=channel(volume);
      call.source.connect(call.output);
      call.source.onended=()=>{ call.output.disconnect(); ended(); };
      call.source.start();
    } else if (typeof Audio!=='undefined') {
      const media=call.media=new Audio(clip.url);
      media.volume=volume;
      media.playbackRate=1;
      media.onended=ended;
      media.onerror=ended;
      media.play()?.catch(ended);
    } else { ended(); return; }
    const seconds=duration(id,event);
    nextCall=State.runTime+Math.max(event==='special'?1.2:1.5,seconds+.08);
    if(playing && event==='attack') regularAt=State.runTime+8;
    if (State.mode==='PLAY') Music.duck(.55,seconds);
    return seconds;
  }
  function stopPreview() {
    stopCall();
    if (effects) effects.disconnect();
    effects=null;
    lastNote.clear();
  }
  function preview(id,event) {
    syncPlayer();
    stopPreview();
    if (AudioFX.isMuted() || AudioFX.getLevel()<=0) return;
    audio=AudioFX.ensure();
    speak(id,event);
  }
  const accents = {
    keys: [0, 1, 0.24, 0.07, 0.15, 0.03, 0.02, 0.06],
    accordion: [0, 1, 0.55, 0.26, 0.11, 0.15],
    horn: [0, 1, 0.33, 0.16, 0.07],
    bell: [0, 1, 0.13, 0.39, 0.05, 0.23, 0, 0.06],
    dulcimer: [0, 1, 0.37, 0.08, 0, 0.16, 0.05]
  };
  const spacing = {attack: 0.09, hit: 0.16, special: 0.48, specialHit: 0.25};
  const lastNote = new Map();
  const lastCall = new Map();
  const waves = new Map();
  let player, audio, effects;
  let attackStep = 0;

  function channel(volume) {
    const output = audio.createGain();
    output.gain.value = volume;
    output.connect(audio.destination);
    return output;
  }

  function note(output, time, pitch, length, level, voice, bend = 0) {
    const tone = audio.createOscillator();
    const envelope = audio.createGain();
    if (accents[voice]) {
      if (!waves.has(voice)) {
        const harmonics = new Float32Array(accents[voice]);
        waves.set(voice, audio.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
      }
      tone.setPeriodicWave(waves.get(voice));
    } else {
      tone.type = voice;
    }
    const hz = 440 * 2 ** ((pitch - 69) / 12);
    tone.frequency.setValueAtTime(hz, time);
    if (bend) tone.frequency.exponentialRampToValueAtTime(hz * 2 ** (bend / 12), time + length);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(level, time + (voice === 'horn' ? 0.018 : 0.004));
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    tone.connect(envelope);
    envelope.connect(output);
    tone.start(time);
    tone.stop(time + length);
  }

  function syncPlayer() {
    if (player === State.player) return;
    stopCall();
    regularAt=0;
    player = State.player;
    attackStep = 0;
    lastNote.clear();
    lastCall.clear();
    if (effects) effects.disconnect();
    effects = null;
  }

  function play(heroId, event, x, y) {
    const voice = voices[heroId];
    const wave=isWave(heroId,event);
    const waveHit=heroId==='lucky' && event==='specialHit';
    if (!voice || (!wave && !waveHit && !voice[event])) return;
    syncPlayer();
    const key = heroId + '/' + event;
    const elapsed = State.runTime;
    if (elapsed - (lastNote.get(key) ?? -Infinity) < spacing[event]) return;
    lastNote.set(key, elapsed);

    const hit = event === 'hit' || event === 'specialHit';
    if (hit && Number.isFinite(x) && Number.isFinite(y) &&
        elapsed - (lastCall.get(key) ?? -Infinity) > 2.4) {
      const call = voice.calls[event === 'specialHit' ? 1 : 0];
      const left = clamp(x - call.length*3, State.camX+4, State.camX+W-call.length*6-4);
      floatText(left, Math.max(52, y-28), call, voice.color);
      lastCall.set(key, elapsed);
    }
    // Keep the hit caption. The moving bass is the entire special sound,
    // including when the player holds regular fire through it.
    if (waveHit || AudioFX.isMuted() || AudioFX.getLevel() <= 0) return;
    audio = AudioFX.ensure();
    if (wave) {
      if (effects) effects.disconnect();
      effects=null;
      speak(heroId,event);
      return;
    }
    if (speaking?.wave && elapsed<nextCall) return;
    const voiced=!!line(heroId,event);
    const seconds=voiced && speak(heroId,event);
    if (!audio || audio.state !== 'running') return;
    if (!effects) effects = channel(AudioFX.getLevel());
    const start = audio.currentTime + 0.005;
    if (heroId==='nora') {
      loadNora();
      if (noraSound(event, hit)) return;
    }
    if (voiced && answers[heroId]) {
      if (seconds) {
        const pitches=answers[heroId][event];
        pitches.forEach((pitch,i)=>{
          const time=start+seconds+[0,.065,.18][i];
          note(effects,time,pitch,i===pitches.length-1 ? .21 : .13,.043,voice.instrument);
        });
      }
      return;
    }
    const melody = voice[event];
    if (event === 'attack') {
      const pitch = melody[attackStep++ % melody.length];
      note(effects, start, pitch, 0.105, 0.028, voice.instrument);
      return;
    }
    // The remaining calls have a lilting short-long folk rhythm.
    const step = hit ? 0.052 : 0.105;
    const level = hit ? (speaking ? .022 : .061) : (voiced ? .048 : .085);
    melody.forEach((pitch, i) => {
      if (!pitch) return;
      const time = start + (i + (i%2 ? 0.15 : 0)) * step;
      note(effects, time, pitch, step*2.2, level, voice.instrument);
    });
  }

  function update() {
    syncPlayer();
    const audible=State.mode==='CREW' || (State.mode==='PLAY' && player?.alive);
    const volume=audible && !AudioFX.isMuted() ? AudioFX.getLevel() : 0;
    if (effects) effects.gain.value=volume;
    if (!volume) stopCall();
    else if (speaking?.output) speaking.output.gain.value=.8*volume;
    else if (speaking?.media) speaking.media.volume=.8*volume;
  }
  return {load, play, update, line, preview, stopPreview, choose, bank, duration, gameBank:()=>gameBank,
    reserved:()=>!!speaking?.special && State.runTime<nextCall,
    talking:()=>!!speaking && State.runTime<nextCall,
    hush:()=>{if(!speaking?.special) stopCall();}};
})();
