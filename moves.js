// Hero attacks live in world coordinates. The game owns the input and cooldown clocks.
const Moves = (() => {
  // Lucky's music moveset (notes, a four-beat knockback and a sound wave).
  const musical = id => id === 'lucky';
  const primary = {
    lucky: {speed:298, delay:.16, damage:1, color:'#66ffdf'},
    nora:  {speed:0, delay:.27, damage:1.6, color:'#ffd45c'},
    uli:   {speed:310, delay:.17, damage:1, color:'#6fffd7'},
    marco: {speed:345, delay:.18, damage:1, color:'#e391ff'},
    arty:  {speed:269, delay:.32, damage:2, color:'#ffac55'},
    bibi:  {speed:285, delay:.17, damage:1, color:'#ff92bf'}
  };
  const names = {
    lucky: ['Piano Note', 'Harmony', 'Triad', 'Rising Octave'],
    nora:  ['Cowbell Swing', 'Big Bell', 'Double Clang', 'Alpine Thunder'],
    uli:   ['Bottle Throw', 'Quick Throw', 'Glass Shards', 'Shard Shower'],
    marco: ['Mind Blast', 'Rapid Pulse', 'Homing Pulse', 'Piercing Pulse'],
    bibi:  ['Slipper Toss', 'Spin', 'Boomerang', 'Ricochet']
  };
  const powerScale = [1, 1.25, 1.65, 2.1];
  // Keep the three original projectile evolutions. The last two chips
  // further strengthen Z, including counters and charged releases.
  const strength=power=>powerScale[power]*(1+.15*(State.level?.route?.bonus||0));
  const upgradeName = (id, level=0) => names[id]?.[level] || '';
  const streetRange = 177;
  const ink = '#21152f', white = '#fffbed';
  const chargeTime = .85;
  let shots, fires, dog, volley, count, swing, charge, stormDelay, pack, cow, bell;

  function reset() {
    shots = [];
    fires = [];
    pack = [];
    dog = volley = swing = cow = bell = null;
    count = charge = stormDelay = 0;
  }
  reset();

  function launch(p, speed, damage, radius, extra = {}) {
    const head = p.hero === 'marco' && !extra.special;
    const y = p.y + p.h - (head ? p.h * .79 : p.h * .54);
    const shot = {
      hero:p.hero, dir:p.facing, x:p.x + p.w/2 + p.facing*8, y, startY:y,
      vx:p.facing*speed, vy:0, gravity:0, age:0, radius, damage, ...extra
    };
    shots.push(shot);
    return shot;
  }

  // The same check drives the stance and the strike. Measure from the
  // player's centre to the near edge so broad enemies feel just as close.
  const reach = 21;
  function closeTarget(p) {
    if (!p.alive || p.inVehicle) return null;
    const x = p.x+p.w/2, y = p.y+p.h*.40;
    let best = null, nearest = Infinity;
    for (const e of targets()) {
      if (e.entering || e.carried || e.protected || e.kind==='policeCar' ||
          e.kind==='truck' || e.kind==='rat') continue;
      const dx = (e.x+e.w/2-x)*p.facing;
      if (dx < -4 || dx-e.w/2 > reach || y < e.y-2 || y > e.y+e.h+2) continue;
      if (Math.abs(dx) < nearest) {
        nearest = Math.abs(dx);
        best = e;
      }
    }
    return best;
  }

  function closePose(p) {
    if (!p.alive || p.inVehicle || p.hero === 'nora') return null;
    if (swing && swing.age < (swing.kick ? .18 : .13)) {
      return {frame:swing.kick ? 2 : 1, dir:swing.dir};
    }
    if (p.specialT>0 || !closeTarget(p)) return null;
    return {frame:0,dir:p.facing};
  }

  function melee(p,enemy,power) {
    const kick = !!swing && !swing.kick && swing.dir===p.facing;
    const x = p.x+p.w/2;
    swing = {age:0, dir:p.facing, kick};
    p.shootCd = kick ? .29 : .21;
    p.attackT = 0;
    const damage = (kick ? 2.25 : 1.5)*strength(power)*Night.power(p)*
      (Night.active() ? 1.6 : 1)*Night.melee(p,enemy,kick);
    if (enemy===State.boss) damageBoss(damage);
    else damageEnemy(enemy,damage,x);
    if (State.level.smash) {
      Smash.strike({damage},{x:x-(p.facing<0 ? reach : 0),y:p.y+p.h*.40-4,w:reach,h:8});
    }
    AudioFX.melee(kick);
    if (kick) State.shake = Math.max(State.shake,1.5);
  }

  // Bonus attacks use their own projectiles. C's cooldown, timing, damage
  // and existing special effects are independent of the eight-second boost.
  function dragon(p, damage, charged) {
    const shot=launch(p,charged ? 360 : 313,damage,charged ? 15 : 12,
      {kind:'dragon', charged, bonus:true, struck:new Set()});
    burst(shot.x,shot.y,charged ? 11 : 5,charged ? '#ffcf3d' : '#71ffe1');
    if (charged) {
      State.shake=Math.max(State.shake,2);
      AudioFX.heavy();
    }
  }

  function release(p) {
    const ready=charge>=chargeTime;
    charge=0;
    if (!ready || !p?.alive || p.hero!=='marco' || p.inVehicle) return;
    const power=State.level.route?.power || 0;
    dragon(p,3*strength(power)*Night.power(p),true);
    p.attackT=.25;
  }

  function throwBottle(p,speed,damage,arc,extra) {
    // A nine-pixel rise keeps a regular bottle at torso height across
    // the street. The smaller bottles in a fan launch at steeper angles.
    const flight = (Claus.active() ? W : streetRange) / speed;
    const y = p.y + p.h * .375;
    return launch(p,speed,damage,extra.bonus?4:6,
      {kind:'bottle',y,startY:y,vy:-4*arc/flight,gravity:8*arc/(flight*flight),...extra});
  }

  // Nora swings her cowbell: a wide arc in front of her that hits every
  // fighter and prop inside it. Every third clang knocks enemies back.
  function bellReach(power) { return 30 + 5*power; }
  function cowbell(p,damage,power) {
    const reach = bellReach(power), x = p.x+p.w/2;
    const box = {x:p.facing>0 ? x-4 : x-reach, y:p.y-4, w:reach+4, h:p.h+6};
    const third = count++%3 === 2;
    bell = {age:0, dir:p.facing, reach, third};
    let hit = false;
    for (const en of targets()) {
      if (en.entering || en.carried || en.protected || !aabb(box,en)) continue;
      strike('nora', en, damage*(third ? 1.35 : 1), x, false);
      hit = true;
      if (third && en!==State.boss && en.kind!=='policeCar' && en.kind!=='truck' && en.alive)
        Night.launch(en,p.facing,300);
    }
    if (State.level.smash) Smash.strike({damage},box);
    for (const obj of State.level.decors || []) {
      if (obj.alive && obj.hp && aabb(box,decorBounds(obj))) { hitDecor(obj,damage,'player',p.facing); hit = true; }
    }
    for (const solid of State.level.solids) {
      if (solid.alive && solid.type!=='platform' && solid.type!=='ground' && solid.type!=='wall' && aabb(box,solid)) {
        hitSolid(solid,damage); hit = true;
      }
    }
    if (hit) {
      burst(x+p.facing*reach*.8, p.y+p.h*.4, third ? 9 : 5, '#ffd45c');
      if (third) State.shake = Math.max(State.shake,1.6);
    }
  }

  // Berta the cow charges in from behind Nora and tramples everyone once.
  function releaseCow(p, damage) {
    const dir = p.facing;
    const start = dir>0 ? Math.max(State.camX-40, p.x-60) : Math.min(State.camX+W+40, p.x+p.w+60);
    cow = {x:start, y:GROUND_BASE, dir, age:0, ram:0, speed:300, damage, struck:new Set()};
    State.shake = Math.max(State.shake,1.2);
  }

  function updateCow(dt) {
    cow.age += dt;
    cow.ram -= dt;
    cow.x += cow.dir*cow.speed*dt;
    const box = {x:cow.x-32+cow.dir*6, y:cow.y-36, w:64, h:36};
    if (State.level.smash) Smash.strike({damage:4},box,4);
    for (const obj of State.level.decors || []) {
      if (!obj.alive || !obj.hp || cow.struck.has(obj) || !aabb(box,decorBounds(obj))) continue;
      cow.struck.add(obj); hitDecor(obj,cow.damage,'player',cow.dir);
    }
    for (const en of targets()) {
      if (cow.struck.has(en) || en.protected || en.carried || !aabb(box,en)) continue;
      cow.struck.add(en);
      strike('nora', en, cow.damage, cow.x, true);
      cow.ram = .2;
      if (en!==State.boss && en.kind!=='policeCar' && en.kind!=='truck' && en.alive) Night.launch(en,cow.dir,420);
      burst(cow.x+cow.dir*24, cow.y-18, 8, '#fff2c8');
      State.shake = Math.max(State.shake,2);
    }
    if (cow.age > 3 || (cow.dir>0 ? cow.x > State.camX+W+50 : cow.x < State.camX-50)) cow = null;
  }

  function bordello(p,damage,speed) {
    if (p.hero==='bibi') {
      if (!pack.length) {
        for(let i=0;i<12;i++) {
          const x=p.x+p.w/2-p.facing*(20+i*27);
          pack.push({x, y:GROUND_BASE, dir:p.facing, age:i*.13, bite:0, running:true,
            lane:i%3, speed:222+(i%3)*27, struck:new Set(), damage:damage*.48});
        }
      }
    } else if (p.hero==='uli') {
      for(const [mult,arc] of [[1.13,2],[.96,18],[.87,32],[.78,50]]) {
        throwBottle(p,speed*mult,damage*.42,arc,{power:0,bonus:true});
      }
    } else if (p.hero==='nora') {
      const ring=launch(p,250,damage*1.3,13,{kind:'ring',bonus:true,struck:new Set()});
      ring.y=ring.startY=p.y+p.h*.45;
    } else if (stormDelay<=0) {
      stormDelay=.38;
      if (musical(p.hero)) {
        const shot=launch(p,225,damage*2,21,
          {kind:'storm',bonus:true,topNote:36,struck:new Set()});
        shot.y=shot.startY=p.y+p.h*.52;
      } else if (p.hero==='marco') dragon(p,damage*2.25,false);
    }
  }

  function fire(p) {
    if (!p.alive || p.shootCd > 0) return;
    // Snapshot the tier here. Clearing a venue never changes shots in flight.
    const power = names[p.hero] ? State.level?.route?.power || 0 : 0;
    const attack = primary[p.hero];
    const speed = power && (p.hero === 'uli' || p.hero === 'marco') ? attack.speed*1.2 : attack.speed;
    const damage = attack.damage*strength(power)*Night.power(p);
    if (Night.active()) bordello(p,damage,speed);
    if (p.hero === 'nora') {
      swing = null;
      p.shootCd = attack.delay;
      p.attackT = .2;
      cowbell(p,damage,power);
      Tunes.play('nora','attack',p.x+p.w/2,p.y+p.h/2);
      return;
    }
    const enemy = closeTarget(p);
    if (enemy) return melee(p,enemy,power);
    swing = null;
    p.shootCd = attack.delay;
    p.attackT = musical(p.hero) ? .42 : .17;
    const index=count++;
    const shot = p.hero==='uli'
      ? throwBottle(p,speed,damage,9,{index,power,gold:index%3===2 || Night.active()})
      : launch(p,speed,damage,5,{index,power});
    shot.smash=!shootHeld() || shootTap() || !!p.crouch;
    Tunes.play(p.hero, 'attack', shot.x, shot.y);
  }

  function special(p) {
    if (!p.alive || p.grenadeCd > 0) return;
    swing = null;
    p.specialT = musical(p.hero) ? .92 : p.hero==='nora' ? .7 : .48;
    p.grenadeCd = 6;
    const x = p.x + p.w/2, y = p.y + p.h/2;
    Tunes.play(p.hero, 'special', x, y);
    switch (p.hero) {
      case 'lucky':
        launch(p, 218, 6, 18, {special:true, struck:new Set()});
        break;
      case 'nora':
        releaseCow(p, 6*Night.power(p));
        break;
      case 'uli':
        volley = {age:0, remaining:4};
        break;
      case 'marco':
        launch(p, 284, 9, 15, {special:true, struck:new Set()});
        break;
      case 'arty':
        launch(p, 186, 3, 5, {special:true, vy:-116, gravity:402});
        break;
      case 'bibi':
        dog = {x:x-26*p.facing, y:GROUND_BASE, dir:p.facing, age:0, bite:0, running:true};
        break;
    }
  }

  function targets() {
    const enemies = State.entities.filter(e => e.alive && e.type === 'enemy');
    if (State.boss?.alive && State.boss.intro <= 0) enemies.push(State.boss);
    return enemies;
  }

  function strike(hero, enemy, amount, x, special) {
    const before = enemy.hp;
    if (enemy === State.boss) damageBoss(amount);
    else damageEnemy(enemy, amount, x);
    if (enemy.hp < before) {
      Tunes.play(hero, special ? 'specialHit' : 'hit', enemy.x+enemy.w/2, enemy.y+enemy.h/2);
    }
  }

  function turnSlipper(s) {
    s.dir *= -1;
    s.vx *= -1;
    s.returning = true;
    burst(s.x,s.y,3,primary.bibi.color);
  }

  // A gold bottle can rebound in either direction, including over Uli's
  // shoulder. Aim once at the second opponent and let them dodge the arc.
  function rebound(s,first) {
    let second, shortest=127;
    for (const e of targets()) {
      if (e===first || e.entering || e.carried || e.protected || e.flight>0 ||
          e.x+e.w<=State.camX || e.x>=State.camX+W) continue;
      const distance=Math.hypot(e.x+e.w/2-s.x,e.y+e.h/2-s.y);
      if (distance<shortest) { shortest=distance; second=e; }
    }
    if (!second) return false;
    const dx=second.x+second.w/2-s.x, dy=second.y+second.h/2-s.y;
    const time=clamp(shortest/285,.15,.46);
    s.dir=Math.sign(dx) || -s.dir;
    s.vx=dx/time;
    s.vy=(dy-42)/time;
    s.gravity=84/(time*time);
    s.age=0;
    s.firstHit=first;
    s.damage*=.8;
    s.bonus=true;
    burst(s.x,s.y,8,'#ffdb4f');
    AudioFX.dent();
    return true;
  }

  // A regular attack can graze one more fighter. Never double-hit the first,
  // including on the way back, or pass a locked boss phase.
  function followThrough(s, en) {
    if (s.gold && !s.firstHit && en!==State.boss && rebound(s,en)) return true;
    if (!s.power || s.firstHit || en === State.boss) return false;
    if (s.kind === 'bottle' && s.power >= 2) {
      shatter(s);
      s.kind = 'shard';
      s.shatterX = s.x;
      s.vy = s.gravity = 0;
    } else if (s.hero === 'bibi' && s.power === 3 && !s.returning) {
      turnSlipper(s);
    } else if (s.hero !== 'marco' || s.power !== 3) return false;
    s.firstHit = en;
    s.damage = s.power === 3 ? .5 : .35;
    return true;
  }

  // Special waves pierce the crowd. Lucky's regular chord uses a single,
  // taller hitbox matching the highest note, never damage per note.
  function collide(s) {
    const r = s.radius;
    const width = s.kind === 'shard' ? 6 : r*2;
    const top = s.topNote || 0;
    const box = {x:s.x-width/2, y:s.y-r-top, w:width, h:r*2+top};
    const lob = s.special && !s.struck;
    // Lobs deal area damage at impact. Other shots pass through scenery.
    if (!lob && !s.bonus && State.level.smash) Smash.strike(s,box);
    for (const solid of State.level.solids) {
      if (!solid.alive || solid.type === 'platform' || s.struck?.has(solid) || !aabb(box,solid)) continue;
      if (solid.type === 'ground' || solid.type === 'wall') {
        if ((s.struck || s.kind === 'shard') && solid.type === 'ground') continue;
        return true;
      }
      if (lob) return true;
      hitSolid(solid, s.damage);
      if (!s.struck) return true;
      s.struck.add(solid);
    }
    for (const obj of State.level.decors || []) {
      if (!obj.alive || !obj.hp || s.struck?.has(obj) || Math.abs(obj.x-s.x)>72 || !aabb(box, decorBounds(obj))) continue;
      if (lob) return true;
      hitDecor(obj, s.damage, 'player', s.dir);
      if (!s.struck) return true;
      s.struck.add(obj);
    }
    for (const en of targets()) {
      if (s.firstHit === en || s.struck?.has(en) || !aabb(box, en)) continue;
      if (s.bonus && (en.x>=State.camX+W || en.x+en.w<=State.camX)) continue;
      if (lob) return true;
      strike(s.hero, en, s.damage, s.x, s.special);
      // The last beat of Lucky's four-note pattern has extra bass.
      if (musical(s.hero) && !s.special && (s.kind==='storm' || s.index%4===3)
          && en!==State.boss && en.kind!=='policeCar' && en.alive) {
        Night.launch(en,s.dir,s.kind==='storm' ? 365 : 250);
        burst(s.x,s.y,7,'#66ffdf');
      }
      if (followThrough(s, en)) return false;
      if (!s.struck) return true;
      s.struck.add(en);
    }
    return false;
  }

  function shatter(s) {
    burst(s.x, s.y, 5, primary.uli.color);
    burst(s.x, s.y, 3, white);
    AudioFX.glass();
  }

  function impact(s) {
    if (s.bonus && !s.gold) {
      burst(s.x,s.y,2,primary[s.hero].color);
      return;
    }
    if (s.kind === 'bottle') return shatter(s);
    if (!s.special || s.struck) {
      burst(s.x, s.y, 4, primary[s.hero].color);
      return;
    }
    if (s.hero === 'arty') fires.push({x:s.x, age:0, tick:.3});
    // Reuse the level's area damage for props, guards and the boss.
    const nearby = targets().map(e => [e, e.hp]);
    explodeAt(s.x, s.y, s.hero === 'uli' ? 32 : 25, s.damage, 'player');
    if (nearby.some(([e,hp]) => e.hp < hp)) Tunes.play(s.hero, 'specialHit', s.x, s.y);
  }

  // Keep flying forward, steering only in height. A jump or a dash can
  // still evade the eye, and it cannot turn around and chase a target.
  function steerEye(s, dt) {
    let ahead = 115, goal = s.y;
    for (const e of targets()) {
      if (e === s.firstHit || e.protected || e.flight > 0) continue;
      const dx = (e.x+e.w/2-s.x)*s.dir, y = e.y+e.h/2;
      if (dx < 0 || dx >= ahead || Math.abs(y-s.startY) > 52) continue;
      ahead = dx;
      goal = y;
    }
    s.y += clamp(goal-s.y, -155*dt, 155*dt);
  }

  function updateShot(s, dt) {
    s.age += dt;
    s.vy += s.gravity*dt;
    s.x += s.vx*dt;
    s.y += s.vy*dt;
    if (!s.special && !s.struck) {
      // Give street enemies time to come into view. In CLAUS the entire
      // arena is visible, so every friend can reach the far side.
      const atLimit = !Claus.active() && Math.abs(s.vx)*s.age > streetRange;
      const atEdge = s.dir > 0 ? s.x >= State.camX+W-7 : s.x <= State.camX+7;
      if (s.hero === 'bibi' && s.power >= 2 && !s.returning && (atLimit || atEdge)) {
        turnSlipper(s);
      }
      if (atLimit && !s.returning && s.kind !== 'shard') {
        burst(s.x,s.y,2,primary[s.hero].color);
        return false;
      }
      if (musical(s.hero)) {
        s.y = s.startY + Math.sin(s.age*17)*3;
        s.topNote = s.power*8 + (s.power === 3 ? Math.round(8*Math.abs(Math.sin(s.age*12))) : 0);
      }
      if (s.kind === 'shard') {
        const distance = Math.abs(s.x-s.shatterX);
        if (distance > (s.power === 3 ? 52 : 32)) return false;
        s.radius = Math.round(6+distance*.4);
      }
      if (s.hero === 'marco' && s.power >= 2) steerEye(s,dt);
      if (s.hero === 'arty') s.y = s.startY - Math.sin(s.age*4)*6;
      if (s.returning) {
        const p = State.player;
        if ((p.x+p.w/2-s.x)*s.dir <= 0) return false;
        s.y += clamp(p.y+p.h/2-s.y, -180*dt, 180*dt);
      } else if (s.hero === 'bibi') {
        s.y = s.startY - (s.power ? Math.abs(Math.sin(s.age*9))*11 : Math.sin(s.age*8)*4);
      }
    }
    if (s.kind === 'ring' && s.age > .45) return false;
    if (s.x < State.camX-40 || s.x > State.camX+W+40 || s.age > 2.5) return false;
    if (collide(s) || s.y + s.radius >= GROUND_BASE && s.gravity) {
      impact(s);
      return false;
    }
    return true;
  }

  function updateDog(p, dt) {
    dog.age += dt;
    dog.bite -= dt;
    if (dog.age > 4.8) {
      burst(dog.x, dog.y-8, 9, primary.bibi.color);
      dog = null;
      return;
    }
    // Bodyguards always have priority over the club owner.
    let target, nearest = Infinity;
    for (const en of targets()) {
      if (en.flight>0 || en.protected || en.entering || en.carried) continue;
      const dx = en.x + en.w/2 - dog.x;
      if (en.x+en.w < State.camX || en.x > State.camX+W) continue;
      const distance = Math.abs(dx) + (en === State.boss ? W : 0);
      if (distance < nearest) { nearest = distance; target = en; }
    }
    const dx = target ? target.x+target.w/2-dog.x : p.x+p.w/2+22*p.facing-dog.x;
    const dy = (target ? target.y+target.h : GROUND_BASE)-dog.y;
    dog.running = Math.abs(dx) > (target ? 16 : 2);
    dog.dir = target || dog.running ? Math.sign(dx) || dog.dir : p.facing;
    if (dog.running) dog.x += clamp(dx, -220*dt, 220*dt);
    dog.y += clamp(dy, -190*dt, 190*dt);
    if (State.level.smash) Smash.strike(dog,{x:dog.x-13,y:dog.y-12,w:26,h:12},4);
    if (target && Math.abs(dx) <= 20 && Math.abs(dy) <= 12 && dog.bite <= 0) {
      dog.bite = .46;
      strike('bibi', target, 1.25, dog.x, true);
      burst(dog.x+17*dog.dir, dog.y-12, 5, '#ff99bb');
    }
  }

  // One stream of twelve puppies, staggered by speed and depth. Each
  // gets one bite per opponent per crossing, even during a frame freeze.
  function runPack(dt) {
    const group=targets();
    for(const pup of pack) {
      pup.age+=dt;
      pup.bite-=dt;
      pup.x+=pup.dir*pup.speed*dt;
      const edge=pup.dir>0 ? State.camX+W+16 : State.camX-16;
      if ((pup.x-edge)*pup.dir>0) {
        pup.x-=pup.dir*(W+32);
        pup.struck.clear();
      }
      const hop=Math.max(0,Math.sin(pup.age*9))*9;
      pup.y=GROUND_BASE+4*pup.lane-hop;
      if (pup.x<State.camX || pup.x>State.camX+W) continue;
      for(const e of group) {
        if (!e.alive || pup.struck.has(e) || e.protected || e.flight>0 || e.carried ||
            e.x>=State.camX+W || e.x+e.w<=State.camX) continue;
        if (aabb({x:pup.x-9,y:pup.y-12,w:18,h:12},e)) {
          pup.struck.add(e);
          pup.bite=.46;
          strike('bibi',e,pup.damage,pup.x,false);
        }
      }
    }
  }

  function update(dt) {
    stormDelay=Math.max(0,stormDelay-dt);
    const p=State.player;
    if (p?.alive && p.hero==='marco' && !p.inVehicle && shootHeld()) {
      if (charge<chargeTime) {
        charge=Math.min(chargeTime,charge+dt);
        if (charge===chargeTime) {
          burst(p.x+p.w/2,p.y-7,7,'#ffed85');
          AudioFX.ui();
        }
      }
    } else if (charge>0) release(p);
    if (pack.length) {
      if (!Night.active() || !p?.alive) pack=[];
      else runPack(dt);
    }
    if (swing && (swing.age+=dt) >= .55) swing = null;
    if (volley) {
      volley.age += dt;
      const i = 4-volley.remaining;
      if (volley.age >= .24+i*.10) {
        launch(State.player, 106+46*i, 3, 5, {special:true, gravity:432, vy:-102-20*i});
        if (--volley.remaining === 0) volley = null;
      }
    }
    shots = shots.filter(s => updateShot(s, dt));
    for (const f of fires) {
      f.age += dt;
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick += .36;
        for (const en of targets()) {
          if (en.y+en.h >= GROUND_BASE-16 && Math.abs(en.x+en.w/2-f.x) <= 36+en.w/2)
            strike('arty', en, 1, f.x, true);
        }
      }
    }
    fires = fires.filter(f => f.age < 2.35);
    if (dog) updateDog(State.player, dt);
    if (cow) updateCow(dt);
    if (bell && (bell.age+=dt) >= .2) bell = null;
  }

  // Sprites use the same logical pixel grid as the fighters, including at 6x scale.
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function glint(x, y, color) {
    rect(x-2,y,5,1,color);
    rect(x,y-2,1,5,color);
    rect(x,y,1,1,white);
  }

  function stamp(rows, palette, x, y) {
    rows.forEach((row,i) => {
      for (let j=0; j<row.length; ++j) {
        const color = palette[row[j]];
        if (color) rect(x+j,y+i,1,1,color);
      }
    });
  }

  // Rasterize the recurring sprites once. Multiple waves and projectiles
  // can be on screen at once during a boost.
  function sprite(rows,colors) {
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(...rows.map(row=>row.length));
    canvas.height=rows.length;
    const g=canvas.getContext('2d');
    rows.forEach((row,y)=>{
      for(let x=0;x<row.length;x++) {
        const color=colors[row[x]];
        if (!color) continue;
        g.fillStyle=color;
        g.fillRect(x,y,1,1);
      }
    });
    return canvas;
  }

  const note = [
    '    ###   ',
    '    #wo## ',
    '    #wwwo#',
    '    #w#ow#',
    '    #w# # ',
    '    #w#   ',
    '  ###w#   ',
    ' #wwwwo#  ',
    '#wwwwwo#  ',
    '#wwwwo#   ',
    ' #ooo#    ',
    '  ###     '
  ];
  const highNote = [
    '   ### ',
    '   #wo#',
    '   #w# ',
    ' ###w# ',
    '#wwwwo#',
    '#wwwo# ',
    ' ###   '
  ];
  const axe = [
    '    ##   #    ',
    '   #tt###w#   ',
    '    #t#bwww#  ',
    '    ##bwwbbw# ',
    '   #bbwwbbbdw#',
    '    #bwbdddbw#',
    '     ##dddbww#',
    '     #t##bww# ',
    '    #ta# #w#  ',
    '   #ta#   #   ',
    '  #ta#        ',
    ' #ta#         ',
    '#aa#          ',
    ' ##           '
  ];
  const slipper = [
    '         ####  ',
    '     ####wwpw# ',
    '  ###wwpppwwpw#',
    ' #wpppppwppppw#',
    '#wpppppwpppprw#',
    '#wrrrrrwwwrrw# ',
    ' #wwwwwwwww##  ',
    '  #########    '
  ];
  const bottle = [
    '   ###   ',
    '  #ttt#  ',
    '   #wg#  ',
    '   #wg#  ',
    '  #wwgg# ',
    ' #wggggg#',
    ' #wggggg#',
    ' #wtwwtg#',
    ' #wtrrtg#',
    ' #wttttg#',
    ' #wggggg#',
    ' #gggggg#',
    '  ###### '
  ];
  const palette = {'#':ink,w:white,t:'#ffc26a',a:'#ac5230',b:'#9ad8ef',d:'#478cba',p:'#ff78b3',r:'#c31362',g:'#25b779'};

  const staff=['#ff79ca','#ffb650','#fffa99','#66ffdf','#9cd2ff'].map(col=>({
    col, tone:sprite(note,{'#':ink,w:col,o:white}), echo:sprite(highNote,{'#':ink,w:white,o:col})
  }));

  function musicStorm(s) {
    // A vertical spiral of coloured notes with a five-line staff trailing it.
    const width=Math.min(76,Math.round(s.age*225));
    for(let i=0;i<staff.length;i++) {
      const y=i*13-40, phase=s.age*17+i*1.4;
      const {col,tone,echo}=staff[i];
      for(let j=1;j<=width;j+=3) {
        rect(-j,y+Math.sin(phase-j*.12)*7,3,1,col);
      }
      const x=12*Math.cos(phase), h=y+7*Math.sin(phase);
      ctx.drawImage(tone,Math.round(x)-5,Math.round(h)-6);
      if (width>24) {
        ctx.drawImage(echo,Math.round(-23-x*.6),Math.round(y-4+Math.cos(phase)*7));
        glint(18-x*.5,y-7,col);
      }
    }
  }

  function music(s) {
    if (s.kind==='storm') return musicStorm(s);
    if (!s.special) {
      const tones = ['#61ffef','#faff78','#ffa0f0'];
      const bass=s.index%4===3;
      const tint = bass ? '#ffcf47' : tones[s.index%3];
      if (bass) {
        rect(-18,1,12,2,tint);
        rect(-14,5,12,1,white);
        glint(6,-5,tint);
      }
      for (let i=1; i<=s.power; i++) {
        const y = -Math.round(s.topNote*i/s.power);
        const c = tones[(s.index+i)%3];
        const x = i%2 ? -4 : 1;
        rect(x-12,y,10,1,c);
        rect(x-16,y,2,1,white);
        stamp(highNote,{'#':ink,w:c,o:white},x-3,y-4);
      }
      if (s.power === 3) glint(3,-s.topNote-3,white);
      glint(-10,-2,tint);
      stamp(note,{'#':ink,w:tint,o:white},-5,-6);
      return;
    }
    const colors = ['#f273e8','#ffab86','#ffeb8b','#7cffe2','#83dfff'];
    const length = Math.min(108, Math.floor(s.age*218));
    const wave = x => Math.sin(x*.09+s.age*14)*8;
    for (let i=0; i<5; i++) {
      for (let j=0; j<length; j+=2) {
        rect(-j,wave(j)+i*4-8,2,1,colors[i]);
      }
    }
    for (let j=0; j<=length; j+=16) {
      stamp(note,{'#':ink,w:colors[(j/16)%5],o:white},-j-4,wave(j)-6+(j%48)/3-5);
      glint(-j,wave(j)-14,white);
    }
    rect(2,-16,2,32,white);
    rect(6,-12,1,24,'#ffd8f7');
    glint(3,16,'#ffde46');
  }

  function speech(text, y) {
    const n = text.length*3+2;
    const paper = '#fff7ae';
    rect(-n-1,y-6,2*n+2,13,ink);
    rect(-n-2,y-4,2*n+4,9,ink);
    rect(-n,y-5,2*n,11,paper);
    rect(-n+2,y+5,4,3,ink);
    rect(-n+3,y+5,2,2,paper);
    drawPixelText(text,0,y-3,{align:'center',shadow:false,color:ink});
  }

  // The gold cap and round red label match Uli's crew preview. Cache the
  // sprite as one image so the glass stays solid as it tumbles.
  const glassColors = {'#':ink, w:white, t:'#ffb331', l:'#80ffbb', g:'#14b478',
    d:'#095e52', c:'#ffeaa3', r:'#ce254a'};
  const goldColors={...glassColors,g:'#fba321',d:'#c94817',l:'#fff365',r:'#cc2265'};
  const glassShape=[
    '  #####  ',
    '  #wtt#  ',
    '  #lgd#  ',
    '  #wtc#  ',
    '  #lgd#  ',
    '  #lgd#  ',
    ' #wlggd# ',
    '#wlggggd#',
    '#wlggggd#',
    '#wctttct#',
    '#wcrrrct#',
    '#crrwrrt#',
    '#crwwwrt#',
    '#crrwrrt#',
    '#wcrrrct#',
    '#wlgcggd#',
    '#lgggggd#',
    '#dgllgdd#',
    ' ####### '
  ];
  const glass=sprite(glassShape,glassColors), goldGlass=sprite(glassShape,goldColors);

  function drawBottle(s) {
    const green = s.gold ? '#ffce37' : primary.uli.color;
    if (s.kind === 'shard') {
      // The fan has a single hitbox and can only tag one more target.
      for (let i=-2;i<=2;i++) {
        const y = Math.round(i*s.radius/2), x = -Math.abs(i)*2;
        rect(x-4,y,6,1,green);
        rect(x-1,y-1,3,2,white);
        rect(x,y+1,1,1,s.power===3?'#ffc34a':green);
      }
      return;
    }
    const travel = s.age*Math.max(1,Math.abs(s.vx));
    if (s.bonus && !s.gold) ctx.scale(.74,.74);
    if (s.gold) {
      glint(Math.sin(s.age*20)*9,-7,'#fff79d');
      glint(-7,6,'#ffd33a');
    }
    for (let i=1;i<=3+s.power;i++) {
      const dx = 6+i*3;
      if (dx>travel) break;
      const y = Math.round(-dx*s.vy/Math.max(110,Math.abs(s.vx))+2*Math.sin(i*1.6+s.age*28));
      rect(-dx,y,2,i<3?2:1,i%2?green:white);
    }
    if (s.power) rect(-19,0,10,1,green);
    if (s.power>=2) glint(-9,-6,white);
    if (s.power===3) glint(-13,5,'#ffca46');
    ctx.rotate(-.39 + travel*.035);
    ctx.drawImage(s.gold?goldGlass:glass,-4,-9);
  }

  const dragonHead=[
    '  ###         ##           ',
    '  #aw##     ##w#           ',
    '   #aww##  #wa#  ###       ',
    ' ## #abw###ba####ww#       ',
    ' #a##bbbabbbaaa##a#        ',
    '  #aabbbaaaawwwwa#         ',
    '   #bbaaabbbbaaaa#    ###  ',
    ' ###bbaabb#www#baa####aaa# ',
    ' #aaabaabb##rrw#baaaawwaa# ',
    '  #aabaaabb###baaabbba#ab# ',
    '   ##bbaaaabbbaaaabbbaabb# ',
    '   #abbaaabb#############  ',
    '  #abbbaabb#ww#rrrrr#w#    ',
    ' #aabbbbaabb#w#rrrrrr#     ',
    ' ###bbaabbaab#rrr#######   ',
    '  #aaaabbbaaa####baaaab#   ',
    '  ###aaa##baaaaaaaaaab#    ',
    '    #ba#  ############     ',
    '    #a#                    ',
    '    ##                     '
  ];
  const dragonSprites=[['#53fce3','#7054e8'],['#ffe567','#fc631b']].map(([light,deep])=>({
    light, deep, head:sprite(dragonHead,{'#':ink,w:white,a:light,b:deep,r:'#ff225a'})
  }));
  function drawDragon(s) {
    const scale=s.charged?1.35:1;
    const {light,deep,head}=dragonSprites[s.charged?1:0];
    const length=Math.min(s.charged?78:56,s.age*Math.abs(s.vx)/scale);
    ctx.scale(scale,scale);
    for(let j=Math.floor(length/3);j>0;j--){
      const y=Math.sin(j*.62-s.age*27)*Math.min(10,j*1.1);
      const h=Math.max(1,Math.round(7-j*.22));
      const x=-7-j*3;
      rect(x,y-h-1,5,2*h+2,ink);
      rect(x,y-h,4,2*h,deep);
      rect(x,y-h,4,h,light);
      rect(x,y-h,3,1,white);
      if (j%3===0) {
        rect(x-2,y-h-3,3,3,light);
        rect(x-3,y-h-4,2,1,white);
      }
    }
    ctx.drawImage(head,-14,-11);
    glint(14,2,'#fff7ad');
    for(let i=0;i<3;i++) {
      const a=s.age*17+i*2.1;
      glint(Math.sin(a)*14-8,Math.cos(a)*13,light);
    }
  }

  function drawCharge(p) {
    const ready=charge>=chargeTime;
    const x=p.x+p.w/2, y=p.y-(Night.status().counter>0?31:9);
    const color=ready?'#ffda42':'#da9aff';
    const n=Math.floor(8*charge/chargeTime);
    for(let i=0;i<8;i++) {
      const a=State.runTime*3+i*Math.PI/4;
      const dx=Math.cos(a)*7,dy=Math.sin(a)*6;
      rect(x+dx-1,y+dy-1,3,3,ink);
      rect(x+dx-1,y+dy-1,2,2,i<n?color:'#754c99');
    }
    if (ready) {
      glint(x,y,white);
      glint(x+12*Math.sin(13*State.runTime),y-6,color);
    }
  }

  function psychic(s) {
    if (s.kind==='dragon') return drawDragon(s);
    if (!s.special) {
      // A blinking eye of light, with an expanding wake.
      const offset = Math.round(s.age*40)%8;
      if (s.power) {
        rect(-24-offset,0,21+offset,1,'#ba71ff');
        rect(-16,-1,11,2,white);
        if (s.power >= 2) {
          for (const sign of [-1,1]) {
            const y = sign*(7+Math.round(2*Math.sin(s.age*23)));
            rect(-4,y,8,1,'#7bffff');
            rect(-1,y+sign,2,2,white);
          }
        }
        if (s.power === 3) {
          rect(-16,-3,30,1,'#ff95f5');
          rect(-16,3,30,1,'#ff95f5');
          glint(11,0,'#8cffff');
        }
      }
      rect(-9-offset,-2,1,4,'#d562ff');
      rect(-9,-2,2,5,'#ff9bff');
      for (let i=0; i<5; i++) rect(-8+i*2,-i,16-i*4,2*i+1,ink);
      for (let i=0; i<4; i++) rect(-7+i*2,-i,14-i*4,2*i+1,s.power===3 ? '#69f6ff' : '#e677ff');
      rect(-3,-3,6,6,white);
      rect(-1,-2,3,5,'#622bcd');
      rect(0,-2,2,2,white);
      return;
    }
    const pulse = Math.floor(s.age*28);
    for (let i=-5; i<=5; i++) {
      const length = 22 + (i*15+100+pulse*11)%21 - Math.abs(i)*3;
      rect(-length,i*2,length,2,i%2 ? '#1e57e6' : '#1da5ff');
      rect(-length-6,i*2,3,1,'#8ff8ff');
    }
    for (const [r,c] of [[15,'#142a99'],[14,'#307efa'],[12,'#18edff'],[10,white],[8,'#7cfcff'],[6,white]]) {
      for (let y=-r; y<=r; y++) {
        const w = Math.round(Math.sqrt(r*r-y*y));
        rect(-w,y,w*2+1,1,c);
      }
    }
    for (let i=0; i<6; i++) {
      const phase = s.age*11+i*Math.PI/3;
      glint(16*Math.sin(phase),16*Math.cos(phase),i%2 ? '#48f3ff' : white);
    }
  }

  function flame(x, y, h) {
    rect(x-2,y-h,5,h,'#ea364b');
    rect(x-1,y-h+2,4,h-2,'#ff7c2c');
    rect(x,y-h-3,2,5,'#ff7c2c');
    rect(x,y-h+4,2,h-4,'#ffff8c');
    rect(x-1,y-2,3,2,white);
  }

  function drawShot(s) {
    ctx.save();
    ctx.translate(Math.round(s.x), Math.round(s.y));
    ctx.scale(s.dir,1);
    switch (s.hero) {
      case 'lucky': music(s); break;
      case 'nora': {
        // A bell-shaped shockwave that widens as it travels.
        const r = 6+s.age*22;
        ctx.globalAlpha = Math.max(0,1-s.age/.45);
        for (const [k,c] of [[1,'#ffd45c'],[.66,'#fff2c8']]) {
          ctx.strokeStyle = c; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(-4,0,r*k,-1.1,1.1); ctx.stroke();
        }
        break;
      }
      case 'marco': psychic(s); break;
      case 'uli':
        if (!s.special) { drawBottle(s); break; }
        rect(-6,-4,12,8,ink);
        rect(-4,-6,8,12,ink);
        rect(-5,-3,10,6,'#555381');
        rect(-3,-5,6,10,'#555381');
        rect(0,-2,4,5,'#332853');
        rect(-3,-3,3,2,white);
        rect(1,-6,4,2,'#ff8e61');
        glint(4,-7+Math.sin(s.age*36),'#ffe77d');
        break;
      case 'arty':
        if (s.special) {
          ctx.rotate(.45+s.vy*.005);
          stamp(bottle,palette,-5,-6);
          flame(-1,-6,6+Math.round(Math.sin(s.age*30)*2));
        } else {
          rect(-13,-3,6,1,'#ffbd6b');
          rect(-10,1,5,1,white);
          ctx.rotate(Math.floor(s.age*30)*Math.PI/4);
          stamp(axe,palette,-7,-7);
        }
        break;
      case 'bibi':
        if (s.power) {
          for (let i=0; i<6; i++) {
            const a = s.age*23-i*.35;
            const x = Math.round(Math.cos(a)*9), y = Math.round(Math.sin(a)*9);
            const c = i<2 ? white : '#ff6fb1';
            rect(x,y,2,2,c);
            if (s.power >= 2) rect(-x,-y,2,2,c);
          }
          if (s.power === 3) {
            stamp([' pp pp ','pwwpppp','ppppppp',' rpppr ','  rpr  ','   r   '],
              palette,-20,Math.round(Math.sin(s.age*18)*4)-3);
          }
        }
        glint(-10,-3,'#ff69aa');
        ctx.rotate(Math.floor(s.age*(s.power ? 29 : 18))*Math.PI/4);
        stamp(slipper,palette,-7,-4);
        break;
    }
    ctx.restore();
  }

  // The ears, feet, tail, bounce and bite lunge animate independently.
  function drawDog(dog,mini=false) {
    const phase = dog.age * 30;
    const paw = dog.running ? Math.round(Math.sin(phase)*2) : 0;
    const lunge = dog.bite > .28 ? Math.sin((.46-dog.bite)*17) : 0;
    const brown = mini ? ['#ba612e','#8e4126','#622922'][dog.lane] : '#914525';
    const light = mini ? '#e58542' : '#d77939', dark = '#5e2f24';
    ctx.save();
    ctx.translate(Math.round(dog.x), Math.round(dog.y));
    const scale=mini ? .56+.05*dog.lane : 1;
    ctx.scale(dog.dir*scale,scale);
    rect(-12,-1,26,2,'#180f2777');
    if (!mini && dog.age>4.3) ctx.globalAlpha = Math.max(0,(4.8-dog.age)*2);
    ctx.translate(Math.round(lunge*5), -Math.round(lunge*6+Math.abs(paw)));
    for (const x of [-9,7]) {
      rect(x-paw-2,-5,3,5,dark);
      rect(x+paw,-5,3,5,ink);
      rect(x+paw+1,-4,2,3,brown);
      rect(x+paw+1,-2,3,2,light);
    }
    // Wagging tail, long low body, collar and brass tag.
    rect(-16,-9,6,3,ink);
    rect(-18,-11+paw,4,4,ink);
    rect(-17,-10+paw,2,3,light);
    rect(-15,-8,4,1,brown);
    rect(-12,-10,24,8,ink);
    rect(-13,-9,24,5,ink);
    rect(-11,-9,22,6,dark);
    rect(-11,-9,22,4,brown);
    rect(-9,-9,16,1,light);
    rect(7,-12,5,7,brown);
    rect(7,-10,6,2,'#ff397a');
    rect(11,-8,2,2,'#ffde58');
    // Long muzzle and floppy ear.
    rect(6,-18,10,8,ink);
    rect(5,-16,12,5,ink);
    rect(7,-17,8,6,brown);
    rect(8,-17,7,1,light);
    rect(12,-14,9,5,ink);
    rect(12,-13,7,3,light);
    rect(18,-14,3,2,ink);
    rect(13,-16,2,3,ink);
    rect(13,-16,1,1,white);
    rect(4,-16+paw,6,8,ink);
    rect(5,-15+paw,4,6,dark);
    rect(5,-15+paw,1,4,light);
    rect(15,-10,2,lunge>0 ? 4 : 2,'#ff89ac');
    if (lunge > 0) glint(23,-13,'#fff787');
    if (mini ? lunge>0 : (dog.age<.7 || dog.age>4.2)) {
      rect(-4,-19,3,3,'#ff6190');
      rect(0,-19,3,3,'#ff6190');
      rect(-3,-17,5,2,'#ff6190');
      rect(-2,-15,3,1,'#ff6190');
      rect(-1,-14,1,1,'#ff6190');
    }
    ctx.restore();
  }

  // Berta, drawn with Grok: three gallop frames and a head-down ram (assets/cow.webp).
  // [x, y, w, h, centre x, hoof line] per frame; the pixel cow below only shows while it loads.
  const cowFrames = [[4,4,557,250,278,249],[565,4,530,262,264,261],[1099,4,564,259,282,258],[1667,4,508,262,254,261]];
  const cowScale = 40/250;
  const cowSheet = new Image();
  cowSheet.src = 'assets/cow.webp?v=2';
  function drawCow(c) {
    const frame = c.ram>0 ? 3 : Math.floor(c.age*11)%3;
    ctx.save();
    ctx.translate(Math.round(c.x), Math.round(c.y));
    ctx.scale(c.dir,1);
    rect(-32,-1,64,2,'#180f2777');
    if (cowSheet.complete && cowSheet.naturalWidth) {
      const [sx,sy,sw,sh,cx,foot] = cowFrames[frame], k = cowScale;
      ctx.drawImage(cowSheet,sx,sy,sw,sh,Math.round(-cx*k),Math.round(-foot*k),Math.round(sw*k),Math.round(sh*k));
    } else {
      const leg = [[2,-2],[0,0],[-2,2],[0,0]][frame], bob = frame%2;
      const hide='#f4ecdc', brown='#8a4a22', dark='#4a2614';
      ctx.translate(0,-bob);
      for (const [x,o] of [[-18,leg[0]],[-12,leg[1]],[10,leg[1]],[16,leg[0]]]) {
        rect(x+o,-10,4,10,ink); rect(x+o+1,-9,2,7,hide); rect(x+o,-2,4,2,dark);
      }
      rect(-24,-26,44,17,ink); rect(-23,-25,42,15,hide);
      rect(-20,-25,12,9,brown); rect(-2,-22,10,8,brown); rect(10,-25,8,6,brown);
      rect(-27,-26,4,2,ink); rect(-29,-25,2,8,dark);
      rect(16,-32,14,14,ink); rect(17,-31,12,12,brown); rect(25,-24,6,6,'#f3a6a0');
      rect(27,-22,1,1,ink); rect(29,-22,1,1,ink);
      rect(18,-28,3,2,'#ff3030');
      rect(16,-35,2,4,'#efe1b6'); rect(24,-35,2,4,'#efe1b6');
      rect(17,-18,6,3,'#d8342c'); rect(18,-15,5,5,'#e8b83a'); rect(19,-11,3,1,dark);
      if (frame===3) { rect(31,-27,3,1,white); rect(32,-25,4,1,white); }
    }
    ctx.restore();
    if (c.age < .6) {
      ctx.save(); ctx.translate(Math.round(c.x), Math.round(c.y-48));
      speech('MUUUH!',-18); ctx.restore();
    }
  }

  function drawBell(p) {
    if (!p?.alive) return;
    const t = bell.age/.2, x = p.x+p.w/2, y = p.y+p.h*.42;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(bell.dir,1);
    ctx.globalAlpha = Math.max(0,1-t);
    ctx.strokeStyle = bell.third ? '#fff2c8' : '#ffd45c';
    ctx.lineWidth = bell.third ? 3 : 2;
    ctx.beginPath();
    ctx.arc(2,0,bell.reach*(.55+.45*t),-1.25+.6*t,.35+.6*t);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.save();
    for (const f of fires) {
      const radius = Math.min(34, Math.floor(90*(2.35-f.age)));
      for (let x=-radius; x<=radius; x+=4) {
        const h = Math.round(10+4*Math.sin(f.age*20+x*5)+2*Math.sin(f.age*14-x));
        flame(f.x+x,GROUND_BASE,h);
        rect(f.x+x+2,GROUND_BASE-h-6,1,2,'#ffdc62');
      }
    }
    for (const s of shots) drawShot(s);
    if (volley) {
      const p = State.player;
      ctx.save();
      ctx.translate(Math.round(p.x+p.w/2), Math.round(p.y+p.h*.2));
      speech('SNIFF!',-18);
      ctx.scale(p.facing,1);
      for (let i=0; i<15; i++) {
        const r = (1+i/15-volley.age*2.7)%1;
        if (r>0) rect(6+18*r,3+Math.sin(i*2)*r*7,2,1,white);
      }
      ctx.restore();
    }
    if (dog) drawDog(dog);
    if (cow) drawCow(cow);
    if (bell) drawBell(State.player);
    for(const pup of pack) {
      if (pup.x>=State.camX-14 && pup.x<=State.camX+W+14) drawDog(pup,true);
    }
    if (charge>0 && State.player?.alive) drawCharge(State.player);
    ctx.restore();
  }

  return {fire, release, special, update, draw, reset, upgradeName, closePose};
})();
