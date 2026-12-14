// Bus 31 → Olé → Gonzo → Roxy → Lambada → Gotthard → House of Klaus.
const Street = (() => {
  const block = 768;
  const barDoor = block + 192;
  const fights = {
    2: {kind:'bouncer', hp:[9,10,12], w:22, h:39, score:350, name:'GONZO', line:'Jump over the bouncers’ charges!'},
    3: {kind:'rocker', hp:[6,7,8,8,9], w:18, h:32, score:300, name:'ROXY', line:'Knock out all five to silence the band!'},
    4: {kind:'pickpocket', hp:[10,12,14], w:16, h:28, score:250, name:'LAMBADA', line:'Watch your wallet!'},
    [Roadblock.stop]: {kind:'police', hp:[7,8,10,12], w:16, h:34, score:275, name:'VIADUKT', line:'Wreck the car to stun the cops!'},
    5: {kind:'rapper', hp:[14,16,18], w:18, h:32, score:325, name:'GOTTHARD', line:'Three rounds. One opponent at a time.'}
  };
  const regulars = {
    thug:       {w:18,h:32,hp:4,score:200},
    police:     {w:16,h:34,hp:4,score:275},
    pickpocket: {w:16,h:28,hp:2,score:250}
  };

  // Positions on each stretch of street are relative to its left edge.
  // The third value chooses an outfit. The optional fourth value is a
  // doorway [sill, width, landing offset, light colour].
  const crossings = [
    [['pickpocket',295,0]], // Döner, behind the scooter
    [['police',128,0]], // Wäscherei
    [['pickpocket',97,1], ['police',190,0], ['thug',303,3,[162,65,-36,'#ff5fe5']]],
    [['thug',97,1], ['pickpocket',195,2,[164,59,44,'#ff9f44']], ['police',324,0]],
    [], // The four officers at the Viadukt deploy as one squad.
    [['pickpocket',80,2], ['thug',192,3,[164,43,-36,'#ff4466']], ['police',347,0]]
  ];

  function buildMission() {
    const length = 6*block + W;
    const solids = [solidRect(0, GROUND_BASE, length+W, 64)];
    const spawns = [];
    // Door centre is 244 px from the left edge of the final building.
    const triggers = [{type:'boss', x:6*block+252, done:false}];
    const pickup = (kind, x) => spawns.push({type:'pickup', kind, x, y:GROUND_BASE-20});
    function patrol(section,kind,x,variant,door) {
      const {w,h}=regulars[kind];
      const def={type:'patrol',kind,section,variant,x:x-w/2,y:GROUND_BASE-h};
      if (door) {
        const [sill,width,offset,tint]=door;
        def.porch={sill,width,top:sill-55,offset,tint};
      }
      spawns.push(def);
    }

    // Two thugs are already waiting when the bus pulls up. The next
    // pair flank Olé, leaving the health cross itself a safe stop.
    patrol(0,'thug',190,0);
    patrol(0,'thug',284,1);
    patrol(0,'thug',block+108,2);
    patrol(1,'thug',block+319,3);

    // Each block has one storefront and one full-width stretch of street.
    // Collectables sit on the two sides of a crossing, clear of doorways.
    for (let i=0; i<6; i++) {
      const x = i*block+W;
      for (const [kind,offset,variant,door] of crossings[i]) {
        patrol(i,kind,x+offset,variant,door);
      }
      if (i<5) pickup('drink', x+(i===0 ? 294 : 80));
      if (i!==1) pickup('kebab', x+(i===0 ? 157 : i===4 ? 155 : 244));
      if (i!==2 && i!==3) spawns.push({type:'ambient', kind:'rat',
        variant:i%2, x:x+173, y:GROUND_BASE-7});
    }
    // Arch behind the stop, takeaway entrance and laundry side door.
    for (const [door,sill,width,offset,tint] of [
      [363,157,30,-41,'#adc1ff'], [W+94,164,44,35,'#ffc644'],
      [block+W+261,162,46,-36,'#50ffdf']
    ]) {
      spawns.push({type:'enemy', kind:'pusher', section:Math.floor(door/block), x:door-8, y:sill-28,
        porch:{width,sill,top:sill-50,offset,tint}});
    }
    spawns.sort((a,b) => a.x-b.x);
    const {name, code} = GDD.missions[0];
    return {id:0, theme:0, name, code, length, solids, spawns, triggers, smash:Smash.create(),
      decors:[], mid:[], spawnIndex:0, route:{next:2, active:0, hold:0, refilled:false, power:0, bonus:0, drops:[], upgradeT:0}};
  }

  function spawn(def) {
    if (def.kind==='rat') {
      State.entities.push({...def, w:14, h:7, alive:true, animT:0, walkPhase:0, facing:-1, vx:0});
      return true;
    }
    if (def.kind === 'kebab' || def.kind === 'drink') {
      State.entities.push({...def, w:16, h:20, alive:true, bob:def.x/40});
      return true;
    }
    const type = fights[def.arena] || regulars[def.kind];
    if (!type) return false;
    const base = def.arena ? type.hp[def.slot??def.variant] : type.hp+clamp((def.section||0)-2,0,2);
    const hp = Math.max(1, Math.round(base*difficultyConfig().enemyHp));
    const en={...def, w:type.w, h:type.h, alive:true, hp, maxHp:hp, score:type.score,
      facing:-1, vx:0, vy:0, onGround:false, hurtT:0, animT:0, walkPhase:0,
      waiting:!!def.ledge, reachT:0, escapeT:0, stolen:0, windup:0, punch:0, recovery:0};
    if (def.porch) Entrances.sideDoor(en,def.porch);
    if (def.arena===Roadblock.stop) {
      en.low=def.slot%2===1;
      en.recovery=[.60,1.45,.99,1.93][def.slot]*difficultyConfig().fireDelay;
      // One member of each pair jumps forward while the other covers them.
      if (def.slot%2) en.jumpAt=def.slot===1 ? .02 : .18;
    }
    State.entities.push(en);
    return true;
  }

  const center = actor => actor.x + actor.w/2;
  const remaining = stop => State.entities.filter(e => e.arena===stop && e.kind!=='policeCar' && e.alive).length;
  // Each performer owns one live audio stem, even before leaving the stage.
  function bandMask() {
    if (State.level?.route?.active!==3) return 0;
    let bits=0;
    for (const e of State.entities) if (e.alive && e.kind==='rocker') bits|=1<<e.variant;
    return bits;
  }
  function guardDamage(en,dmg,srcX) {
    // A side-step, a big hit or waiting for their attack beats a raised guard.
    if (en.kind!=='rapper' || en.arena!==5 || en.action!=='approach' ||
        dmg>3 || srcX==null || (srcX-center(en))*en.facing<0) return dmg;
    if (!en.hurtT || en.hurtT<.05) {
      burst(center(en)+en.facing*9,en.y+14,3,'#95eaff');
      AudioFX.dent();
    }
    return dmg*.38;
  }

  function status() {
    const route = State.level.route;
    const position=center(State.player)/block;
    const near=route.car && position>=Roadblock.stop && position<5 ? Roadblock.stop : clamp(Math.floor(position+.25),0,6);
    const stop = Claus.active() ? 6 : route.active || near;
    const total = fights[stop]?.hp.length || 0;
    const active = !!route.active && !Claus.active();
    const cleared = !!total && stop<route.next;
    return {stop, active, total, cleared, power:route.power, bonus:route.bonus, remaining:active ? remaining(stop) : cleared ? 0 : total,
      carHp:route.car?.hp, carMaxHp:route.car?.maxHp, refilled:route.refilled,
      propsSmashed:State.missionStats.sceneryDestroyed, propsTotal:State.level.smash.props.length};
  }

  // The camera and roster belong to the encounter, not to a single life.
  // An active arena retains its progress when its player respawns.
  function enter(stop) {
    const route = State.level.route;
    route.active = stop;
    const left = stop*block;
    const f = fights[stop];
    State.checkpointX = left+42;
    State.bullets=State.bullets.filter(b=>b.kind!=='ticket');
    caption(f.line, f.name, 1.8);
    if (stop===Roadblock.stop) return Roadblock.deploy(left,spawn);
    for (let variant=0; variant<f.hp.length; variant++) {
      Entrances.spawn(stop, variant, f, spawn);
    }
  }

  // Also applied before processing triggers. No jump, rush or frame skip
  // may cross the next arena and start another encounter or the boss.
  function limit() {
    const route = State.level.route;
    if (!fights[route.next] || Claus.active()) return;
    const p = State.player;
    const left = block*route.next;
    const opened = route.active && State.camX===left;
    p.x = clamp(p.x, route.active ? left+5 : 0, left+(opened ? W-p.w-5 : 84));
    if (route.car?.alive && p.x+p.w>route.car.x) {
      p.x=route.car.x-p.w;
      p.vx=Math.min(0,p.vx);
    }
  }

  function camera(dt) {
    const route = State.level?.route;
    if (!route || Claus.active()) return false;
    // Don't pan backwards when a fight ends near the entrance. Resume
    // normal tracking as soon as the player catches up or turns back.
    if (route.hold) {
      const x = route.hold*block;
      if (State.player.vx>=0 && center(State.player)<x+W*.35) {
        State.camX = x;
        return true;
      }
      route.hold = 0;
    }
    if (!route.active) return false;
    const left = route.active*block;
    if (!dt) State.camX = left;
    else State.camX += clamp(left-State.camX, -340*dt, 340*dt);
    return true;
  }

  // Keep the nearest fighter in place. Those behind queue up rather than
  // disappearing into one sprite while the player pauses to line up a shot.
  function spaceFighters(stop, p) {
    const moving = State.entities.filter(e => e.arena===stop && e.alive && e.type==='enemy' && e.kind!=='policeCar' &&
      e.action!=='leap' && e.action!=='dash' && e.y+e.h>=GROUND_BASE-6);
    const left = stop*block+5, right = left+W-10;
    for (const side of [-1,1]) {
      const line = moving.filter(e => (center(e)<center(p) ? -1 : 1)===side)
                         .sort((a,b) => side*(a.x-b.x));
      for (let i=1; i<line.length; i++) {
        const e = line[i];
        const gap = e.w+4;
        if ((e.x-line[i-1].x)*side < gap) {
          e.x = clamp(line[i-1].x+side*gap, left, right-e.w);
        }
      }
    }
  }

  function tick(dt) {
    const route = State.level.route;
    const p = State.player;
    if (!p.alive || Claus.active()) return;
    if (!route.started) {
      route.started=true;
      State.hudBanner='GO! GO! GO!';
      State.bannerTimer=1.1;
    }
    route.upgradeT = Math.max(0, route.upgradeT-dt);
    Drops.tick(dt);
    if (!route.refilled && center(p)>=barDoor-195) {
      const choice=tapped('arrowup')||tapped('w') ? 'speed' : tapped('arrowdown')||tapped('s') ? 'power' : '';
      if (choice) {
        route.order=route.order===choice ? 'heal' : choice;
        AudioFX.ui();
      }
    }
    if (!route.refilled && center(p)>=barDoor) {
      route.refilled = true;
      State.checkpointX = barDoor-p.w/2;
      const order=route.order||'heal';
      const refill=order==='heal', rush=order==='speed';
      const tint=refill?'#85ffd8':rush?'#80dcff':'#ffaf61';
      Night.bonus(order);
      AudioFX.pickup();
      burst(barDoor, GROUND_BASE-26, 16, tint);
      floatText(barDoor-34, GROUND_BASE-56, refill?'HP + SPECIAL':rush?'SPEED +':'POWER +', tint);
      caption(refill?'Cheers! Health and special refilled!':rush?'Speed up! Special ready!':'Power up! Special ready!', 'OLÉ OLÉ OLÉ', 1.8);
    }
    if (!route.active && fights[route.next] && p.x>=route.next*block+42) enter(route.next);
    if (p.flung) Fights.tossTick(p,dt);
    limit();
    if (!route.active) return;
    const count=remaining(route.active);
    if (count || route.car?.alive) {
      spaceFighters(route.active, p);
      if (!count && !route.car.prompted) {
        route.car.prompted=true;
        caption('Now wreck the police car!','VIADUKT',2);
      }
    } else {
      const name = fights[route.active].name;
      route.hold = route.active;
      route.active = 0;
      route.next = route.hold===4 ? Roadblock.stop : Math.floor(route.hold)+1;
      State.bullets = State.bullets.filter(b => b.from!=='enemy');
      Drops.spawn(route.hold,name);
    }
  }

  // Called immediately after startMission for direct, playable venue links.
  function preview(stop,street=false) {
    if (!Number.isInteger(stop) || stop<0 || stop>6 || (street ? stop===6 : stop===0)) return;
    const l = State.level;
    const p = State.player;
    State.camX = stop*block+(street ? W : 0);
    State.checkpointX = p.x = State.camX+42;
    State.caption = null;
    State.bannerTimer = 0;
    const next = street ? stop+1 : stop;
    l.route.started=true;
    l.route.next = Math.max(2,next);
    l.route.refilled = next>1;
    // Direct starts simulate the drops earned before this scene. The
    // viaduct is its own fight between Lambada (4) and Gotthard (5).
    const earned=Object.keys(fights).filter(id=>Number(id)<stop+(street ? .5 : 0)).length;
    l.route.power=Math.min(3,earned);
    l.route.bonus=Math.max(0,earned-3);
    if (stop===1 && !street) {
      l.route.hold = stop;
      p.hp = p.maxHp-3;
      p.grenadeCd = 5;
    }
    for (const d of l.spawns) {
      if (d.x>=State.camX+W+40) break;
      if (d.x>=State.camX) spawnFromDef(d);
      l.spawnIndex++;
    }
    if (street) {
      if (stop+.5===Roadblock.stop) {
        l.route.next=Roadblock.stop;
        enter(Roadblock.stop);
        return;
      }
      l.route.hold = stop+.5;
      return;
    }
    if (fights[stop]) enter(stop);
    if (stop===6) {
      l.triggers.find(t => t.type==='boss').done = true;
      spawnBoss(0);
    }
  }

  function collect(item, p, dt) {
    item.bob += dt*4;
    if (!p || !p.alive || !aabb(item, p)) return;
    const stats = State.missionStats;
    const food = item.kind === 'kebab';
    const color = food ? '#9effad' : '#ffdc6b';
    if (food) {
      // A full-health player can come back and eat it after a fight.
      if (p.hp >= p.maxHp) return;
      const heal = Math.min(2, p.maxHp-p.hp);
      p.hp += heal;
      SoundStage.cue('kebab',p);
      stats.kebabs = (stats.kebabs || 0) + 1;
      floatText(item.x-22, item.y-18, 'KEBAB +'+heal+' HP', color);
      caption('En Guete!', 'IMBISS', 1);
    } else {
      stats.drinks = (stats.drinks || 0) + 1;
      floatText(item.x-22, item.y-18, 'BOTTLES '+stats.drinks+'/5', color);
    }
    item.alive = false;
    AudioFX.pickup();
    burst(item.x+8, item.y+8, 10, color);
  }

  function updateThief(en, p, dt) {
    if (!p || !p.alive) return;
    const dx = p.x + p.w/2 - (en.x + en.w/2);
    const reachable = !p.inVehicle && !(p.invuln>0) &&
      Math.abs(dx) <= 22 && p.y < en.y+en.h && p.y+p.h > en.y+4;
    const cfg = difficultyConfig();
    en.vx = 0;
    // Some thieves wait on a walkway, then run down behind the player.
    // Turning around to fire or jumping over the grab counters the chase.
    if (en.waiting) {
      en.facing = dx > 0 ? 1 : -1;
      if (dx < 46 && !reachable) return;
      en.waiting = false;
    }
    if (en.escapeT > 0) {
      en.escapeT -= dt;
      en.vx = en.facing * 1.9 * cfg.enemySpeed;
      if (en.arena) {
        // A Lambada thief circles back instead of escaping the fight.
        if (en.escapeT <= 0 || en.x < State.camX+8 || en.x+en.w > State.camX+W-8) {
          en.escapeT = en.vx = 0;
        }
      } else if (en.escapeT <= 0 || en.x > State.camX+W+24 || en.x < State.camX-32) {
        en.alive = false;
        return;
      }
    } else if (en.reachT > 0) {
      if (en.ledge && dx*en.facing > 3) en.vx = en.facing*1.55;
      en.reachT = Math.max(0, en.reachT-dt);
      // The player can jump clear during the wind-up.
      if (!en.reachT && reachable) {
        const cash = Math.min(150, State.score);
        en.stolen += cash;
        en.escapeT = en.arena ? .85 : 2.25;
        en.facing = dx > 0 ? -1 : 1;
        if (en.arena) damagePlayer(1);
        if (cash) {
          State.score -= cash;
          breakCombo();
          floatText(p.x-18, p.y-14, '−'+cash+' PTS', '#ff819b');
          caption('Beat the thief to get your wallet back!', 'LANGSTRASS', 1.5);
          burst(en.x+8, en.y+15, 7, '#ffe263');
        } else {
          floatText(en.x-18, en.y-10, 'NO CASH!', '#ffcd83');
        }
        AudioFX.ui();
      }
    } else if (en.ledge && en.x < en.ledge && !reachable) {
      en.facing = 1;
      en.vx = 2.4 * cfg.enemySpeed;
    } else {
      if (dx) en.facing = Math.sign(dx);
      if (reachable && Math.abs(dx)<19) en.reachT = 0.23 * cfg.fireDelay;
      else if (Math.abs(dx)>3) en.vx = en.facing * (en.ledge ? 2.4 : 1.32) * cfg.enemySpeed;
    }
    const moving = en.vx !== 0;
    moveActor(en, dt);
    if (moving && !en.vx && en.onGround) en.vy = -3.45;
    if (en.vx) en.walkPhase += dt * (en.escapeT ? 15 : 11);
  }

  function onDefeat(en) {
    if (en.arena && en.arena===State.level.route?.active)
      State.level.route.lastDown={x:center(en),y:en.y+en.h*.45,at:State.runTime};
    if (en.kind !== 'pickpocket' || !en.stolen) return;
    if (Fights.jackpot(en)) return;
    // Return the exact amount taken, outside the kill combo multiplier.
    State.score += en.stolen;
    floatText(en.x-12, en.y-23, '+'+en.stolen+' BACK!', '#ffe263');
    burst(en.x+8, en.y+15, 8, '#ffe263');
    en.stolen = 0;
  }

  // Street fights travel with the camera. A player who clears a patrol
  // with a jump can leave it behind without a lock or a second spawn.
  function patrolWaiting(en,p,dt) {
    const x=center(p), dx=center(en)-x;
    const end=en.section===0 ? barDoor-64 : (en.section+1)*block-56;
    if (en.leaving || x>=end || dx < -174) {
      if (en.entering || en.x<=0 || en.x+en.w<State.camX-12) {
        en.alive=false;
        return true;
      }
      en.leaving=true;
      en.type='patrol';
      en.windup=en.punch=en.knifeWindup=en.knifeSlash=en.reachT=0;
      en.facing=-1;
      en.vx=-2.2;
      en.walkPhase+=dt*13;
      moveActor(en,dt);
      return true;
    }
    if (State.level.route.active || (en.section===1 && x<barDoor+40)) return true;
    if (en.type==='patrol') {
      if (center(en)>State.camX+W-10 || dx>240) return true;
      en.type='enemy';
    }
    return false;
  }

  function updateThug(en,p,dt) {
    const cfg=difficultyConfig(), dx=center(p)-center(en);
    en.vx=0;
    if (en.windup>0) {
      en.windup=Math.max(0,en.windup-dt);
      if (!en.windup) {
        // The direction is fixed at the warning. Tracksuit and punk
        // fighters open with a rising punch, the other two rush low.
        en.punch=en.rising ? .46 : .31;
        en.evaded=false;
        if (en.rising) en.vy=-2.45;
        en.recovery=.62*cfg.fireDelay;
        AudioFX.slash();
      }
    } else if (en.punch>0) {
      en.punch=Math.max(0,en.punch-dt);
      en.vx=en.facing*(en.rising ? 3.15 : 4.1)*cfg.enemySpeed;
      const hitY=en.y+en.h-21;
      if (dx*en.facing>=-4 && dx*en.facing<24) Fights.contact(en,p,hitY,hitY-3);
    } else if (en.recovery>0) {
      en.recovery=Math.max(0,en.recovery-dt);
    } else {
      en.facing=Math.sign(dx)||en.facing;
      if (Math.abs(dx)<85 && en.onGround) {
        en.windup=.30*cfg.fireDelay;
        en.rising=((en.turn||0)+en.variant)%2===1 && Math.abs(dx)>28;
        en.turn=(en.turn||0)+1;
      } else en.vx=en.facing*(en.variant%2 ? 1.26 : 1.45)*cfg.enemySpeed;
    }
    moveActor(en,dt);
    if (en.vx) en.walkPhase+=dt*12;
  }

  // The officer waves a pink fine before sending it high or low. A
  // crouch clears the high ticket and a jump clears either one.
  function updatePolice(en,p,dt) {
    const dx=center(p)-center(en), cfg=difficultyConfig();
    const squad=en.arena===Roadblock.stop;
    if (en.dazed>0) {
      en.dazed=Math.max(0,en.dazed-dt);
      en.vx=0;
      moveActor(en,dt);
      return;
    }
    en.ticketT=Math.max(0,(en.ticketT||0)-dt);
    en.recovery=Math.max(0,en.recovery-dt);
    en.vx=0;
    if (en.jumpAt && en.animT>=en.jumpAt && en.onGround) {
      en.jumpAt=0;
      en.evade=.82;
      en.jumpSpeed=-1.13;
      en.vy=-4.6;
    }
    if (en.evade>0) {
      en.evade=Math.max(0,en.evade-dt);
      en.vx=en.jumpSpeed;
    } else if (en.windup>0) {
      en.windup=Math.max(0,en.windup-dt);
      if (!en.windup) {
        fireBullet({kind:'ticket',from:'enemy',x:center(en)+8*en.facing-6,
          y:GROUND_BASE-(en.low ? 13 : 31),w:12,h:8,vx:en.facing*2.85*cfg.enemySpeed,life:1.65});
        en.ticketT=.22;
        en.recovery=(squad ? 1.48 : 1.25)*cfg.fireDelay;
        if (squad) en.canVault=true;
        AudioFX.ui();
      }
    } else if (!en.ticketT) {
      en.facing=Math.sign(dx)||en.facing;
      if (squad && en.canVault && Math.abs(dx)<47 && en.onGround) {
        // Break formation when rushed, then turn to throw from the other side.
        en.canVault=false;
        en.evade=.55;
        en.jumpSpeed=en.facing*2.45;
        en.vy=-3.1;
      } else if (!en.recovery && (!squad || en.onGround) && Math.abs(dx)<193 && center(en)>State.camX && center(en)<State.camX+W) {
        en.low=!en.low;
        en.windup=.44*cfg.fireDelay;
      } else if (Math.abs(dx)>105) en.vx=en.facing*.86*cfg.enemySpeed;
      else if (Math.abs(dx)<61) en.vx=-en.facing*.72*cfg.enemySpeed;
    }
    moveActor(en,dt);
    if (squad) {
      const left=en.arena*block;
      en.x=clamp(en.x,left+6,left+W-en.w-6);
    }
    if (en.vx) en.walkPhase+=dt*8;
  }

  function drawBullet(b) {
    if (b.kind!=='ticket') return Fights.drawBullet(b);
    const x=Math.round(b.x),y=Math.round(b.y);
    rect(x-1,y-1,14,10,'#200f2b');
    rect(x,y,12,8,'#ff99bf');
    rect(x,y,12,1,'#fff0cb');
    rect(x+2,y+2,8,1,'#a02661');
    rect(x+2,y+4,5,1,'#a02661');
    rect(x+8,y+5,2,2,'#ff244a');
    rect(x+(b.vx>0?-7:14),y+2,5,1,'#ff79ad');
    return true;
  }

  function update(en, p, dt) {
    if (en.kind==='policeCar') { Roadblock.update(en,dt); return true; }
    if (en.section!=null && patrolWaiting(en,p,dt)) return true;
    if (en.entering) return Entrances.update(en,p,dt);
    if (en.arena && en.arena!==Roadblock.stop) {
      Fights.update(en,p,dt);
      return true;
    }
    if (en.kind==='rat') {
      // Rats scatter into side streets as soon as the player approaches.
      if (!en.vx && p.x>en.x-100) {
        en.facing = en.variant ? -1 : 1;
        en.vx = en.facing*160;
      }
      if (en.vx) {
        en.walkPhase += dt*16;
        en.x += en.vx*dt;
        if (en.x<State.camX-24 || en.x>State.camX+W+16) en.alive = false;
      }
    } else if (en.kind==='thug') updateThug(en,p,dt);
    else if (en.kind==='police') updatePolice(en,p,dt);
    else if (en.kind==='pickpocket') updateThief(en,p,dt);
    else if (en.kind==='drink' || en.kind==='kebab') collect(en,p,dt);
    else return false;
    return true;
  }

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  // Small, high-contrast pickup icons with a one-pixel outline.
  const colors = {
    '#':'#23142b', w:'#fffddc', s:'#a3b7c6', a:'#e19a42', y:'#ffe377',
    b:'#8c4630', r:'#ff484a', g:'#1ba36c', l:'#b8f34e', d:'#125051'
  };
  const kebab = [
    '...###..###.....',
    '..#lyl##rrr###..',
    '.#glrrwbwlglwa#.',
    '#ybbrwbbaylrrb#.',
    '#wyawgbbaawwyy#.',
    '#ywyywaayywaya#.',
    '.#yaaaywwayaab#.',
    '.#byyaayaayab#..',
    '..#byaaayaabb#..',
    '..#wwsyyaaws#...',
    '...#swwwwwss#...',
    '...#wswssws#....',
    '....#swwwws#....',
    '....#wwsss#.....',
    '.....#swws#.....',
    '......###.......'
  ];
  const drink = [
    '...####...',
    '..#wyyy#..',
    '..#abba#..',
    '...#lg#...',
    '...#lg#...',
    '...#gg#...',
    '..#wlgd#..',
    '.#wlgggd#.',
    '.#wgllgd#.',
    '.#lgwggd#.',
    '.#wyyyyb#.',
    '.#rrwwrr#.',
    '.#wwwwww#.',
    '.#rrwwrr#.',
    '.#wyyyyb#.',
    '.#lggggd#.',
    '.#ggggdd#.',
    '..######..'
  ];

  function drawPickup(item) {
    const food = item.kind === 'kebab';
    const icon = food ? kebab : drink;
    const x = Math.round(item.x+8);
    const floor = Math.round(item.y+item.h);
    const y = floor-icon.length-4+Math.round(Math.sin(item.bob)*2);
    rect(x-7, floor-1, 14, 2, 'rgba(20,5,39,0.5)');
    for (let j=0; j<icon.length; j++) {
      const row = icon[j];
      for (let i=0; i<row.length; i++) {
        const color = colors[row[i]];
        if (color) rect(x-row.length/2+i, y+j, 1, 1, color);
      }
    }
    if (food) {
      rect(x-3,y-9,2,2,colors.r);
      rect(x+1,y-9,2,2,colors.r);
      rect(x-4,y-8,8,3,colors.r);
      rect(x-3,y-5,6,1,colors.r);
      rect(x-2,y-4,4,1,colors.r);
      rect(x-1,y-3,2,1,colors.r);
      rect(x-3,y-8,2,1,colors.w);
    } else {
      const size = 2+Math.round(Math.sin(item.bob*2));
      rect(x+8-size,y+3,2*size+1,1,colors.y);
      rect(x+8,y+3-size,1,2*size+1,colors.w);
      rect(x-10,y+12,3,1,colors.y);
      rect(x-9,y+11,1,3,colors.w);
    }
  }

  function draw(en) {
    if (en.kind==='policeCar') return true; // Drawn behind the squad, including the wreck.
    if (en.kind==='kebab' || en.kind==='drink') {
      if (en.alive && en.x > State.camX-32 && en.x < State.camX+W+16) drawPickup(en);
      return true;
    }
    if (en.entering) return Entrances.draw(en);
    if (en.dazed>0 && en.alive) {
      for(let n=0;n<3;n++) {
        const t=State.runTime*8+n*2.094, x=Math.round(center(en)+9*Math.cos(t)), y=Math.round(en.y-5+3*Math.sin(t));
        rect(x-2,y,5,1,'#ffce54'); rect(x,y-2,1,5,'#fff4a2');
      }
    }
    if (en.arena && en.arena!==Roadblock.stop) {
      Fights.draw(en);
      return Cast.draw(en);
    }
    if (en.alive && en.kind==='police' && en.windup>0) {
      const x=Math.round(center(en)), y=GROUND_BASE-(en.low ? 10 : 28);
      for (let i=0;i<3;i++) {
        const tip=x+en.facing*(16+i*7);
        for (let j=-2;j<=2;j++)
          rect(tip-en.facing*Math.abs(j),y+j,2,1,i===Math.floor(en.windup*9)%3?'#fffce1':'#ff80ac');
      }
    }
    if (en.kind==='bodyguard' || (en.type!=='enemy' && en.type!=='patrol' && !en.playing && en.kind!=='rat')) return false;
    return Cast.draw(en);
  }

  function hud() {
    const route=State.level?.route;
    if (!route || !State.player || Claus.active() || State.mode==='TOUR') return;
    const gap=barDoor-center(State.player);
    if (!route.refilled && gap<=195 && gap>=0) {
      const items=[['speed','↑ SPEED','#81dcff'],['heal','HP + SPECIAL','#85ffd8'],['power','↓ POWER','#ffaf61']];
      ctx.save();
      ctx.font='bold 9px monospace'; ctx.textAlign='center';
      ctx.textBaseline='middle';
      items.forEach(([key,label,tint],i)=>{
        const active=(route.order||'heal')===key;
        const x=100+i*92;
        rect(x-45,180,90,16,'#0d0a18f0');
        rect(x-43,182,86,active?12:1,tint);
        ctx.fillStyle=active?'#161023':tint;
        ctx.fillText(label,x,189);
      });
      ctx.restore();
    } else if (route.active===3) {
      // Five channel strips make the live arrangement legible even on mute.
      const mask=bandMask(), beat=SoundStage.roxyBeat();
      ctx.save();
      ['MIC','GTR','DRUM','BASS','SAX'].forEach((name,i)=>{
        const x=78+i*46, playing=mask&(1<<i);
        const tint=playing?Fights.bandColor(i):'#625267';
        rect(x,181,44,14,'#0d091de8');
        drawPixelText(name,x+4,184,{color:tint});
        for (let j=0;j<3;j++) {
          const rise=1-(beat*(i===2?2:1)+j*.16)%1;
          const h=playing ? 2+Math.round((j===1?8:6)*rise) : 1;
          rect(x+31+j*3,193-h,2,h,tint);
        }
      });
      ctx.restore();
    } else if (route.active===5) {
      const rival=State.entities.find(e=>e.alive && e.kind==='rapper' && e.arena===5);
      if (!rival) return;
      const i=rival.variant, tint=['#5bf6ef','#ff9a4e','#dc89ff'][i];
      const line=['JAB / DUCK','SWEEP / JUMP','KICK / DUCK'][i];
      const guard=rival.action==='approach', open=rival.action==='recover';
      const label=guard?'BLOCKING':open?'COUNTER!':line;
      ctx.save();
      rect(110,180,164,16,'#0d0a18ef');
      drawPixelText('ROUND '+(i+1)+'/3',115,183,{color:tint});
      drawPixelText(label,269,183,{color:open?'#ffee80':'#fffdee',align:'right'});
      rect(115,192,154,2,'#5a364c');
      rect(115,192,Math.ceil(154*rival.hp/rival.maxHp),2,tint);
      ctx.restore();
    }
  }

  return {block, buildMission, spawn, update, draw, drawBullet, onDefeat, guardDamage, bandMask, hud,
    status, preview, limit, tick, camera};
})();
