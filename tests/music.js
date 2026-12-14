(() => {
  const press = key => { mock.key(key); mock.frames(); mock.key(key,false); mock.frames(); };
  const saved = () => localStorage.getItem('langstrasse-bordello.streetTrack');
  const playing = () => mock.tracks.filter(a=>!a.paused && !a.src.includes('/voices/'));
  const lengths = {'betonriff.wav':24*240/108, 'nachtzug.wav':36*240/184, 'neonsturm.wav':32*240/150,
    'gleis31.wav':32*240/152, 'kreis4.wav':32*240/128, 'vollgas.wav':36*240/168};
  function expectTrack(file) {
    const tracks=playing();
    assert.equal(tracks.length,1,'Only one soundtrack may play');
    assert.equal(tracks[0].src.split(/[?#]/)[0],'assets/audio/'+file);
    assert(tracks[0].loop);
    if (lengths[file]) assert(Math.abs(tracks[0].duration-lengths[file])<.00004,'Full bars in '+file);
  }
  function openPicker() {
    press('t');
    assert.equal(State.mode,'JUKEBOX');
    assert.equal(playing().length,0);
  }

  const order=['gleis31','kreis4','vollgas','betonriff','nachtzug','neonsturm'];
  Crew.open();
  expectTrack('kreis4.wav');
  assert.equal(Music.savedTitle(),'Kreis 4');
  press('escape');
  openPicker();
  assert.equal(Music.pickerState().index,1);
  assert.deepEqual(Music.pickerState().tracks.map(track=>track.id),order);
  for (const [i,id] of order.entries()) {
    press(String(i+1)); expectTrack(id+'.wav');
  }
  press('6'); assert.equal(playing().length,0);
  press(' '); expectTrack('neonsturm.wav');
  press('arrowdown'); expectTrack('gleis31.wav');
  press('arrowup'); expectTrack('neonsturm.wav');
  press('m'); assert(Music.isMuted());
  press('m'); assert(!Music.isMuted());
  press('escape'); assert.equal(State.mode,'TITLE'); assert(!saved());

  press('enter');
  openPicker();
  press('5'); press('enter');
  assert.equal(State.mode,'SELECT'); assert.equal(saved(),'nachtzug');
  press('enter'); press('enter');
  assert.equal(State.mode,'PLAY'); expectTrack('nachtzug.wav');
  press('escape');
  openPicker();
  press('3'); press('escape');
  assert.equal(State.mode,'PAUSE'); assert.equal(playing().length,0);
  assert.equal(saved(),'nachtzug');
  press('escape'); expectTrack('nachtzug.wav');
  press('escape'); press('r'); expectTrack('nachtzug.wav');
  openPicker();
  press('0');
  assert.equal(State.mode,'SELECT'); assert.equal(saved(),'original');
  expectTrack('stage-1-superhero-cc0.ogg');
  startMission(0); spawnBoss(0); mock.frames(2);
  expectTrack('nachtzug.wav');
  const fight=playing()[0];
  fight.currentTime=60/184;
  assert(Math.abs(Music.clubBeat()-1)<.001);
  press('escape'); openPicker();
  press('2'); press('enter');
  assert.equal(State.mode,'PAUSE'); assert.equal(playing().length,0);
  assert(!saved()); assert.equal(Music.savedTitle(),'Kreis 4');
  press('escape'); expectTrack('nachtzug.wav');
  assert.equal(playing()[0],fight); assert.equal(fight.currentTime,60/184);
  press('escape'); press('r'); expectTrack('kreis4.wav');
  console.log('PASS Six soundtrack previews, mute, cancel, save, pause, resume and original');

  const tap = (x,y) => {
    canvas.dispatchEvent({type:'pointerdown',clientX:x*canvas.width/W,clientY:y*canvas.height/H});
    mock.frames(2);
  };
  openPicker();
  for (const [i,id] of order.entries()) {
    tap(250,19+i*31); expectTrack(id+'.wav');
    assert(!saved(),'A preview cannot change the saved track');
  }
  press('escape'); expectTrack('kreis4.wav');
  openPicker();
  tap(250,112); tap(290,206);
  assert.equal(saved(),'betonriff'); expectTrack('betonriff.wav');
  openPicker();
  assert.equal(Music.pickerState().index,3);
  press('escape'); expectTrack('betonriff.wav');
  startMission(0); spawnBoss(0); mock.frames(2);
  expectTrack('nachtzug.wav');
  press('escape'); press('r'); expectTrack('betonriff.wav');
  openPicker(); tap(250,50); press('enter');
  expectTrack('kreis4.wav'); assert(!saved());
  console.log('PASS Six touch targets, Kreis 4 default, saved street choice and fixed boss music');
})();
