(() => {
 assert.equal([...mock.decoded].filter(p=>p.startsWith('assets/audio/new/')).length,24);
 const moves=[...mock.decoded].filter(p=>p.startsWith('assets/audio/voices/')).sort();
 const expected=[
   'announcer/lucky-attack','announcer/uli-attack','announcer/uli-special',
   'announcer/marco-attack','announcer/marco-special',
   'play/lucky-special','play/bibi-attack','play/bibi-special'
 ].map(path=>'assets/audio/voices/'+path+'.wav').sort();
 assert.deepEqual(moves,expected,'Load exactly five announcer lines, both original Bibini clips and the bass');
 for(const [id,times] of Object.entries({lucky:[2.247,1.48],uli:[2.24,2.197],marco:[2.189,2.194],bibi:[.698,.993]})) {
   for(const [i,event] of ['attack','special'].entries()) {
     assert(Math.abs(Tunes.duration(id,event)-times[i])<.0011,id+' '+event+' duration');
   }
 }
 console.log('PASS Default Web Audio voice selection and all eight durations');
 const tick=(n=1)=>{for(let i=0;i<n;i++){SoundStage.tick(1/60);Night.clockStep(1/60);State.runTime+=1/60;Tunes.update();}};
 const stems=()=>[...mock.stems.keys()].sort();
 const play=(name)=>mock.played.filter(v=>v===name).length;
 const only=['roxy-singer','roxy-sax','roxy-guitar','roxy-bass','roxy-drums'].sort();
 tick(20); assert.deepEqual(stems(),only);
 assert(Math.abs(SoundStage.roxyBeat()-20/24)<.001);
 assert.equal(SoundStage.backing(),0);
 console.log('PASS Band active',stems(),SoundStage.roxyBeat());
 const rocker=State.entities.find(e=>e.kind==='rocker'&&e.variant===1);
 rocker.alive=false;
 tick();assert.equal(stems().length,4);assert(!mock.stems.has('roxy-guitar'));
 State.mode='PAUSE';tick(40);
 assert.equal(stems().length,0);assert.equal(SoundStage.backing(),1);
 State.mode='PLAY';tick(1);
 assert.equal(stems().length,4);assert(!mock.stems.has('roxy-guitar'));
 let positions=[...mock.stems.values()];
 assert(positions.every(pos=>pos===positions[0] && pos>.3));
 console.log('PASS Music pause/resume with missing player',positions);
 Night.gain(100);tick(2);
 assert(mock.stems.has('neonsturm'));
 assert.equal(play('rage'),1);
 console.log('PASS Neon override and announcer');
 tick(45);State.level.route.active=0;tick(20);
 assert.deepEqual(stems(),['neonsturm']);
 tick(450);assert.equal(SoundStage.backing(),1);
 assert(!mock.stems.has('neonsturm'));
 console.log('PASS Backing restoration');
 for(let i=0;i<61;i++){Tunes.play('lucky','attack',1,2);tick(10)}
 assert.equal(play('lucky-attack'),2);
 console.log('PASS Repeated attack 61 calls over 10s triggers',play('lucky-attack'),'voice plays');
 State.combo=5;SoundStage.cue('combo');tick(120);
 assert(play('laugh')===1);
 State.combo=9;SoundStage.cue('combo');tick(120);assert(play('combo9')===1);
 tick(180);SoundStage.cue('perfect');tick(15);assert(play('perfect-lucky')===1);
 tick(300);SoundStage.cue('low');tick(3);assert(play('low')===1);
 tick(300);SoundStage.cue('kebab');tick(20);assert(play('kebab')===1);
 State.mode='CLEAR';SoundStage.cue('victory');tick(25);assert(play('victory-lucky')===1);
 SoundStage.toggleExtras();
 tick(180); SoundStage.cue('victory'); tick(60);
 assert.equal(play('victory-lucky'),1,'Extra Voices off must silence new dialogue');
 State.mode='PLAY';Tunes.play('lucky','attack',1,2);tick(2);
 assert.equal(play('lucky-attack'),3,'Originals still play with Extra Voices off');
 console.log('PASS Context, combo, victory and independent voice switch');
})();

// Rail ambience is independent of the music and follows the SFX control.
(() => {
  const s=Train.start(true), ac=AudioFX.ensure();
  const factory=ac.createBufferSource;
  let starts=0,stops=0;
  ac.createBufferSource=function(){
    const src=factory.call(ac);
    const play=src.start, stop=src.stop;
    src.start=(...args)=>{if(src.loop)starts++;play(...args);};
    src.stop=(...args)=>{if(src.loop)stops++;stop(...args);};
    return src;
  };
  const level=AudioFX.getLevel();
  try {
    RailAudio.tick();
    assert.equal(starts,0,'Stationary train is quiet');
    s.speed=180;
    RailAudio.tick();RailAudio.tick();
    assert.equal(starts,1,'Single wheel loop');
    for(const cue of ['station','depart','inspection','shove','fall','jump','brake','arrival']){
      const before=mock.soundCount;
      RailAudio.cue(cue);
      assert(mock.soundCount>before,cue+' should produce a sound');
    }
    State.mode='PAUSE';RailAudio.tick();assert.equal(stops,1);
    State.mode='PLAY';RailAudio.tick();assert.equal(starts,2);
    AudioFX.setLevel(0);RailAudio.tick();assert.equal(stops,2);
    const silent=mock.soundCount;
    RailAudio.cue('arrival');assert.equal(mock.soundCount,silent);
    AudioFX.setLevel(level);RailAudio.tick();assert.equal(starts,3);
    s.speed=0;RailAudio.tick();assert.equal(stops,3);
    console.log('PASS Train departure, warnings, arrival, wheel loop, pause, SFX slider and silence');
  } finally {
    RailAudio.reset();
    ac.createBufferSource=factory;
    AudioFX.setLevel(level);
  }
})();
