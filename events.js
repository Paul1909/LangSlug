// Optional street encounters. They never own the camera or act as exit gates.
// Coordinates for physics and effects are in the world. Paint in screen space.
const StreetEvents = (() => {
  const sections = [0,1,2,3,5]; // Reserve the viaduct for the roadblock.
  const cards = {
    inspector: ['TICKET CHECK', 'RUN RIGHT!',            '#ffc555'],
    cyclist:   ['BIKE COURIER', 'JUMP OVER THE BIKE!',   '#59ffe2'],
    trolley:   ['BEER CART',    'DUCK TO SEND IT BACK!', '#f2d973'],
    raid:      ['POLICE RAID',  'BEAT BOTH COPS!',       '#84dcff'],
    stag:      ['STAG PARTY',   'JUMP FOR THE BOUQUET!', '#ff96da'],
    rat:       ['RAT KING',     'LAND ON THE CROWN!',    '#ffbc45'],
    kebab:     ['KEBAB STAND',  'DUCK AT THE STALL!',    '#8ffb7c'],
    tram:      ['TRAM 8',       'JUMP OVER THE SPARK!',  '#9ee9ff'],
    pensioner: ['NOISE ALERT',  'DUCK!',                 '#ff9d68']
  };
  const kinds = Object.keys(cards).slice(1);
  const center = p => p.x + p.w/2;
  const feet = p => p.y + p.h;
  const startOf = i => i*Street.block + W;
  const ink='#100b20', cream='#fff6db', gold='#ffd45c', sky='#91eaff';
  const copy = a => a.map(item=>({...item}));
  function shuffle(values) {
    const bag=values.slice();
    for (let i=bag.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    return bag;
  }

  let plan=[], seen=[], won=[], event=null, ground;
  function reset() {
    ground=GROUND_BASE;
    event=null;
    seen=[]; won=[];
    // A short preset is also useful when sharing a specific arcade challenge.
    const preset = (new URLSearchParams(location.search).get('events') || '')
      .split(',').filter((k,i,a)=>kinds.includes(k) && i===a.indexOf(k)).slice(0,3);
    if(preset.length) State.missionStats.preset=true;
    const n=2+Math.floor(Math.random()*2);
    const rooms=preset.length ? sections.slice(0,preset.length) : shuffle(sections).slice(0,n).sort((a,b)=>a-b);
    const queue=preset.length ? preset : shuffle(kinds);
    plan=[{kind:'inspector',section:-1},...rooms.map((section,i)=>({kind:queue[i],section}))];
  }
  function status() {
    return {plan:copy(plan),active:event?.kind || null,seen:seen.slice(),won:won.slice()};
  }

  function start(slot) {
    const {kind,section}=slot;
    seen.push(kind);
    const origin=startOf(section);
    const e=event={kind,section,origin,t:0,x:origin+215,y:ground,passed:new Set(),end:8};
    if (section>=0) State.missionStats.eventsSeen=(State.missionStats.eventsSeen||0)+1;
    if (kind==='inspector') {
      e.x=16;
      e.end=5;
    } else if (kind==='raid') {
      // Real patrols take the regular damage and scoring path. They flee on
      // leaving this block, exactly like any other police patrol.
      e.squad=[65,161].map((offset,index)=>{
        spawnFromDef({type:'patrol',kind:'police',variant:0,section,
          x:origin+offset,y:ground-34,low:index===0,recovery:index*.72+.3,
          porch:{sill:160,width:32,top:113,offset:index===0?-29:32,tint:sky}});
        return State.entities[State.entities.length-1];
      });
      e.end=5;
      AudioFX.siren(false);
    } else if (kind==='rat') {
      e.x=origin+177;
      e.end=5;
      AudioFX.dent();
    } else if (kind==='kebab') {
      e.x=origin+217;
      AudioFX.pickup();
    } else {
      e.x=origin+(kind==='pensioner' ? 254 : 325);
      e.end=5;
      if (kind==='tram') AudioFX.engine();
      else AudioFX.ui();
    }
  }

  function reward(e,p,points,meter,line) {
    if (e.result) return;
    won.push(e.kind);
    if (e.section>=0) State.missionStats.eventsWon=(State.missionStats.eventsWon||0)+1;
    e.end=Math.min(e.end,e.t+1.3);
    const previous=State.score;
    addScore(points);
    e.result=line+'   +'+(State.score-previous);
    Night.gain(meter);
    burst(center(p),p.y+8,12,cards[e.kind][2]);
    AudioFX.pickup();
  }
  function lose(e,p,amount,line) {
    const lost=Math.min(State.score,amount);
    State.score-=lost;
    floatText(center(p)-24,p.y-10,line+(lost?' -'+lost:''),'#ff9586');
    AudioFX.dent();
  }

  function inspector(e,party,lead,dt) {
    if (e.result) {e.x-=90*dt;return;}
    if (e.t<.72) return;
    e.x+=dt*(e.t<2.2 ? 84 : 99);
    if (center(lead)>=300 || center(lead)-e.x>150) {
      reward(e,lead,200,5,'ESCAPED!');
      return;
    }
    for (const p of party) {
      if (Math.abs(center(p)-e.x)>13 || feet(p)<ground-23) continue;
      State.missionStats.fines=(State.missionStats.fines||0)+90;
      e.result='NO TICKET!   CHF 90';
      lose(e,p,90,'FINE');
      e.end=e.t+1;
      return;
    }
  }

  // Give the player a little more than a second to read the cue before
  // moving traffic enters the action lane. Evaluate a crossing once per player.
  function traffic(e,party,dt) {
    const tram=e.kind==='tram', cart=e.kind==='trolley', granny=e.kind==='pensioner';
    const run=tram?188:cart?125:granny?166:153;
    const launch=granny?1.57:1.12;
    if (!e.departed && e.t>=launch) {
      e.departed=true;
      if (tram) AudioFX.heavy();
      else if (granny) AudioFX.slash();
      else AudioFX.ui();
    }
    if (!e.departed) return;
    if (e.returned) {
      e.x+=dt*245;
      for (const en of State.entities) {
        if (en.section!==e.section || en.type!=='enemy' || !en.alive ||
            en.x>=State.camX+W || en.x+en.w<State.camX ||
            Math.abs(center(en)-e.x)>15 || feet(en)<ground-16 || e.passed.has(en)) continue;
        e.passed.add(en);
        damageEnemy(en,5,e.x-10);
        burst(e.x,ground-12,6,gold);
      }
      return;
    }
    e.x-=dt*run;
    const flight=clamp((e.t-launch)/.34,0,1);
    e.y=granny ? ground-29-42*(1-flight)*(1-flight) : ground;
    for (const p of party) {
      if (e.passed.has(p) || Math.abs(center(p)-e.x)>(granny?7:tram?10:14)) continue;
      if (granny && flight<.82) continue;
      e.passed.add(p);
      if (cart && p.crouch) {
        e.returned=true;
        reward(e,p,375,10,'RETURNED!');
        AudioFX.glass();
        break;
      }
      const avoided = granny ? (p.crouch || feet(p)<e.y-3) :
        feet(p)<ground-(tram?10:cart?17:25);
      if (avoided) {
        Night.dodge(e,p);
        if (!cart) reward(e,p,tram?450:granny?275:325,0,tram?'CLEAR!':granny?'SHHH!':'NICE JUMP!');
      } else {
        if (tram || e.kind==='cyclist') Night.hurt(p,1);
        else lose(e,p,cart?120:100,cart?'DEPOSIT':'QUIET!');
        burst(e.x,granny?e.y:ground-12,8,cards[e.kind][2]);
      }
      if (!e.result) e.end=Math.min(e.end,e.t+(tram?1.55:.8));
    }
  }

  function tick(dt) {
    if (State.mode!=='PLAY' || State.mission!==0 || Night.practice() ||
        Bus.hidden()) return;
    if (State.level.route.active || State.boss) {event=null;return;}
    const party=Night.players();
    if (!party.length) return;
    const lead=party.reduce((a,b)=>center(a)>center(b)?a:b);
    const x=center(lead);
    if (event && (event.section<0 ? x>=W-20 : x>event.origin+W || x<event.origin-210)) event=null;
    if (!event) {
      const slot=plan.find(({kind,section})=>!seen.includes(kind) && (section<0 ?
        x<145 : x>=startOf(section)-28 && x<=startOf(section)+50));
      if (!slot) return;
      start(slot);
    }
    const e=event;
    e.t+=dt;
    switch (e.kind) {
      case 'inspector':
        inspector(e,party,lead,dt);
        break;
      case 'raid':
        if (e.t>=.4 && !e.siren) { AudioFX.siren(true);e.siren=true; }
        if (e.squad.every(en=>en.hp<=0)) reward(e,lead,500,10,'ROAD CLEAR!');
        break;
      case 'kebab':
        if (e.result) break;
        for (const p of party) if (Math.abs(center(p)-e.x)<26 && p.crouch) {
          State.missionStats.extraHp=1;
          p.maxHp++;
          p.hp=Math.min(p.hp+2,p.maxHp);
          p.grenadeCd=0;
          State.missionStats.kebabs++;
          SoundStage.cue('kebab',p);
          reward(e,p,200,0,'+1 MAX HP • C READY');
          break;
        }
        break;
      case 'rat': {
        const t=Math.max(0,e.t-.46);
        e.y=ground+22*(1-clamp(t/.42,0,1));
        if (t<.42 || e.result) break;
        e.x-=dt*(t>1.6?126:28);
        for (const p of party) {
          if (Math.abs(center(p)-e.x)>23 || feet(p)<ground-27 || e.passed.has(p)) continue;
          e.passed.add(p);
          if (p.vy>0 && feet(p)<ground-9) {
            p.vy=-3.95;
            p._airJumpReady=true;
            reward(e,p,600,15,'CROWN TAKEN!');
            break;
          } else lose(e,p,140,'RAT!');
        }
        break;
      }
      case 'stag': {
        e.x=e.origin+302-e.t*69;
        const arc=clamp((e.t-.8)/2.5,0,1);
        e.bx=e.x+Math.sin(arc*Math.PI)*22;
        e.by=ground-28-30*Math.sin(arc*Math.PI);
        if (!e.result && arc>0 && arc<1) for (const p of party) {
          if (p.onGround || Math.abs(center(p)-e.bx)>17 || p.y>e.by+9 || feet(p)<e.by-8) continue;
          reward(e,p,400,20,'CAUGHT IT!');
          p.invuln=Math.max(p.invuln,1.5);
          break;
        }
        break;
      }
      default: traffic(e,party,dt);
    }
    if (e.t>=e.end) event=null;
  }

  const r=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
  const panel=(x,y,w,h,c)=>{r(x-1,y-1,w+2,h+2,ink);r(x,y,w,h,c);};
  function label(s,x,y,size,c=cream) {
    ctx.font='bold '+size+'px monospace';
    ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.fillStyle=c;ctx.fillText(s,Math.round(x),Math.round(y));
  }
  function line(ax,ay,bx,by,c,w=1) {
    const steps=Math.ceil(Math.hypot(bx-ax,by-ay));
    for (let i=0;i<=steps;i++) {
      const f=i/(steps||1);
      r(ax+(bx-ax)*f,ay+(by-ay)*f,w,w,c);
    }
  }
  function person(kind,x,y,t,variant=0,dir=-1) {
    Cast.draw({kind,variant,x:x-9,y:y-32,w:18,h:32,alive:true,
      facing:dir,vx:t ? dir : 0,walkPhase:t*10});
  }
  function streetGlow(x,y,c) {
    ctx.save();
    for (let i=0;i<5;i++) {
      ctx.globalAlpha=.22-i*.04;
      r(x-17+i*2+Math.sin(i*6.7)*4,y+i*3,34-i*3,2,c);
    }
    ctx.restore();
  }
  function spark(x,y,c) {
    r(x-3,y,7,1,c);r(x,y-3,1,7,c);r(x-1,y-1,3,3,cream);
  }
  function stripes(x,y,t,c) {
    for (let i=0;i<3;i++) {
      const dx=x+((t*45+i*11)%33);
      line(dx,y,dx-4,y+4,c,2);
      line(dx-4,y+4,dx,y+8,c,2);
    }
  }
  function controller(e) {
    const t=e.t, dir=e.result?-1:1;
    person('police',0,0,t<.72?0:t,0,dir);
    ctx.scale(dir,1);
    // Transit uniform, hi-vis arm band, pocket ticket printer.
    r(-4,-36,9,3,'#213456');r(-5,-34,13,1,sky);r(-1,-36,2,2,cream);
    r(-6,-22,11,2,'#ffb633');r(-5,-24,1,6,cream);
    panel(6,-22,5,7,'#2a639a');r(7,-21,3,3,sky);r(7,-25,3,3,cream);
    if (!e.result) {panel(-13,-52,26,10,gold);label('VBZ',0,-44,8,ink);}
  }
  function wheel(x,y,a) {
    for (let i=0;i<4;i++) {
      const v=a+i*Math.PI/2;
      line(x,y,x+Math.cos(v)*4,y+Math.sin(v)*4,'#657093');
    }
    for(const [d,w] of [[0,6],[1,6],[2,6],[3,5],[4,4],[5,3],[6,2]]) {
      for(const s of [-1,1]) {
        r(x-w-1,y+s*d,3,1,ink);r(x+w-1,y+s*d,3,1,ink);
        r(x-w,y+s*d,1,1,sky);r(x+w,y+s*d,1,1,sky);
      }
    }
    r(x-2,y-6,5,1,cream);r(x-2,y+6,5,1,sky);r(x-1,y-1,3,3,gold);
  }
  function rider(e) {
    const a=e.departed ? -e.t*22 : 0;
    streetGlow(0,0,'#57ffc4');
    wheel(-12,-7,a);wheel(11,-7,a);
    for (const [x,y,u,v] of [[-12,-7,-9,-19],[-10,-15,4,-14],[4,-14,0,-7],
      [4,-14,11,-7],[0,-7,11,-7],[-10,-15,0,-7]]) line(x,y,u,v,'#36d9bc',2);
    r(-16,-19,9,2,ink);r(-17,-19,3,2,cream);
    const bob=Math.round(Math.sin(2*a));
    ctx.save();ctx.translate(0,bob);
    panel(4,-31,12,13,'#0bb899');r(5,-30,10,3,'#72ffe0');
    r(8,-25,6,1,cream);r(8,-23,5,1,cream);r(8,-21,4,1,cream);
    line(-4,-23,4,-17,ink,6);line(-4,-24,4,-18,'#297189',5);
    line(-4,-23,-12,-19,'#ffa385',2);
    panel(-9,-30,7,7,'#c77b5c');r(-10,-30,8,4,gold);r(-8,-31,5,1,cream);
    r(-11,-27,6,2,ink);r(-10,-26,4,1,sky);r(-6,-23,3,1,ink);
    ctx.restore();
    const kx=Math.cos(a)*4-1,ky=Math.sin(a)*4-8;
    line(4,-16,-4,-14,ink,4);line(-4,-14,kx,ky,'#48536b',3);
    r(kx-1,ky,6,2,cream);
    if (e.departed) for (let i=0;i<3;i++) r(20+i*6,-23+i*6,13-i,1,sky);
  }
  function trolley(e) {
    ctx.scale(e.returned?-1:1,1);
    for (const [x,h] of [[-10,6],[-5,9],[1,7],[6,9]]) {
      panel(x,-15-h,4,h+6,'#ae6125');r(x+1,-18-h,2,4,'#b46b2a');
      r(x+1,-15-h,1,4,gold);r(x,-18-h,4,1,gold);
      r(x,-12-h,4,4,'#ffb938');
    }
    for(let i=-12;i<12;i+=4) r(i,-14,1,8,sky);
    for(let i=-13;i<=-5;i+=4) r(-12,i,24,1,'#8ba9d4');
    r(-14,-16,26,2,'#d2e6f1');r(-11,-5,22,2,'#7386a7');
    line(-14,-16,-11,-6,sky);line(9,-5,13,-20,sky,2);
    r(13,-21,6,3,'#fb5357');r(-8,-14,12,7,'#b1383a');label('31',-2,-8,6);
    for (const x of [-8,8]) {panel(x-1,-3,3,2,'#596487');r(x,-2,1,1,cream);}
    if(e.returned) spark(-13,-10,gold);
  }
  function tram(e) {
    // The tram passes in the background. Its electrical wake crosses the
    // pavement at the front, highlighted with a single moving spark.
    const t=e.t;
    r(-1,-55,175,49,ink);r(1,-54,171,43,'#c9d9ea');
    r(1,-23,171,14,'#176bc8');r(1,-22,171,2,sky);
    r(1,-52,170,2,cream);
    r(0,-46,26,22,'#13204b');r(1,-45,24,18,'#214977');
    panel(1,-53,23,7,ink);label('8',12,-47,7,'#ffc043');
    for (let i=0;i<6;i++) {
      const x=29+i*24;
      panel(x,-45,21,19,'#70475a');
      r(x,-45,21,3,'#ee9d73');r(x,-45,21,1,'#ffdb96');
      for (let j=0;j<2;j++) {
        const u=x+j*9+4, v=-37+((i+j*2)%3);
        r(u-2,v,5,6,'#292746');r(u-3,v+5,8,6,'#2a2344');
      }
      r(x+10,-45,1,20,ink);line(x,-33,x+8,-43,'#ffc4a0');
      if (i===0 || i===4) {
        panel(x,-25,21,15,'#254e96');r(x+10,-25,1,15,ink);
        r(x,-25,21,1,cream);
      }
    }
    line(51,-55,34,-72,'#253351',2);line(34,-72,62,-84,'#344469',2);
    r(51,-84,18,2,sky);
    label('ZÜRICH',90,-13,7);r(1,-18,5,4,cream);r(21,-18,4,4,cream);
    for(const x of [8,145]) {r(x,-7,18,4,ink);r(x+3,-6,10,1,'#39415e');}
    streetGlow(0,1,sky);
    for(let i=0;i<7;i++) {
      const k=i*.9+Math.floor(t*27);
      line(0,-3,Math.cos(k)*11,-3-Math.abs(Math.sin(k)*9),i%2?gold:sky);
    }
    spark(0,-5,gold);
    if (e.departed) stripes(-39,-8,t,gold);
  }
  function flower(x,y,c) {
    r(x-3,y-1,7,3,c);r(x-1,y-3,3,7,c);r(x-1,y-1,3,3,gold);
  }
  function party(e) {
    for (const i of [-1,1,0]) {
      ctx.save();
      const y=i?-1:1;
      ctx.translate(i*25,y);
      person('thug',0,0,e.t+i*.25,i+1);
      if (!i) {
        // Groom with top hat, bow tie, and sash.
        panel(-4,-45,9,9,'#271b3c');panel(-7,-38,15,2,'#352743');
        r(-4,-40,9,2,cream);r(-1,-27,3,10,cream);
        r(-3,-27,6,2,'#ff3461');line(5,-24,-6,-13,'#ff76ca',2);
      } else {
        for(let j=0;j<9;j++) r(-4+j/2,-36-j,9-j,1,j%3?'#ff5caa':cream);
        spark(0,-46,gold);
      }
      ctx.restore();
    }
    for (let i=0;i<19;i++) r((i*29)%89-45,-62+((i*13+e.t*33)%53),2,2,i%2?gold:'#ff6a9e');
    if (e.t<.8 || e.result || e.t>=3.3) return;
    const x=e.bx-e.x,y=e.by-ground;
    line(x,y,x+4,y+8,'#8cec75',3);
    for(let i=-1;i<=1;i++) flower(x+i*4,y+Math.abs(i)*3,i?'#ff6caa':cream);
    spark(x+10,y-4,gold);
  }
  function king(e) {
    const x=e.origin+177-e.x, y=ground-e.y;
    panel(x-23,y-2,46,4,'#2a263f');r(x-19,y-1,39,2,ink);
    if (e.result) return;
    ctx.save();
    ctx.beginPath();ctx.rect(-45,-82,90,82+y);ctx.clip();
    ctx.scale(2.3,2.6);
    Cast.draw({kind:'rat',x:-7,y:-7,w:14,h:7,alive:true,variant:0,facing:-1,walkPhase:e.t*14});
    ctx.restore();
    if(y< -6) return;
    const cy=-21+Math.sin(e.t*11);
    panel(-12,cy,13,5,'#ef8e28');
    for (const x of [-12,-7,-2]) {r(x,cy-4,3,5,gold);r(x+1,cy-5,1,2,cream);}
    r(-12,cy+4,13,1,gold);r(-7,cy+1,3,3,'#ff5f7a');
    if (Math.sin(e.t*13)>0) spark(-16,cy-4,cream);
  }
  function seller(e) {
    person('thug',9,-2,0,2);
    panel(4,-44,10,8,cream);panel(2,-46,14,5,cream);
    r(5,-39,9,2,'#cc3444');
    // Rotisserie cart, striped canopy, steel grill, bottles of hot sauce.
    panel(-22,-21,44,18,'#68789e');
    r(-22,-21,44,2,cream);r(-21,-17,42,13,'#272439');
    panel(-21,-17,41,11,'#9f2f38');label('DÖNER',0,-8,9,'#ffdf75');
    for (const x of [-20,19]) {
      r(x,-53,2,32,'#8e93a8');r(x,-53,1,32,cream);
      panel(x-1,-4,4,3,ink);
    }
    panel(-24,-56,49,7,'#d9474f');
    for(let x=-24;x<25;x+=7) {r(x,-56,3,7,cream);r(x,-49,5,2,'#a13457');}
    r(-13,-47,2,25,'#a4bfd3');
    for(let i=0;i<14;i++) {
      const w=7-Math.floor(i/4);
      r(-12-w,-43+i,2*w,1,i%4?'#b65025':'#f39643');
      r(-11-w,-43+i,3,1,i%3?'#fdbe59':cream);
    }
    for (let i=0;i<3;i++) {
      r(-16+i*6,-25,4,4,i?gold:'#ffa165');
      r(-16+i*6,-27,4,2,'#9aff72');
    }
    streetGlow(0,1,'#ed4247');
    if (!e.result) label('▼',0,-62+Math.sin(e.t*8)*2,11,'#9cff72');
  }
  function pensioner(e) {
    const x=e.origin+325-e.x,y=ground-e.y;
    ctx.save();ctx.translate(x,y);
    panel(-21,-114,42,47,'#904758');r(-18,-111,36,41,'#ffc778');
    r(-18,-110,36,3,'#ffe094');
    for (const i of [-1,1]) {
      r(i*14-5,-110,10,40,'#7d213e');r(i*14-2,-110,3,40,'#de4a5b');
    }
    panel(-10,-83,20,14,'#875397');panel(-6,-95,12,14,'#df926c');
    panel(2,-101,6,6,'#b9b6d4');panel(-8,-96,16,5,'#e6edff');
    r(5,-92,3,9,'#bbb7ce');r(-8,-92,2,9,'#bbb7ce');
    panel(-8,-89,5,3,sky);panel(0,-89,5,3,sky);r(-3,-88,3,1,ink);
    r(-4,-84,5,2,'#923d4b');
    line(-8,-81,-16,-87-Math.sin(e.t*15)*5,'#e9ac7d',4);
    panel(-23,-71,46,4,'#604864');r(-23,-71,46,1,cream);
    if (e.departed) {
      // A flying pink slipper at head height.
      ctx.translate(-x,-y);ctx.rotate(e.t*19);
      panel(-7,-3,14,6,'#ff6eae');r(-5,-2,7,2,cream);r(1,-3,3,6,'#d8406d');
      ctx.restore();
      if (!e.passed.size) stripes(13,0,e.t,'#ffa65d');
    } else ctx.restore();
  }
  function draw() {
    const e=event;
    if (!e || !State.level || State.boss || State.mode==='TOUR') return;
    ctx.save();
    const color=cards[e.kind][2];
    if (e.kind==='raid') {
      const side=Math.floor(e.t*2)%2;
      const active=side?'#385bf6':'#ca315b';
      const gradient=ctx.createLinearGradient(side?W:0,0,side?W-94:94,0);
      gradient.addColorStop(0,active+'88');gradient.addColorStop(1,active+'00');
      ctx.fillStyle=gradient;ctx.fillRect(side?W-94:0,40,94,H-40);
    } else {
      ctx.save();ctx.translate(Math.round(e.x-State.camX),Math.round(e.y));
      ctx.globalAlpha=clamp((e.end-e.t)*5,0,1);
      switch(e.kind) {
        case 'inspector': controller(e); break;
        case 'cyclist': rider(e); break;
        case 'trolley': trolley(e); break;
        case 'tram': tram(e); break;
        case 'rat': king(e); break;
        case 'stag': party(e); break;
        case 'pensioner': pensioner(e); break;
        case 'kebab': seller(e); break;
      }
      ctx.restore();
    }

    // Free space between the route dots and the navigation arrow. Keeps
    // event instructions visible even during a boost, combo or GO banner.
    if (!e.result && (e.passed.size || (e.kind==='stag' && e.t>=3.3))) {
      ctx.restore();
      return;
    }
    const [title,hint]=cards[e.kind];
    const sub=e.result || hint + (e.kind==='raid'?'  '+Math.ceil(e.end-e.t)+'s':'');
    const left=title.length*5+13,width=left+sub.length*5+14,x=199-(width>>1),y=28;
    panel(x,y,width,11,'#100e22ee');r(x,y,left,11,color);r(x+width-2,y,2,11,color);
    label(title,x+left/2,y+8,8,ink);
    label(sub,x+left+(width-left)/2,y+8,8,e.result?color:cream);
    ctx.restore();
  }
  return {reset,tick,draw,status};
})();
