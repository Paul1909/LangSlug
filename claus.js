// House of Klaus, the last stop before the train ride. The guards are ordinary enemy
// entities so every player's attacks can hit them, even during a throw.
const Claus = (() => {
  const sheet = new Image();
  sheet.src = 'assets/claus-sprites.webp';
  // Source rectangle, logical width and height, distance from left edge to feet.
  const poses = [
    [188, 67, 186, 420, 22, 49, 11],
    [621, 40, 288, 448, 34, 52, 17],
    [1031, 101, 386, 386, 46, 46, 31],
    [124, 572, 275, 425, 26, 40, 13],
    [592, 573, 293, 424, 28, 40, 14],
    [1015, 594, 469, 402, 47, 40, 29]
  ];
  const active = () => !!State.boss?.club;
  const center = actor => actor.x + actor.w / 2;
  const floor = () => State.level.length - W;
  const waves = [1, 2, 2];
  const flightTime = 0.73;
  const leapTime = 0.54;
  const liftTime = phase => phase === 3 ? 0.42 : 0.58;
  const slamRadius = 18;
  const beatSeconds = 60/184; // Nachtzug
  const laserWarning = 3*beatSeconds, jumpCue = 1.5*beatSeconds, pulseTime = 0.16;
  const beamHeight = 8;

  function camera() {
    State.camX = floor();
    const p = State.player;
    // Keep enough room between the two sprites for short-range shots.
    const limit = State.boss.x - p.w - 6;
    p.x = clamp(p.x, State.camX + 6, limit);
  }

  function spawn() {
    const hp = Math.round(45 * difficultyConfig().bossHp);
    State.boss = {
      type:'boss', id:0, club:true, name:'KLAUS', alive:true, x:State.level.length-61,
      y:GROUND_BASE-48, w:20, h:48, hp, maxHp:hp, t:0, facing:-1, phase:1,
      intro:0.7, protected:true, remaining:waves[0], lift:0, toss:0, hurtT:0,
      laserIn:0, pulse:0, dodgeBonus:false
    };
    State.checkpointX = floor() + 42;
    // Enter the club on the left after crossing its exterior threshold.
    const player=State.player;
    player.x=State.checkpointX;
    player.y=GROUND_BASE-player.h;
    player.vx=player.vy=0;
    player.onGround=true;
    State.level.spawnIndex = State.level.spawns.length;
    State.level.solids = State.level.solids.filter(s => s.type === 'ground');
    State.level.decors = [];
    State.entities = State.entities.filter(e => e.type === 'pickup' && e.x >= floor());
    State.bullets = [];
    State.particles = [];
    State.floats = [];
    State.flags.heli = 0;
    State.bannerTimer = 0;
    State.captionQueue.length = 0;
    camera();
    caption('Beat my guards first. Then face me!', 'KLAUS', 1.8);
  }

  function damage(amount) {
    const b = State.boss;
    if (!b.alive || b.protected || !(amount > 0)) return;
    // Stop at a phase boundary, including when a special hits several times.
    const threshold = Math.round(b.maxHp * (waves.length-b.phase) / waves.length);
    b.hp = Math.max(threshold, b.hp - amount);
    b.hurtT = 0.12;
    impactBurst(center(b), b.y+18, 0.85, '#ffd976');
    State.shake = 2;
    if (b.hp > threshold) return;
    if (b.hp > 0) {
      b.phase++;
      b.remaining = waves[b.phase-1];
      b.protected = true;
      b.intro = 0.35;
      // Line up the first pulse with the first landing, so a single jump
      // evades both. Use game time after arming, even with audio disabled.
      b.laserIn = (5 - Music.clubBeat()%1)*beatSeconds;
      b.dodgeBonus = false;
      if (b.phase===3) {
        // The gold crown rises and the mirror ball starts a second pattern.
        b.name='KLAUS UNLEASHED';
        b.enraged=true;
        b.w=26; b.h=62; b.x-=3; b.y=GROUND_BASE-b.h;
        b.spotIn=b.laserIn+4*beatSeconds;
        b.flare=0;
        State.shake=4;
        State.hudBanner=b.name; State.bannerTimer=1.2;
        burst(center(b),b.y+18,18,'#fc53ab');
        AudioFX.heavy();
        caption('Stay out of the pink spotlight!', 'KLAUS', 2.6);
      } else caption('Hopp, nähmed en under d’Ärm!', 'KLAUS', 1.5);
      return;
    }
    b.alive = false;
    b.laserIn = b.pulse = 0;
    b.deathTimer = b.deathDuration = 1.6;
    State.kills++;
    registerKillScore(GDD.scoring.miniboss, b.x, b.y);
    for (const color of ['#fff093', '#ff5899', '#57e8ff']) burst(center(b), b.y+8, 12, color);
    AudioFX.land();
    caption('Guet, dänn gaht die Rundi uf mich!', 'KLAUS', b.deathDuration);
  }

  // The held and released sprites share an anchor, so the guard leaves
  // Klaus's hands at exactly the position and angle used in the final lift.
  function guardAtHands(b) {
    const windup = b.lift/liftTime(b.phase);
    return {
      type:'enemy', kind:'bodyguard', alive:true, facing:-1, w:22, h:39,
      x:center(b)-16 + 6*windup, y:b.y-33 + 4*windup*windup,
      vx:0, vy:0, walkPhase:0, animT:0, hurtT:0, punch:0, windup:0, recovery:0
    };
  }

  function throwGuard(b) {
    const hp = Math.round((9 + b.phase*2) * difficultyConfig().enemyHp);
    const g = guardAtHands(b);
    State.entities.push({
      ...g, score:350, hp, maxHp:hp, leapIn:0,
      start:center(g), startY:g.y, landing:b.target, flight:flightTime
    });
    b.remaining--;
    b.toss = 0.35;
    AudioFX.jump();
  }

  function updateLaser(b,dt) {
    if (b.phase < 2) return;
    const before = b.laserIn;
    b.laserIn -= dt;
    b.pulse = Math.max(0,b.pulse-dt);
    if (before > laserWarning && b.laserIn <= laserWarning) AudioFX.ui();
    if (before > jumpCue && b.laserIn <= jumpCue) AudioFX.jump();
    if (b.laserIn > 0) return;
    // A single downbeat deals damage. The fading afterglow is safe to land in.
    b.laserIn += (b.phase===2 ? 12 : 8)*beatSeconds;
    b.pulse = pulseTime;
    AudioFX.heavy();
    const p = State.player;
    if (p.y+p.h > GROUND_BASE-beamHeight) damagePlayer(1);
    else if (p.alive) {
      Night.dodge(b,p);
      if (!b.dodgeBonus) {
        b.dodgeBonus = true; // once per round
        addScore(250,center(p)-10,p.y-13);
        AudioFX.pickup();
      }
    }
  }

  const spotRadius=17, spotWarning=2.6*beatSeconds;
  function spotlight(b,dt) {
    if (!b.enraged) return;
    const p=State.player;
    b.flare=Math.max(0,b.flare-dt);
    b.spotIn-=dt;
    // The cone locks to a single spot in the *off* beat between two floor
    // sweeps. The player has time to land and step out in either direction.
    if (b.spotIn<=spotWarning && b.mark==null) {
      b.mark=center(p);
      AudioFX.ui();
    }
    if (b.spotIn>0) return;
    b.spotIn+=8*beatSeconds;
    b.flare=.17;
    b.lastMark=b.mark;
    b.mark=null;
    const dist=Math.abs(center(p)-b.lastMark);
    if (dist<=spotRadius) damagePlayer(1);
    else if (dist<spotRadius+12) Night.dodge(b,p);
    burst(b.lastMark,GROUND_BASE,12,'#ff66c4');
    AudioFX.heavy();
  }

  function update(dt) {
    const b = State.boss;
    b.t += dt;
    if (!b.alive) {
      if (b.deathTimer != null && (b.deathTimer-=dt) <= 0) {
        b.deathTimer = null;
        if (State.mode === 'PLAY') Train.start();
      }
      return;
    }
    updateLaser(b,dt);
    spotlight(b,dt);
    b.hurtT = Math.max(0, b.hurtT-dt);
    b.intro = Math.max(0, b.intro-dt);
    b.toss = Math.max(0, b.toss-dt);
    if (b.intro || b.toss || !b.protected) return;
    if (b.remaining > 0) {
      if (!b.lift) {
        b.lift = liftTime(b.phase);
        // Mark the landing spot before the throw. The second guard aims for
        // the other side of the player, leaving a gap to jump through.
        const side = b.remaining === waves[b.phase-1] ? 1 : -1;
        const offset = b.phase === 1 ? 38 : b.phase === 2 ? side*26 : side*11;
        b.target = clamp(center(State.player)+offset, floor()+18, b.x-21);
      }
      b.lift = Math.max(0, b.lift-dt);
      if (!b.lift) throwGuard(b);
    } else if (!State.entities.some(e => e.kind === 'bodyguard' && e.alive)) {
      b.protected = false;
      AudioFX.ui();
      floatText(b.x-8, b.y-7, 'ATTACK', '#a1ffd5');
      burst(center(b), b.y+19, 7, '#ffd586');
    }
  }

  function updateGuard(g, dt) {
    const p = State.player;
    const dx = center(p)-center(g);
    if (g.flight > 0) {
      g.flight = Math.max(0, g.flight-dt);
      const t = 1-g.flight/(g.leap ? leapTime : flightTime);
      g.x = g.start + (g.landing-g.start)*t - g.w/2;
      // Constant acceleration, with the midpoint 40px above a straight toss.
      g.y = g.startY + (GROUND_BASE-g.h-g.startY)*t - 160*t*(1-t);
      if (!g.flight) {
        g.leap = false;
        g.recovery = g.slam = 0.18;
        if (Math.abs(center(p)-g.landing) <= slamRadius) {
          g.evaded=false;
          Fights.contact(g,p,GROUND_BASE-8);
        }
        impactBurst(g.landing, GROUND_BASE-2, 0.65, '#ffc871');
        State.shake = Math.max(State.shake, 1.8);
        AudioFX.land();
      }
      return;
    }
    if (g.slam>0) g.slam = Math.max(0, g.slam-dt);
    g.punch = Math.max(0, g.punch-dt);
    g.recovery = Math.max(0, g.recovery-dt);
    const clubGuard = g.kind==='bodyguard' && active();
    if (clubGuard) g.leapIn = Math.max(0,g.leapIn-dt);
    if (g.recovery) return;
    if (g.windup > 0) {
      g.windup = Math.max(0, g.windup-dt);
      if (!g.windup) {
        if (g.leap) {
          g.start = center(g);
          g.startY = g.y;
          g.flight = leapTime;
          g.leapIn = 1.4*difficultyConfig().fireDelay;
          AudioFX.jump();
          return;
        }
        g.punch = 0.19;
        g.recovery = 0.75*difficultyConfig().fireDelay;
        // Commit to the direction shown during the wind-up. Duck or jump to dodge.
        if (dx*g.facing >= -4 && dx*g.facing < 32) {
          g.evaded=false;
          Fights.contact(g,p,GROUND_BASE-22,GROUND_BASE-29);
        }
      }
      return;
    }
    g.facing = dx < 0 ? -1 : 1;
    if (clubGuard && !g.leapIn && Math.abs(dx) > 23) {
      // Vault over a stationary player. Commit to a marked spot before
      // takeoff, so stepping back, jumping or shooting in flight all work.
      g.vx = 0;
      g.leap = true;
      g.windup = .24*difficultyConfig().fireDelay;
      const reach = Math.min(125,Math.abs(dx)+12);
      g.landing = clamp(center(g)+reach*g.facing, floor()+18, State.boss.x-21);
    } else if (Math.abs(dx) <= 23) {
      g.vx = 0;
      g.windup = 0.32*difficultyConfig().fireDelay;
    } else {
      g.vx = g.facing*73*difficultyConfig().enemySpeed;
      g.x += g.vx*dt;
      g.walkPhase += dt*8;
    }
  }

  // All scenery uses the same logical pixels as the fighters and collision map.
  function rect(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function path(points,color,width=1) {
    ctx.beginPath();
    ctx.moveTo(points[0],points[1]);
    for (let i=2; i<points.length; i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function glow(x,y,r,rgb,alpha) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0, 'rgba('+rgb+','+alpha+')');
    gradient.addColorStop(1, 'rgba('+rgb+',0)');
    rect(x-r,y-r,2*r,2*r,gradient);
  }

  // Extend the two emitters under the mirror ball across the velvet.
  // Time the sweep to eight beats of Nachtzug, including after a pause.
  function lasers(beat, kick, phase) {
    const cycle = beat*Math.PI/4;
    for (let side=0; side<2; side++) {
      const x = side ? 174 : 210;
      const y = 86;
      const edge = side ? -6 : W+6;
      const rgb = '67,255,99';
      const level = 0.65 + kick*0.18;
      const sweep = Math.sin(cycle+side*1.4);
      const middle = 95 + sweep*30;
      const spread = 17 + (phase-1)*5 + 8*Math.cos(cycle*2);
      const haze = ctx.createLinearGradient(x,y,edge,y);
      haze.addColorStop(0,'rgba('+rgb+','+(0.18*level)+')');
      haze.addColorStop(1,'rgba('+rgb+',0)');
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(edge,middle-spread);
      ctx.lineTo(edge,middle+spread);
      ctx.fillStyle=haze;
      ctx.fill();
      const beam = ctx.createLinearGradient(x,y,edge,y);
      beam.addColorStop(0,'rgba('+rgb+','+(0.77*level)+')');
      beam.addColorStop(1,'rgba('+rgb+',0.025)');
      for (let i=-1;i<=1;i++) {
        path([x,y,edge,middle+spread*i],beam,0.65);
      }
      glow(x,y,13,rgb,0.35+kick*0.15);
      rect(x-1,y-1,2,2,'#fff5d8');
    }
  }

  // The fixed mirror-ball lights focus on the two footlights. Amber dots
  // preview the hazard at its actual height before the green flash.
  function danceFloor(b) {
    if (!b.laserIn || (!b.pulse && b.laserIn > laserWarning)) return;
    const flash = b.pulse/pulseTime;
    const charge = flash ? 1 : 1-b.laserIn/laserWarning;
    const cue = b.laserIn <= jumpCue;
    const color = flash ? '#73ffba' : cue ? '#fff293' : '#ffa735';
    const y = GROUND_BASE-beamHeight;
    ctx.save();
    ctx.globalAlpha = flash || .6+charge*.4;
    for (const dir of [-1,1]) {
      const x = W/2+dir*(W/2-6);
      const lamp = W/2+dir*18;
      path([lamp,86,x,y],color,flash ? 1.6 : .65);
      glow(x,y,12+charge*14,flash ? '55,255,191' : '255,105,33',.72);
      rect(x-3,y-4,6,8,'#21112d');
      rect(x-2,y-3,4,6,color);
      rect(x-1,y-1,2,2,'#fff');
    }
    if (flash) {
      rect(6,y-5,W-12,11,'#41ffc147');
      rect(6,y-2,W-12,5,'#31ff98');
      rect(6,y-1,W-12,2,'#f4fff4');
      rect(6,y+14,W-12,4,'#54ff9888');
    } else {
      for (let x=10;x<W-10;x+=8) rect(x,y,2+Math.floor(charge*5),1,color);
      // Keep the instruction below the fighters and clear of the captions.
      const mid = W/2;
      rect(mid-32,182,64,14,'#140819ed');
      rect(mid-32,195,Math.ceil(64*charge),1,color);
      drawPixelText(cue ? 'JUMP!' : 'LASER',mid,185,{color,align:'center'});
      for (const dir of [-1,1]) {
        const x = mid + dir*24;
        if (cue) path([x-3,190,x,186,x+3,190],color,2);
        else rect(x-1,187,2,3,color);
      }
    }
    ctx.restore();
  }

  // Tiny flecks of reflected light move independently of the bass pulse.
  function reflections(beat, kick) {
    const a = beat*Math.PI/4;
    // Tiles on the disco ball and reflections on the polished dance floor.
    for (let i=0;i<4;i++) {
      const angle = a*2 + i*Math.PI/2;
      const glint = Math.max(0,Math.cos(angle));
      if (!glint) continue;
      const x = 192 + Math.sin(angle)*16;
      const y = 57 + i*6;
      const size = Math.ceil((2+kick)*glint);
      glow(x,y,10,'255,162,240',glint*0.51);
      rect(x-size,y,size*2+1,1,'#fff7eef5');
      rect(x,y-size,1,size*2+1,'#fff7eef5');
    }
    for (let i=0; i<32; i++) {
      const x = (i*83+beat*W/8)%W;
      const y = 65+i*17%83 + 9*Math.sin(a+i*2.6);
      const bright = Math.sin(a*2+i*1.7)>0.94;
      rect(x,y,2,1,bright?'#ffefbcac':'#ffce9048');
      if (bright) rect(x,y-1,1,3,'#fff2c997');
    }
    for (let i=0;i<20;i++) {
      const x = (i*69+beat*W/8)%W;
      const y = 182+(i*13)%42;
      rect(x,y,4+i%6,1,x<W/2?'#7affaf32':'#ff709237');
    }
    for (const x of [34,350]) {
      glow(x,x===34?118:109,41,'255,108,52',0.1+kick*0.1);
      glow(x,199,43,'255,57,38',0.08+kick*0.08);
    }
    glow(196,202,48,'255,28,56',0.1+kick*0.12);
  }

  // The three segments are also the HP thresholds for each round.
  function bossMeter(b) {
    const x=W-82, y=27;
    const color=b.protected?'#ffc767':'#8fffdc';
    const label=!b.alive ? 'K.O.' : b.protected ? b.phase+'/'+waves.length : 'ATTACK';
    rect(x,y,82,20,'#0c0512e5');
    rect(x,y,2,20,color);
    drawPixelText('KLAUS',x+6,y+3,{color:'#fff1d4'});
    drawPixelText(label,W-6,y+3,{color,align:'right'});
    if (b.protected) {
      rect(W-35,y+5,7,5,color);
      path([W-33.5,y+5,W-33.5,y+2.5,W-29.5,y+2.5,W-29.5,y+5],color);
      rect(W-32,y+6,1,2,'#461a27');
    }
    const bar=Math.ceil(69*b.hp/b.maxHp);
    rect(x+6,y+13,69,4,'#562133');
    rect(x+6,y+13,bar,4,b.hurtT?'#fff':color);
    rect(x+6,y+13,bar,1,'#ffefc97a');
    for(let i=1;i<waves.length;i++) rect(x+5+69*i/waves.length,y+13,2,4,'#170917');
  }

  function drawClub() {
    ctx.save();
    const beat = Music.clubBeat();
    const kick = Math.pow(1-beat%1,3);
    const b = State.boss;
    rect(-6,-6,W+12,H+12,'#180913');
    Venues.drawKlaus();
    ctx.save();
    ctx.globalAlpha*=1-Smash.progress(12);
    ctx.globalCompositeOperation='lighter';
    lasers(beat,kick,b.phase);
    reflections(beat,kick);
    ctx.restore();
    const dim = ctx.createLinearGradient(0,98,0,197);
    dim.addColorStop(0,'#12030d00');
    dim.addColorStop(0.62,'#16061252');
    dim.addColorStop(1,'#12030d00');
    rect(0,98,W,99,dim);
    if (!Smash.previewing() && b.alive) {
      if (b.enraged && (b.mark!=null || b.flare)) {
        const live=b.flare>0;
        const x=(live?b.lastMark:b.mark)-State.camX;
        const charge=live?1:1-b.spotIn/spotWarning;
        const col=live?'#fff3fa':'#ff75cd';
        const y=GROUND_BASE;
        ctx.save();
        ctx.globalCompositeOperation='lighter';
        const haze=ctx.createLinearGradient(0,76,0,y);
        haze.addColorStop(0,'#f4288905');
        haze.addColorStop(1,live?'#ff8fdaaa':'#fc158c4a');
        ctx.fillStyle=haze;
        ctx.beginPath(); ctx.moveTo(W/2,78);
        ctx.lineTo(x-spotRadius,y); ctx.lineTo(x+spotRadius,y); ctx.fill();
        for (const side of [-1,1]) {
          const tip=x+side*spotRadius;
          path([W/2,78,tip,y],col,live?2:.7);
          path([tip,y-5,tip,y,tip-side*charge*spotRadius,y],col,2);
          for(let j=0;j<2;j++) {
            const arrow=x+side*(23+j*5+3*charge);
            path([arrow,y-13,arrow+side*3,y-10,arrow,y-7],col,1.6);
          }
        }
        if (live) path([W/2,78,x,y],col,5);
        glow(x,y,30,'252,34,166',.3+charge*.4);
        ctx.restore();
      }
      danceFloor(b);
      bossMeter(b);
    }
    ctx.restore();
  }

  function pose(id, x, feet, facing, angle=0, flash=false) {
    if (!sheet.complete || !sheet.naturalWidth) return;
    const [sx,sy,sw,sh,w,h,anchor] = poses[id];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(feet-h/2));
    ctx.rotate(angle);
    ctx.scale(-facing,1);
    if (flash) ctx.filter = 'brightness(2)';
    ctx.drawImage(sheet,sx,sy,sw,sh,-anchor,-h/2,w,h);
    ctx.restore();
  }

  function marker(x,t) {
    const y = GROUND_BASE;
    const radius = slamRadius;
    rect(x-radius,y-1,radius*2,3,'#8c2726');
    rect(x-radius,y,radius*2,1,'#ffb352');
    rect(x-radius,y-1,radius*2,1,'#210b16');
    for (const side of [-1,1]) {
      const tip = x+side*radius*t;
      path([tip+side*4,y-6,tip,y-3,tip+side*4,y],'#fff0a3',2);
    }
  }

  function guardSprite(g,angle=0) {
    ctx.save();
    if (angle) {
      const cx = center(g), cy = g.y + g.h/2;
      ctx.translate(cx,cy);
      ctx.rotate(angle);
      ctx.translate(-cx,-cy);
    }
    if (!Cast.draw(g)) {
      const bob = g.vx ? Math.floor(g.walkPhase)%2 : 0;
      pose(g.punch?5:3+bob,center(g),g.y+g.h+1-bob,g.facing,0,g.hurtT>0.07);
    }
    ctx.restore();
  }

  function drawGuard(g) {
    const x = center(g);
    if (!g.alive) return guardSprite(g);
    if (g.flight>0) {
      const fraction=g.flight/(g.leap ? leapTime : flightTime);
      marker(g.landing,fraction);
      if (g.leap) {
        rect(x-8,GROUND_BASE,16,2,'#16082199');
        return guardSprite(g,g.facing*.45*(2*fraction-1));
      }
      const trail=(g.start-g.landing)*0.075;
      const y=g.y+g.h/2;
      for (let i=-1; i<=1; i++) {
        const h=y+i*6;
        path([x+10,h,x+11+trail*(i?0.7:1),h-3*Math.cos(fraction*Math.PI)],'#ffce9380');
      }
      return guardSprite(g,fraction*Math.PI*2.5);
    }
    if (g.slam>0) {
      const t=1-g.slam/0.18;
      ctx.save();
      ctx.globalAlpha=1-t*t;
      ctx.beginPath();
      ctx.ellipse(g.landing,GROUND_BASE,7+t*22,2+t*4,0,0,2*Math.PI);
      ctx.lineWidth=2;
      ctx.strokeStyle='#ffe597';
      ctx.stroke();
      ctx.restore();
    }
    if (g.leap) marker(g.landing,1);
    guardSprite(g);
    if (g.windup) drawPixelText('!',x,g.y-16,{color:'#ff9952',align:'center'});
    rect(x-10,g.y-8,20,3,'#100727');
    rect(x-9,g.y-7,Math.ceil(18*g.hp/g.maxHp),1,'#f78f77');
  }

  function drawBoss() {
    const b = State.boss;
    const x = center(b);
    if (!b.alive) {
      const t = 1-b.deathTimer/b.deathDuration;
      const fall = Math.min(1,t*2);
      pose(0,x+fall*14,GROUND_BASE+13*fall-8*Math.sin(fall*Math.PI),-1,fall*Math.PI/2);
      return;
    }
    if (b.enraged) {
      // Pixel crown, a rotating gold halo and four fans of pink neon.
      const cy=b.y+23;
      const time=b.t*4;
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      glow(x,cy,54,'245,42,108',.35);
      for(const side of [-1,1]) {
        for (let i=0;i<5;i++) {
          const reach=32+7*Math.cos(time+i*.42);
          const endX=x+side*(reach-2*i);
          const endY=cy-21+i*9+Math.sin(time*.8+i)*4;
          path([x,cy+8,x+side*20,endY+11,endX,endY,endX-6*side,endY+11],
            i%2?'#ffb66b':'#ff4687',1.3);
        }
      }
      for (let n=0;n<18;n++) {
        const a=n*Math.PI/9+time*.14;
        rect(x+Math.cos(a)*18-1,b.y+6+Math.sin(a)*18-1,2,2,n%3?'#ffb935':'#fffac9');
      }
      ctx.restore();
    }
    if (b.protected) {
      glow(x,b.y+24,41,'253,165,58',0.22);
      for (const side of [-1,1]) {
        const edge = x+side*(18+Math.sin(b.t*5));
        path([edge-5*side,b.y-1,edge,b.y+4,edge,b.y+b.h-6,edge-5*side,b.y+b.h-1],'#f3c45092',1.5);
      }
    }
    const bob = Math.round(Math.sin(b.t*6));
    rect(x-11,GROUND_BASE,22,2,'#13081594');
    if (b.enraged) {
      ctx.save();
      ctx.translate(x,GROUND_BASE+bob);
      ctx.scale(1.28,1.28);
      pose(b.lift?1:b.toss?2:0,0,0,-1,0,b.hurtT>0.08);
      ctx.restore();
      if (!b.lift) {
        rect(x-8,b.y-9+bob,16,5,'#46202b');
        rect(x-7,b.y-8+bob,14,3,'#ffe485');
        for (let i=-1;i<=1;i++) {
          rect(x+i*6-1,b.y-11+bob,3,4,'#ffba39');
          rect(x+i*6-1,b.y-12+bob,2,2,'#fff6ce');
        }
      }
    } else pose(b.lift?1:b.toss?2:0,x,GROUND_BASE+bob,-1,0,b.hurtT>0.08);
    if (b.lift) {
      guardSprite({...guardAtHands(b),carried:true},Math.PI/2);
      marker(b.target,1);
    }
  }

  return {active, spawn, camera, damage, update, updateGuard, drawClub, drawBoss, drawGuard};
})();
