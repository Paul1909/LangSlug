// The Viadukt is halfway between the two venues. Its wreck belongs to the
// level so it survives respawns and stays on the street after the camera unlocks.
const Roadblock = (() => {
  const stop=4.5;
  const sheet=new Image();
  sheet.src='assets/polizei.webp';
  const width=118, height=50;
  const frames=[];
  function frame(wreck) {
    const i=Number(wreck);
    if (frames[i]) return frames[i];
    if (!sheet.complete || !sheet.naturalWidth) return null;
    const canvas=document.createElement('canvas');
    canvas.width=width*3; canvas.height=height*3;
    const g=canvas.getContext('2d');
    g.imageSmoothingQuality='high';
    // Both frames are aligned at the tyres, with a little space over the wreck.
    g.drawImage(sheet,12,wreck?682:74,1229,526,0,0,canvas.width,canvas.height);
    return frames[i]=canvas;
  }

  function deploy(left,spawn) {
    const route=State.level.route;
    const hp=Math.round(32*difficultyConfig().enemyHp);
    const park=left+234;
    const arrive=State.mode!=='TOUR' && State.camX<left;
    const car=route.car={kind:'policeCar',type:'enemy',arena:stop,park,
      x:park+(arrive?150:0),y:GROUND_BASE-40,w:width,h:40,
      hp,maxHp:hp,alive:true,hurtT:0,animT:0,arrive,siren:0,smokeT:0};
    // Keep the open lane between the two pairs clear for the kebab.
    for (const [slot,offset] of [112,139,188,217].entries()) {
      spawn({type:'enemy',kind:'police',variant:0,arena:stop,slot,
        x:left+offset-8,y:GROUND_BASE-34});
    }
    State.entities.push(car);
  }

  function update(car,dt) {
    if (car.arrive) {
      const t=clamp(car.animT/.78,0,1);
      car.x=car.park+150*(1-t)**2;
      if (t>=1) {
        car.arrive=false;
        AudioFX.land();
        burst(car.x+93,GROUND_BASE-2,5,'#a9d8f1');
      }
    }
    if (car.siren<4 && car.animT>=car.siren*.25) AudioFX.siren(car.siren++%2===0);
    const ratio=car.hp/car.maxHp;
    if (ratio>.66) return;
    car.smokeT-=dt;
    if (car.smokeT<=0) {
      const hot=ratio<=.33;
      car.smokeT=hot ? .065 : .16;
      const life=hot ? .85 : .6;
      State.particles.push({x:car.x+rand(12,24),y:GROUND_BASE-29,vx:rand(.06,.24),
        vy:rand(-.75,-.48),life,t:life,s:hot?12:8,grow:13,sprite:'smoke',col:'#86889e'});
      if (hot) burst(car.x+22,GROUND_BASE-26,1,'#ff9036');
    }
  }

  function hit(car,damage,source) {
    const x=clamp(source??car.x,car.x+4,car.x+car.w-4);
    const old=car.hp;
    car.hp=Math.max(0,old-damage);
    car.hurtT=.105;
    burst(x,car.y+21,6,'#fff2a4');
    if (car.hp>0) {
      if (old>car.maxHp*.66 && car.hp<=car.maxHp*.66) AudioFX.glass();
      else AudioFX.dent();
      return;
    }
    car.alive=false;
    car.destroyedAt=State.runTime;
    // Wrecking the car early buys a window against the remaining squad.
    // It never defeats an officer or clears the encounter by itself.
    let dazed=0;
    for (const officer of State.entities) {
      if (!officer.alive || officer.arena!==stop || officer.kind!=='police') continue;
      officer.dazed=1.85;
      officer.windup=officer.ticketT=officer.evade=officer.jumpAt=0;
      officer.recovery=.32;
      dazed++;
    }
    if (dazed) {
      State.bullets=State.bullets.filter(b=>b.kind!=='ticket');
      caption('Cops stunned! Attack now!', 'VIADUKT',1.7);
    }
    Night.car();
    for (const [dx,dy,size] of [[21,29,1.3],[57,22,1.5],[93,18,1.12]]) {
      explosionBurst(car.x+dx,GROUND_BASE-dy,size,'#ffc345');
    }
    State.shake=Math.max(State.shake,6);
    State.hitstop=.055;
    AudioFX.explode(1.45);
    addScore(1000,car.x+35,GROUND_BASE-54);
  }

  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
  function glow(x,y,r,color) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'cc');
    g.addColorStop(.35,color+'50');
    g.addColorStop(1,color+'00');
    rect(x-r,y-r,2*r,2*r,g);
  }

  function beacon(t) {
    // Alternate the blue lamps and mirror them in broken strips on the wet road.
    const pulse=.5+.5*Math.sin(t*14);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for (const [x,a] of [[59,pulse],[69,1-pulse]]) {
      ctx.globalAlpha=.25+a*.75;
      glow(x,-47,29,'#1466ff');
      rect(x-3,-48,6,2,'#bcffff');
      rect(x-12,-47,24,1,'#42baff90');
      for (let i=0;i<7;i++) {
        ctx.globalAlpha=(.32-.035*i)*a;
        rect(x-10+Math.sin(t*5+i*7)*9,3+2*i,18-i,1,'#239dff');
      }
    }
    ctx.globalAlpha=.7;
    glow(7,-20,14,'#ffd15b');
    glow(114,-22,12,'#ff343b');
    ctx.restore();
  }

  function flames(t,x,y,size) {
    ctx.save();
    ctx.translate(x,y);
    glow(0,-4,size*1.6,'#f6510a');
    for(let j=-4;j<=4;j++) {
      const h=Math.round(size*(1-Math.abs(j)*.17)*(.76+.25*Math.sin(12*t+j*2.7)));
      rect(j*2,-h,2,h,'#eb4224');
      rect(j*2,-h*.68,2,Math.ceil(h*.68),'#ff9c24');
      if (Math.abs(j)<3) rect(j*2,-h*.32,2,Math.ceil(h*.32),'#fff396');
    }
    ctx.restore();
  }

  function draw(car,cam) {
    if (car.x>cam+W+40 || car.x+car.w<cam-30) return;
    const t=State.runTime;
    const sprite=frame(!car.alive);
    const ratio=car.hp/car.maxHp;
    ctx.save();
    ctx.translate(Math.round(car.x),GROUND_BASE);
    ctx.fillStyle='#060515c9';
    ctx.beginPath(); ctx.ellipse(59,-1,62,4,0,0,Math.PI*2); ctx.fill();
    if (sprite) {
      ctx.save();
      if (car.alive && car.hurtT>.04) ctx.filter='brightness(1.7)';
      ctx.drawImage(sprite,0,-height,width,height);
      ctx.restore();
    } else {
      // Keep the target visible during a slow first asset load.
      rect(3,-24,113,18,'#242740');rect(37,-38,68,15,'#162147');
      rect(3,-23,113,11,car.alive?'#2252bf':'#464054');
      for (const x of [18,84]) rect(x,-13,17,13,'#120f1e');
    }
    if (car.alive) {
      beacon(t);
      if (ratio<=.66) {
        for (const [dx,dy] of [[0,0],[1,-1],[2,-2],[3,-3],[4,-4],[5,-5],[5,-7],[6,-8],
          [3,-5],[2,-6],[4,-2],[5,-1],[6,0],[7,1],[8,2]]) rect(48+dx,-34+dy,1,1,'#ccf6ff');
      }
      if (ratio<=.33) flames(t,23,-25,10);
    } else {
      const age=t-car.destroyedAt;
      if (age<4) {
        flames(t,22,-21,6+15*Math.max(0,1-age/3));
        flames(t+.5,86,-24,4+10*Math.max(0,1-age/2));
      }
      // Short arcs of loose metal land beside the shell.
      for (let i=0;i<10;i++) {
        const u=Math.min(1,age/(.52+i*.053));
        const x=59+(i%2?-1:1)*(20+u*(36+i*2));
        const y=-(1-u)*(24+(130+i*11)*u);
        rect(x,y,3+i%3,2,i%3?'#454363':'#d68636');
        rect(x,y,2,1,'#fbc488');
      }
    }
    ctx.restore();
  }
  return {stop,deploy,update,hit,draw};
})();
