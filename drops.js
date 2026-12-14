// Every cleared street encounter throws an attack chip onto the pavement.
// These belong to the route, so losing a life keeps both earned upgrades
// and chips still lying in the street. The special has its own damage table.
const Drops = (() => {
  const flight=.32, pickupTime=.09;
  const level=()=>{const r=State.level?.route; return r ? r.power+(r.bonus||0) : 0;};
  const center=a=>a.x+a.w/2;
  const gold='#ffdb64', ink='#130b22', light='#fffadd';

  function spawn(stop,name) {
    const r=State.level.route, p=State.player;
    // The car and the last officer can be destroyed in either order.
    const last=r.lastDown;
    const carLast=stop===Roadblock.stop && r.car?.destroyedAt>=(last?.at??0);
    const x=carLast ? center(r.car) : last?.x??center(p);
    const y=carLast ? r.car.y : last?.y??GROUND_BASE-30;
    // Never land beyond the entrance to the following fight.
    const landing=Math.min(center(p)+55,r.next*Street.block+24);
    r.drops.push({stop,name,x,y,x0:x,y0:y,landing,age:0,pull:0});
    r.lastDown=null;
    caption('Grab the bolt to upgrade your attack!',name,2.5);
    AudioFX.ui();
  }

  function collect(item,p) {
    const r=State.level.route;
    if (r.power<3) r.power++;
    else r.bonus=Math.min(r.bonus+1,2);
    r.upgradeT=2.25;
    const rank=level();
    const text=rank<=3 ? Moves.upgradeName(p.hero,rank) : rank===4 ? 'Extra Power' : 'Max Power';
    burst(center(p),p.y+8,12,gold);
    burst(center(p),p.y+8,7,Crew.current().color);
    floatText(center(p)-15,p.y-13,'Z +'+rank,gold);
    caption('Z +'+rank+'  '+text+'!',item.name,2);
    AudioFX.pickup();
  }

  function tick(dt) {
    const r=State.level.route,p=State.player;
    for(let i=r.drops.length-1;i>=0;i--) {
      const chip=r.drops[i];
      chip.age+=dt;
      if(chip.age<flight) {
        const t=chip.age/flight;
        chip.x=chip.x0+(chip.landing-chip.x0)*t;
        chip.y=chip.y0+(GROUND_BASE-15-chip.y0)*t-4*t*(1-t)*41;
        continue;
      }
      if(!chip.pull) {
        chip.x=chip.landing;
        chip.y=GROUND_BASE-15-2*Math.sin((chip.age-flight)*6);
        // The magnetic field extends upwards so even a double jump counts.
        if(Math.abs(center(p)-chip.x)>19) continue;
      }
      const t=Math.min(1,dt/(pickupTime-chip.pull));
      chip.x+=(center(p)-chip.x)*t;
      chip.y+=(p.y+p.h*.45-chip.y)*t;
      chip.pull+=dt;
      if(chip.pull>=pickupTime) {
        r.drops.splice(i,1);
        collect(chip,p);
      }
    }
  }

  // Gold arcade chip, a white lightning bolt, and a short reflection on
  // the wet road. The dark border keeps it readable on the brighter venues.
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
  function draw() {
    const chips=State.level?.route?.drops;
    if(!chips?.length || Claus.active()) return;
    for(const d of chips) {
      if(d.x<State.camX-35 || d.x>State.camX+W+35) continue;
      const t=d.age;
      const glow=ctx.createRadialGradient(0,0,2,0,0,23);
      glow.addColorStop(0,'#ffffd0ef');
      glow.addColorStop(.53,'#ff9b0859');
      glow.addColorStop(1,'#ff510000');
      ctx.save();
      const x=Math.round(d.x), y=Math.round(d.y);
      ctx.translate(x,y);
      box(-23,-23,46,46,glow);
      const floor=GROUND_BASE-y;
      box(-11,floor,22,2,'#180d25ae');
      for(let k=0;k<4;k++){
        const half=8-2*k;
        box(-half+Math.sin(t*9+k*2)*2,floor+1+k*3,half*2,1,k?'#ffcb5177':'#ffdf79');
      }
      // Stepped edges, thick lower lip and two corner rivets.
      box(-9,-7,18,16,ink);box(-7,-9,14,20,ink);
      box(-8,-6,16,14,'#ee7726');box(-6,-8,12,18,'#ba461f');
      box(-8,-6,16,11,gold);box(-6,-8,12,15,gold);
      box(-6,-8,12,2,light);box(-8,-6,2,6,light);
      box(-6,-4,12,9,ink);box(-4,-6,8,13,ink);
      box(-5,-3,10,7,'#752347');box(-3,-5,6,10,'#a52539');
      box(-7,5,1,1,light);box(6,-6,1,1,light);
      for(let k=0;k<5;k++) {
        box(-Math.floor(k*.75),k-5,4,1,light);
        box(-Math.floor(k*.75),k+1,3,1,gold);
      }
      box(-4,0,8,1,gold);
      for(let i=0;i<3;i++) {
        const a=t*3.2+2.094*i;
        const dx=Math.cos(a)*14,dy=Math.sin(a)*10;
        box(dx-1,dy,3,1,gold);box(dx,dy-1,1,3,light);
      }
      if(!d.pull) {
        box(-16,-25,32,11,ink);box(-14,-26,28,1,gold);
        drawPixelText('Z +'+(level()+1),0,-23,{align:'center',color:light,shadow:false});
        box(-2,-14,5,1,gold);box(-1,-13,3,1,gold);box(0,-12,1,1,gold);
      }
      ctx.restore();
    }
  }
  return {spawn,tick,draw,level};
})();
