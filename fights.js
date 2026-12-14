// Venue combat starts when a performer or doorway entrant touches the ground.
// Targets lock at the tell, so the player can bait a rush and turn to counter.
const Fights = (() => {
  const ink = '#20132c', cream = '#fff5cf';
  const colors = {
    bouncer:['#ffac45','#ff7863','#ffdb5e'],
    rocker:['#ff749b','#70f3ef','#fecd5b','#cda2ff','#98ffae'],
    pickpocket:['#ff88ce','#ffab91','#db9bff'],
    rapper:['#5bf6ef','#ff9a4e','#dc89ff']
  };
  const color = en => colors[en.kind][en.variant];
  const center = a => a.x + a.w/2;
  const solo = en => !State.entities.some(e => e!==en && e.alive && e.arena===en.arena);
  function inside(en, x) {
    const left = en.arena*Street.block, margin = 5+en.w/2;
    return clamp(x,left+margin,left+W-margin);
  }

  function phase(en, name, duration) {
    en.action = name;
    en.elapsed = 0;
    en.duration = duration;
    en.vx = en.vy = 0;
    en.windup = name==='windup' ? duration : 0;
    if (name==='windup') en.evaded=false;
    // Keep the tucked shoulder pose during a charge or dive.
    en.slam = en.kind==='bouncer' && (name==='dash' || name==='leap') ? duration : 0;
  }
  // Only a near miss in the active strike lane counts. A jab combo and a
  // sustained dash are each one chance, regardless of frame count.
  function contact(en,p,top,bottom=top) {
    if (!p.alive || p.invuln>0) return false;
    if (p.y<top && p.y+p.h>bottom) {
      damagePlayer(1);
      return true;
    }
    if (!en.evaded && (p.crouch || !p.onGround)) {
      en.evaded=true;
      Night.dodge(en,p);
    }
    return false;
  }
  // The bouncer flings the player towards the nearest piece of furniture.
  // The impact is visual only. It must never trigger scenery destruction.
  function toss(en,p) {
    if (!p.alive) return;
    const dir=Math.sign(center(p)-center(en))||en.facing;
    const edge=en.arena*Street.block+(dir>0 ? W-10 : 10);
    const start=center(p);
    const prop=State.level.smash.props.find(o=>o.page===4 && o.hp>0 &&
      (center(o)-start)*dir>8 && Math.abs(center(o)-start)<=110);
    const end=prop ? center(prop) : start+dir*Math.min(78,Math.abs(edge-start));
    p.flung={start,end,time:0};
    p.vy=-2.15;
    p.onGround=false;
    p._jumpBuffer=0;
    floatText(start-18,p.y-11,'OUT!',color(en));
  }
  function tossTick(p,dt) {
    const flight=p.flung;
    if (!flight) return;
    flight.time+=dt;
    const t=Math.min(1,flight.time/.34);
    p.x=flight.start+(flight.end-flight.start)*(2*t-t*t)-p.w/2;
    if (t<1) return;
    p.flung=null;
    impactBurst(center(p),p.y+p.h*.68,.9,'#ffad56');
    State.shake=Math.max(State.shake,3);
    AudioFX.dent();
  }
  function recover(en, cfg) {
    const rest = {bouncer:.57,rocker:.71,pickpocket:.48,rapper:.62};
    // The last rival follows up faster, but the warnings stay readable.
    phase(en,'recover',rest[en.kind]*cfg.fireDelay*(solo(en) ? .52 : 1));
  }

  function rush(en, p, cfg, move, range, warning) {
    const x = center(en), dx = center(p)-x;
    const dir = en.facing = Math.sign(dx)||en.facing;
    en.move = move;
    en.apex = 0;
    en.end = inside(en,x+dir*Math.min(range,Math.abs(dx)+38));
    phase(en,'windup',warning*cfg.fireDelay);
  }

  // Gotthard. Reach is measured from the fighter's centre and height from
  // their boots, including during the flying kick. The player can duck both
  // high attacks, jump the sweep, or step out of the locked attack lane.
  const styles = [
    {move:'jab',     pace:127, range:56,  reach:18, height:24, tell:.33, time:.42},
    {move:'sweep',   pace:168, range:76,  reach:22, height:8,  tell:.43, time:.32},
    {move:'flykick', pace:107, range:148, reach:20, height:14, tell:.39, time:.60}
  ];

  function brawl(en,p,cfg,dt) {
    const i=en.variant, style=styles[i], x=center(en), dx=center(p)-x;
    if (!en.action || en.action==='approach') {
      en.facing=Math.sign(dx)||en.facing;
      if (Math.abs(dx)>style.range) {
        en.action='approach';
        // The sweeper runs in from the far side before the third MC jumps.
        en.vx=en.facing*style.pace*cfg.enemySpeed;
        en.x=inside(en,x+en.vx*dt)-en.w/2;
        en.walkPhase+=dt*14;
        return;
      }
      en.move=style.move;
      en.target=center(p);
      en.end=inside(en,x+en.facing*Math.max(0,Math.abs(dx)-12));
      en.apex=en.move==='flykick' ? 32 : 0;
      phase(en,'windup',style.tell*cfg.fireDelay);
      return;
    }

    en.elapsed+=dt;
    const t=Math.min(1,en.elapsed/en.duration);
    if (en.action==='windup') {
      en.windup=en.duration-en.elapsed;
      if (t>=1) {
        en.start=x;
        en.onGround=!en.apex;
        phase(en,en.apex?'leap':'dash',style.time/cfg.enemySpeed);
      }
      return;
    }
    if (en.action==='recover') {
      // Leave a counter window before hopping back into guard. No immunity
      // during the hop, so airborne attacks can still catch the retreat.
      if (t>=1) {
        en.facing=Math.sign(dx)||en.facing;
        en.start=x;
        en.end=inside(en,x-en.facing*(35+10*i));
        en.apex=19+3*i;
        en.onGround=false;
        phase(en,'dodge',.38/cfg.enemySpeed);
      }
      return;
    }

    const dodge=en.action==='dodge';
    // The boxer steps in fast, then plants both feet for a second punch.
    const stride=en.apex ? t : Math.min(1,t*(en.move==='jab'?3.4:1.7));
    en.x=en.start+(en.end-en.start)*stride-en.w/2;
    en.vx=(center(en)-x)/dt;
    en.y=GROUND_BASE-en.h-4*en.apex*t*(1-t);
    en.vy=4*en.apex*(2*t-1)/en.duration;
    en.walkPhase+=dt*13;
    if (!dodge) {
      const active=en.move==='jab' ? (t>.12 && t<.40) || (t>.57 && t<.91) :
        en.move==='sweep' ? t>.25 && t<.89 : t>.39 && t<.93;
      if (active && !en.punch) AudioFX.slash();
      en.punch=active ? en.duration-en.elapsed : 0;
      const ahead=(center(p)-center(en))*en.facing;
      const hitY=en.y+en.h-style.height;
      if (active && ahead>=-4 && ahead<=style.reach+p.w/2) contact(en,p,hitY);
    }
    if (t>=1) {
      en.onGround=true;
      if (dodge) phase(en,'approach',0);
      else recover(en,cfg);
    }
  }

  // Alternate the signature with a change of side or height. The act and the
  // entrance stagger set the rhythm, so simultaneous enemies stay out of sync.
  function plan(en, p, cfg) {
    const x = center(en), goal = center(p), i = en.variant;
    en.turn = (en.turn||0)+1;
    const odd = en.turn%2;
    const dir = en.facing = Math.sign(goal-x) || en.facing;
    en.target = goal;
    en.shots = 0;
    const jump = (move, destination, height, time) => {
      en.move = move;
      en.end = inside(en,destination);
      en.apex = height;
      en.flightTime = time/cfg.enemySpeed;
      phase(en,'windup',.24*cfg.fireDelay);
    };
    switch (en.kind) {
      case 'bouncer':
        if (odd !== i%2) jump('slam',goal,49+8*i,.66+.06*i);
        else rush(en,p,cfg,'charge',203,.48);
        break;
      case 'rocker':
        // Singer dives, guitar cuts high, kick drum sends out floor pulses,
        // bass slides in low and the saxophonist plays a descending note.
        if (i===0) jump('dive',goal,64,.65);
        if (i===2) jump('drums',goal-dir*65,44,.64);
        if (i===4) jump('sax',goal-dir*90,56,.81);
        if (i===1 || i===3) {
          if (odd && Math.abs(x-goal)<162) rush(en,p,cfg,i===1?'guitar':'bass',155,.39);
          else jump('vault',goal+dir*58,54,.62);
        }
        // Put landings, slides and the sax attack on the shared quarter
        // note grid. Round up so a fast beat never eats the warning time.
        {
          const beat=SoundStage.roxyBeat();
          const flight=en.apex ? en.flightTime*(i===4 ? .34 : 1) : 0;
          const impact=beat+(en.duration+flight)/.4;
          en.duration+=(Math.ceil(impact)-impact)*.4;
          en.windup=en.duration;
        }
        break;
      case 'pickpocket':
        // Cross over, then reverse direction to snatch the wallet. The second
        // thief opens with a grab if already in range.
        en.followUp = false;
        if (odd !== i%2 || Math.abs(x-goal)>154) jump('vault',goal+dir*(32+i*10),50+6*i,.53+.06*i);
        else rush(en,p,cfg,'snatch',165,.34);
        break;
    }
  }

  // Street projectiles use the engine's collision and invulnerability rules.
  // Its velocity fields are pixels per fixed 60 Hz tick.
  function shoot(en, x, y, dx, dy, speed) {
    const scale = speed/(Math.hypot(dx,dy)||1)/60;
    fireBullet({x:x-5, y:y-5, w:10, h:10, vx:dx*scale, vy:dy*scale, kind:'riff', from:'enemy', life:3});
    const b = State.bullets[State.bullets.length-1];
    b.variant = en.variant;
    b.tint = color(en);
    b.shock = en.kind==='bouncer';
    en.punch = .15;
  }

  function takeOff(en,cfg) {
    const x = center(en);
    en.start = x;
    if (en.apex) {
      en.onGround = false;
      phase(en,'leap',en.flightTime);
      burst(x,GROUND_BASE-2,3,color(en));
    } else {
      const speed = en.move==='charge'?318:271;
      phase(en,'dash',Math.max(.13,Math.abs(en.end-x)/(speed*cfg.enemySpeed)));
      en.punch = en.duration;
      AudioFX.slash();
    }
  }

  function land(en,p,cfg) {
    const x = center(en);
    en.onGround = true;
    en.y = GROUND_BASE-en.h;
    if (en.move==='vault') {
      en.facing = Math.sign(center(p)-x)||-en.facing;
      plan(en,p,cfg);
      return;
    }
    if (en.move==='drums' || (en.move==='slam' && en.variant===2)) {
      for (const side of [-1,1]) shoot(en,x+side*13,GROUND_BASE-6,side,0,130*cfg.enemySpeed);
    }
    if (en.move==='slam' || en.move==='dive' || en.move==='drums') {
      const reach = en.move==='slam'?26:18;
      if (Math.abs(center(p)-x)<=reach && contact(en,p,GROUND_BASE-13) && en.kind==='bouncer') toss(en,p);
      en.punch = .15;
      State.shake = Math.max(State.shake,2);
      burst(x,GROUND_BASE-3,9,color(en));
      AudioFX.land();
    }
    recover(en,cfg);
  }

  function leap(en,p,cfg,t) {
    en.vy = 4*en.apex*(2*t-1)/en.duration;
    en.y = GROUND_BASE-en.h-4*en.apex*t*(1-t);
    if (en.move==='sax') {
      const x = center(en), y = en.y+11;
      en.facing = Math.sign(en.target-x)||en.facing;
      if (t>=.34 && !en.shots) {
        shoot(en,x,y,en.target-x,GROUND_BASE-12-y,150*cfg.enemySpeed);
        en.shots++;
        AudioFX.ui();
      }
    }
    if (t>=1) land(en,p,cfg);
  }

  function rob(en,p) {
    const cash = Math.min(150,State.score);
    if (cash) {
      State.score -= cash;
      en.stolen += cash;
      en.getawayHp=en.hp;
      floatText(p.x-18,p.y-14,'−'+cash+' PTS','#ff819b');
      caption('Hit the thief now for a bonus!','LAMBADA',1.5);
      burst(center(en),en.y+15,7,'#ffe263');
    } else floatText(en.x-18,en.y-10,'NO CASH!','#ffcd83');
    AudioFX.ui();
  }

  function jackpot(en) {
    if (en.arena!==4 || !en.stolen || en.action!=='escape' || en.hp>=en.getawayHp) return false;
    State.score+=en.stolen;
    en.stolen=0;
    if (!en.bounty) {
      // Once per opponent so the same thief cannot be farmed for points.
      en.bounty=true;
      addScore(500,center(en),en.y-22);
      floatText(center(en)-26,en.y-32,'JACKPOT!',cream);
      burst(center(en),en.y,17,'#ffe263');
    } else floatText(en.x-12,en.y-20,'GOT IT BACK!',cream);
    AudioFX.pickup();
    return true;
  }

  function dash(en,p,cfg,t) {
    const dx = (center(p)-center(en))*en.facing;
    const high = en.move==='guitar', low = en.move==='bass';
    const hitY = GROUND_BASE-(high ? 24 : low ? 8 : 16);
    const reach = high || low ? 32 : 19;
    if (dx>=-6 && dx<=reach && contact(en,p,hitY)) {
      if (en.kind==='bouncer') toss(en,p);
      if (en.move==='snatch') {
        rob(en,p);
        // An exposed getaway gives the player time to win back the money.
        en.facing = Math.sign(en.arena*Street.block+W/2-center(en))||en.facing;
        phase(en,'escape',.88);
        return;
      }
    }
    if (t<1) return;
    if (en.move==='snatch' && !en.followUp && solo(en)) {
      // A missed grab becomes a quick return pass. Still jumpable on reaction.
      en.followUp = true;
      rush(en,p,cfg,'snatch',114,.29);
    } else recover(en,cfg);
  }

  function update(en,p,dt) {
    if (!p || !p.alive) return;
    const cfg = difficultyConfig();
    if (en.kind==='rapper') return brawl(en,p,cfg,dt);
    en.punch = Math.max(0,en.punch-dt);
    if (!en.action) plan(en,p,cfg);
    en.elapsed += dt;
    const t = Math.min(1,en.elapsed/en.duration);
    switch (en.action) {
      case 'windup':
        en.windup = en.duration-en.elapsed;
        if (t>=1) takeOff(en,cfg);
        break;
      case 'leap':
      case 'dash':
        en.vx = (en.end-en.start)/en.duration;
        en.x = en.start + (en.end-en.start)*t - en.w/2;
        en.walkPhase += dt*13;
        if (en.action==='leap') leap(en,p,cfg,t);
        else dash(en,p,cfg,t);
        break;
      case 'escape':
        if (jackpot(en)) {
          phase(en,'recover',.5);
          break;
        }
        en.vx = en.facing*147*cfg.enemySpeed;
        en.x = inside(en,center(en)+en.vx*dt)-en.w/2;
        en.walkPhase += dt*16;
        if (t>=1) plan(en,p,cfg);
        break;
      case 'recover':
        if (t>=1) plan(en,p,cfg);
        break;
    }
  }

  function box(x,y,w,h,c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function draw(en) {
    if (!en.alive || !en.action) return;
    const x = center(en), floor = GROUND_BASE, dir = en.facing;
    const c = color(en);
    const wind = en.action==='windup', jump = en.action==='leap';
    if (en.action==='escape' && en.stolen) {
      // Amber ring and a draining time bar follow the stolen purse.
      box(x-11,en.y-12,22,4,ink);
      box(x-10,en.y-11,Math.ceil(20*(1-en.elapsed/en.duration)),2,'#ffcf49');
      box(x-5,en.y-23,11,10,ink);
      box(x-4,en.y-22,9,8,'#ffb329');box(x+1,en.y-20,4,4,'#914028');
      box(x+2,en.y-19,1,1,cream);
    }
    if (en.kind==='rapper' && en.action==='approach') {
      const bx=x+dir*10;
      box(bx,en.y+8,2,16,'#91ecff');
      box(bx-dir*4,en.y+6,5,2,cream);
      box(bx-dir*4,en.y+24,5,2,'#91ecff');
    }
    if (en.kind==='rocker' && wind) {
      const t=SoundStage.roxyBeat()%1;
      box(x-8,en.y-9,16,3,ink);
      box(x-7,en.y-8,Math.ceil(14*(1-t)),1,c);
    }
    if (wind && !en.apex) {
      // Three high/low chevrons sit in the lane that will be hit.
      const high = en.move==='guitar'||en.move==='jab';
      const low = en.move==='bass'||en.move==='sweep';
      const y = floor-(high?24:low?8:16);
      for (let i=0;i<3;i++) {
        const lead = x+dir*(18+i*7);
        for(let j=-2;j<=2;j++) box(lead-dir*Math.abs(j),y+j,2,1,i===Math.floor(en.elapsed*9)%3?cream:c);
      }
    } else if ((wind || jump) && en.apex) {
      const aim = en.move==='flykick'||en.move==='sax';
      const target = aim ? en.target : en.end;
      const radius = en.move==='slam'?26:en.move==='vault'?9:18;
      const glow = jump && en.elapsed>.7*en.duration ? cream : c;
      for (const side of [-1,1]) {
        const edge = target+side*radius;
        box(edge-2,floor-4,4,5,ink);
        box(edge-1,floor-3,2,3,glow);
        box(edge-(side>0?7:0),floor-1,8,2,glow);
      }
      if (aim) box(target-2,floor-3,5,2,glow);
    } else if (en.action==='dash' || en.action==='escape') {
      for (let i=0;i<3;i++) {
        const w = [9,16,6][i];
        box(x-dir*15-(dir>0?w:0),floor-20+i*7,w,1,c);
      }
    }
  }

  function drawBullet(b) {
    const x = Math.round(b.x), y = Math.round(b.y);
    if (b.kind==='riff' && b.shock) {
      // The heavy bouncer kicks up two low waves of pavement on landing.
      const dir = Math.sign(b.vx);
      box(x-3,y+8,15,3,ink);
      for (let i=0;i<4;i++) {
        const h = [3,7,10,5][i], edge = x+4+dir*(4-i*3);
        box(edge-1,y+9-h,5,h+1,ink);
        box(edge,y+10-h,3,h,b.tint);
        box(edge,y+10-h,2,3,cream);
      }
    } else if (b.kind==='riff') {
      box(x-1,y+4,8,7,ink);
      box(x+3,y-1,5,9,ink);
      box(x+4,y-1,7,5,ink);
      box(x,y+5,6,5,b.tint);
      box(x+4,y,2,7,b.tint);
      box(x+6,y,4,3,b.tint);
      box(x+1,y+6,3,2,cream);
    } else return false;
    return true;
  }

  return {update, draw, drawBullet, contact, tossTick, jackpot, bandColor:i=>colors.rocker[i]};
})();
