// Line 31. World coordinates are measured at the kerb with the bus at rest.
// The rear door opens directly behind the crew's starting position (x = 48).
const Bus = (() => {
  const stop = .96, open = 1.07, step = 1.39, ready = 1.65;
  let time = ready, coach, panel, station, flag, trolley, wreck;
  const reset = () => { time = 0; };
  const skip = () => { time = ready; };
  const hidden = () => time < ready;

  function update(dt) {
    if (!hidden()) return false;
    if (moveX() || shootHeld() || jumpTap() || grenadeTap() || tapped('enter')) {
      skip();
      return false; // keep the input for updatePlayer
    }
    const prev = time;
    time = Math.min(ready, time + dt);
    if (prev < stop && time >= stop) AudioFX.pickup();
    if (prev < open && time >= open) AudioFX.slash(); // pneumatic release
    if (!hidden()) AudioFX.land();
    return hidden();
  }

  // Bake artwork once at half-unit pixel pitch. Only the doors, lights,
  // wheels and wet-road reflections need repainting as the bus pulls in.
  const ink = '#080e22', trim = '#263754', ice = '#bcf3ff';
  function sprite(x, y, w, h, paint) {
    const image = document.createElement('canvas');
    image.width = w*2; image.height = h*2;
    const g = image.getContext('2d');
    g.scale(2,2); g.translate(-x,-y);
    const box = (x,y,w,h,c) => { g.fillStyle=c; g.fillRect(x,y,w,h); };
    const dot = (x,y,r,c) => {
      g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fill();
    };
    const line = (x,y,X,Y,c,width=1) => {
      g.lineWidth=width; g.strokeStyle=c;
      g.beginPath(); g.moveTo(x,y); g.lineTo(X,Y); g.stroke();
    };
    const text = (word,x,y,c,size=1) => {
      for (const ch of word) {
        PIXEL_FONT[ch].forEach((row,j)=>{
          for (let i=0;i<5;i++) if (row[i]==='1') box(x+i*size,y+j*size,size,size,c);
        });
        x += size*6;
      }
    };
    paint(box,dot,line,text);
    return () => ctx.drawImage(image,x,y,w,h);
  }

  function paintStop(box,dot,line,text) {
    // The blue stop flag, enamel nameplate and timetable sit under two
    // contact wires. Draw this behind the bus so the collectors slide by.
    for (const y of [55,60]) {
      box(0,y,328,1,ink); box(0,y,328,.5,'#62708a');
      box(323,y-1,5,3,trim); box(324,y-1,2,1,'#adbbcc');
      line(271,y,329,42,ink);
      box(268,y-1,5,2,trim); box(269,y-1,3,.5,'#adbbcc');
    }
    box(327,37,5,136,ink); box(328,38,3,133,'#435776');
    box(328,39,1,127,'#94aec9'); box(325,164,9,9,trim); box(323,172,13,2,ink);
    for (const y of [44,49,68,112,153,165]) box(326,y,7,1.5,ink);
    box(319,117,21,29,ink); box(320,118,19,27,'#9cb4c2');
    box(321,119,17,25,'#d6dcda'); box(321,119,17,4,'#376799');
    text('31',322,119.5,'#ffffff',.5);
    for (let i=0;i<10;i++) {
      box(322,125+i*1.5,5,.5,'#4c5c77'); box(328,125+i*1.5,i%3===1?7:9,.5,'#8194ac');
    }
    box(322,141,14,1,'#a17566');
  }

  function paintFlag(box,dot,line,text) {
    box(324,70,52,36,ink); box(324,70,51,34,'#8296ae'); box(325,71,49,32,ice);
    box(326,72,47,30,'#115eaf'); box(326,72,47,10,'#edfbff');
    box(326,95,47,7,'#1153a2'); box(326,99,47,3,'#164998');
    box(326,72,47,1,'#c5dff2'); box(326,81,47,1,'#c5dff2');
    for (const x of [327,371]) {
      box(x,76,1,1,'#99acb5'); box(x,100,1,1,'#7ea7cf');
    }
    text('LANGSTRASSE',333,75,'#11254e',.5);
    text('31',339,85,'#ffffff',2);
    box(326,82,47,.5,'#53b3ff'); box(324,104,52,1,'#24304a');
  }

  function paintTrolley(box,dot,line) {
    for (const d of [0,10]) {
      const x=30+d, y=55+d/2;
      line(x,y+1,139+d,91,ink,2.5);
      line(x,y+.5,139+d,90.5,'#8facc3',.7);
      line(x+4,y+2,x+14,y+5,'#d7574c',1.5);
      box(x-5,y,10,2.5,ink); box(x-4,y,7,.5,'#cbdbeb');
    }
  }

  function paintCoach(box,dot,line,text) {
    for (const d of [0,10]) {
      box(134+d,87,8,5,ink); box(135+d,87,6,1,'#c77f60');
    }
    for (const [x,w] of [[-10,76],[105,56],[184,76]]) {
      box(x,90,w,7,ink); box(x+2,89,w-4,6,trim); box(x+4,89,w-8,1,'#8996ac');
      for (let j=5;j<w-5;j+=2) box(x+j,91,1,3,'#080f23');
    }

    // Livery, rocker panels and welded seams.
    box(-16,97,303,65,ink); box(-16,95,294,9,ink);
    box(-16,156,283,10,ink); box(-16,96,293,8,'#a2bbd1');
    box(-16,96,293,1,ice); box(-16,101,298,2,'#536c91');
    box(-16,105,300,36,'#101932');
    box(-16,141,302,20,'#0e56ac'); box(-16,147,300,2,'#1679e0');
    box(-16,147,300,.5,'#66bbff'); box(-16,149,300,2,'#1665bc');
    box(-16,140,301,7,'#d6e5ed'); box(-16,145,301,2,'#8daecc');
    box(-16,155,300,4,'#12468d'); box(-16,159,300,3,'#0b2965');
    box(-16,161,295,.5,'#508dc8');
    for(const x of [25,73,144,194,229,270]) {
      box(x,147,.5,13,'#0a366e'); box(x+.5,148,.5,11,'#4b92e1');
      box(x-3,157,2,.5,'#7eb1db'); box(x,141,.5,5,'#8c9eb6');
    }
    for(const x of [17,75,152,191,261]) {
      box(x,155,3.5,2,ink); box(x+.5,155.5,2.5,1,'#ffa839');
    }

    // Panes, yellow grab rails, seats, silhouettes and diagonal glass glints.
    function glass(x,w,y,person) {
      box(x-1,y-1,w+2,141-y,ink); box(x,y,w,139-y,'#304665');
      box(x,y,w,4,'#53627b'); box(x+1,y+1,w-2,1,'#94b8c0');
      box(x+1,y+3,w-2,4,'#405573'); box(x,132,w,7,'#202c48');
      box(x+1,y+2,w*.55,.5,'#ffe4b4');
      box(x+2,y+3,1.5,136-y,'#263b5b');
      box(x+3.5,y+3,.5,136-y,'#8497a2');
      if (y<110) {
        box(x+1,114,w-2,1.5,'#1d2c49');
        box(x+1,115,w-2,.5,'#748699');
        box(x+3,112,3,1,'#1d2c49');
      }
      box(x+w-5,y+1,1,138-y,'#c9975b');
      if (person) {
        const head=Math.round(x+w*.44), level=person===2?124:128;
        box(head-5,level-1,5,9,'#45648c');
        dot(head,level,3.3,ink); box(head-3,level,6,5,ink);
        dot(head,level+7,4,ink); box(head-4,level+7,9,132-level,ink);
        box(head+2,level+.5,2,2,ink);
        box(head+2.5,level,1,1,'#e4a57d'); box(head+2.5,level+2,1,1,'#b16e6d');
        if(person===2 && x<200) {
          box(head-3,level-4,6,3,'#934161'); box(head-4,level-1,9,1.5,'#a6546a');
        } else if (x>260) {
          box(head-3,level-4,6,3,'#142544'); box(head-3,level-2,8,1,'#4787a4');
          box(head+2,level+1,1.5,3,'#d28664');
          box(head+1,level+5,1,7,'#5483ae');
        } else if (x>150) {
          dot(head-2,level-3,2,ink); box(head-4,level+5,8,1,'#c85259');
        } else {
          line(head+2,level+7,head+7,level+9,ink,2);
          box(head+6,level+4,2,4,ink); box(head+6,level+4,.5,3,ice);
        }
      }
      box(x,y,w,139-y,'#56a4ff19');
      line(x+w-4,y+1,x+4,138,'#b5fafe1a',3);
      line(x+w-9,y+1,x+1,138,'#b5fafe18',1);
      box(x,138,w,.5,'#486486');
    }
    glass(0,28,107,1); glass(68,14,107,0); glass(102,21,107,2);
    glass(126,30,123,1); glass(159,32,123,0); glass(194,31,123,1);
    glass(264,20,107,2);
    box(258,104,4,36,ink);
    line(273,131,282,133,ink,2); line(281,134,284,129,ink,1.5);
    // Curved front, mirror and headlamp.
    for (let i=0;i<5;i++) {
      box(278+i*2,96+i*2,2,11-i*2,ink);
      box(278+i*2,97+i*2,2,2,'#a3b9c8');
    }
    box(285,120,3,23,ink); box(288,130,1,11,'#739bbb');
    box(285,142,4,17,ink); box(284,146,4,9,'#496d9b');
    box(286,146,2,9,'#d5f8ff'); box(282,152,6,3,'#efffff');
    box(275,158,13,4,ink); box(276,158,11,1,'#536887');
    line(279,108,295,111,ink,2); box(292,110,5,10,ink);
    box(293,111,3,8,'#50678c'); box(293,111,.5,7,ice);
    // Illuminated side display.
    box(124,104,103,18,'#465571'); box(125,105,101,16,'#110e1a');
    text('31',128,106,'#ffbe41',2); text('LANGSTRASSE',156,110,'#ffcd6b');
    for(let y=106;y<121;y++) box(126,y,99,.5,'#ff882623');
    for(let x=126;x<225;x+=1.5) box(x,106,.5,14,'#feaa1b23');
    text('VBZ',157,149,ice); text('ZUERICH',175,152,ice,.5);
    // Pleated articulation and tyre recesses.
    box(84,95,16,70,ink);
    for(let x=85;x<99;x+=2) {
      box(x,97,1,66,'#48536a'); box(x,98,.5,44,'#7f90aa'); box(x,146,.5,15,'#243c62');
    }
    for(const x of axles) {
      dot(x,160,13,'#4179b0'); dot(x,160,12.5,ink); dot(x,160,11.5,'#1b2334');
      dot(x,160,10.5,'#0e1423'); dot(x,160,7,'#677790'); dot(x,160,6,'#253149');
      dot(x,160,4.5,'#9caac0'); dot(x,160,3,'#445571'); dot(x,160,2,'#b3c3d4');
    }
    // Warm café light, street lamp and reflected neon skim the white paint.
    for (const [x,c] of [[9,'#ff9b58'],[169,'#ffcb87'],[275,'#ff678f']]) {
      for (const [w,a] of [[24,'0f'],[13,'19'],[5,'24']]) {
        const left=Math.max(-16,x-w), width=Math.min(284,x+w)-left;
        box(left,96,width,7,c+a); box(left,140,width,20,c+a);
        box(left,98,width,1,c+a);
      }
      for (let i=0;i<5;i++) {
        box(x-5+i*2,125+(i%3),1.5,10-(i%3),c+'15');
      }
    }
    // Entrance bays and steps.
    for(const x of doors) {
      box(x-18,104,36,60,ink); box(x-16,106,32,53,'#283044');
      box(x-16,107,32,3,'#ab835b'); box(x-15,107,30,1.5,'#fff5c5');
      box(x-14,112,28,27,'#665467'); box(x-13,115,26,13,'#151d34');
      box(x-13,132,26,12,trim);
      for (const d of [-12,10]) {
        box(x+d,110,1,40,'#f4a34e'); box(x+d+.5,110,.5,40,'#ffe5a1');
        box(x+d-1,122,3,5,ink); box(x+d,123,1,2,'#66fab3');
      }
      for (let i=0;i<3;i++) {
        box(x-15,149+i*5,30,3,'#59627b'); box(x-15,151+i*5,30,1,'#f7ce72');
      }
    }
  }

  function paintDoor(box,dot,line) {
    box(0,0,16,56,ink); box(1,1,14,52,'#526b8a');
    box(1.5,1.5,13,51,'#15263e'); box(2,2,12,28,'#284365');
    box(2,3,12,1,'#6684a1'); box(4,4,1,43,'#877453'); box(2,31,12,2,ink);
    line(13,9,3,24,'#bdeaff28',2); line(13,37,3,47,'#bdeaff18',1);
    box(3,18,4,5,'#c5d4db'); box(4,19,2,3,'#467cb1');
    box(2,48,12,2,'#356396'); box(0,54,16,.5,'#5d7194');
    dot(11,32,2,'#0a1324'); dot(11,32,1.5,'#2be0aa'); dot(11,32,1,trim);
  }

  // Cache the smashed panes at the same pixel pitch as the intact coach.
  function paintWreck(box,dot,line) {
    box(-16,96,294,8,'#24173399'); box(-16,104,302,58,'#100f26a0');
    for (const [x,y,w] of [[0,109,28],[102,108,21],[126,123,30],
                            [159,123,32],[194,123,31],[264,108,20]]) {
      box(x,y,w,139-y,'#070c1a');
      box(x+2,133,w-5,5,'#18192e');
      line(x+3,y+1,x+7,y+9,'#b37153');
      for (let j=0;j<w;j++) {
        const up=(x+j*13)%17, down=(x+j*3)%11;
        const top=up<4?up*2:1, bottom=down<4?4-down:1;
        box(x+j,y,1,top,'#365575'); box(x+j,y+top,1,.5,'#92d8e3');
        box(x+j,139-bottom,1,bottom,'#233658');
        if (j%4) box(x+j,139-bottom,1,.5,'#76abbd');
      }
    }
    // Spiderwebs on the doors and a missing patch of blue enamel.
    for (const [x,y] of [[40,125],[238,119],[252,129],[273,119]]) {
      for (const [u,v] of [[-6,-8],[-6,7],[5,-7],[6,6],[-5,0]]) {
        const dx=u*.35+v*.2, dy=v*.6;
        line(x,y,x+dx,y+dy,ice,.7); line(x+dx,y+dy,x+u,y+v,'#87bdd3',.5);
      }
      dot(x,y,1.4,ice); dot(x,y,1,ink);
    }
    for (const [x,y] of [[81,144],[142,144],[222,99],[265,153]]) {
      for (let k=-10;k<11;k++) {
        const h=7-Math.floor(Math.abs(k)*.6)-(x+k)%3;
        if (h>0) {
          box(x+k,y-h,1,2*h,'#161328');
          box(x+k,y+h,1,1,k%4?'#82464b':'#eb905a');
        }
      }
    }
    box(156,108,17,11,'#110e1ad9'); box(196,108,11,10,'#110e1ae6');
    box(282,144,6,12,ink);
    line(281,142,287,146,'#96bfce'); line(286,145,282,152,'#b65949');
    // Scattered glass, bent bumper and slumped tyres.
    for (let i=0;i<52;i++) {
      box((i*47)%300,166+(i*i*13)%9,1+i%4,.5,i%5?'#608395':ice);
    }
    line(263,159,294,170,ink,4); line(263,158,295,169,'#6983a3',1);
    for (const x of axles) box(x-10,169,20,4,ink);
  }

  function sparks(x,y,t) {
    if (t<0 || t>=1) return;
    for (let i=0;i<7;i++) {
      const dx=(i-3)*7*t, dy=(38*t-15-i*7%20)*t;
      ctx.fillStyle=i%2?'#feb349':'#c7ffff';
      ctx.fillRect(Math.round(x+dx),Math.round(y+dy),2-t,1);
    }
  }

  function pivot(draw,x,y,angle) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
    ctx.translate(-x,-y); draw(); ctx.restore();
  }

  const doors = [48,245], axles = [1,122,211];
  function draw() {
    if (!coach) {
      coach = sprite(-16,54,318,120,paintCoach);
      panel = sprite(0,0,16,56,paintDoor);
      station = sprite(0,34,384,141,paintStop);
      flag = sprite(323,69,54,38,paintFlag);
      trolley = sprite(24,54,128,40,paintTrolley);
    }
    const rolling = Math.max(0,1-time/stop);
    const shift = -Math.round(220*rolling*rolling);
    const part = Math.round(14*clamp((time-open)/(step-open),0,1));
    const pulse = Math.floor(State.runTime*2.5)%2===0;
    const damage = Smash.progress(0);
    const fall = clamp((damage-.15)*2,0,1);
    const tilt = clamp((damage-.38)*2,0,1);
    ctx.save();
    station();
    // Swing to the lower bracket, then bounce back once.
    pivot(flag,329,76,tilt<2/3 ? 1.26*tilt*tilt : .56-.1*Math.sin(tilt*Math.PI*3));
    ctx.translate(shift,0);
    ctx.fillStyle='#06081cbb';
    ctx.fillRect(-15,167,295,6);
    // Broken light trails on the wet road.
    for (const [x,c] of [[48,'#ffc177'],[166,'#388be7'],[284,'#98deff']]) {
      for (let i=0;i<36;i++) {
        const y=(i*13+x)%37;
        ctx.fillStyle=c+(y>23?'31':y>9?'53':'88');
        ctx.fillRect(x-14+(i*17+x)%23,174+y,1+((i*i+x)%19),.5);
      }
    }
    ctx.translate(0,Math.round(3*fall*fall));
    pivot(trolley,139,91,-.24*fall*fall);
    coach();
    for (const x of axles) {
      ctx.save(); ctx.translate(x,160); ctx.rotate(shift/11);
      ctx.fillStyle=ink;
      for (let j=0;j<8;j++) {
        ctx.rotate(Math.PI/4); ctx.fillRect(-.5,3,1,1);
      }
      ctx.restore();
    }
    // Reveal the selected hero through the widening gap, then let them
    // hop down in front of the glass. Player physics stays at the kerb.
    const leaving = hidden() && part>0 && State.player;
    if (leaving && time<step) drawPassenger(0);
    for (const x of doors) {
      const opening=x===48?part:0; // only open the exit, clear of the driver's cab
      for (const side of [-1,1]) {
        ctx.save(); ctx.translate(x+side*(opening+16),106); ctx.scale(-side,1); panel(); ctx.restore();
      }
    }
    if (leaving && time>=step) drawPassenger((time-step)/(ready-step));
    if (damage<.42) {
      if (pulse) {
        ctx.fillStyle='#ffad2b'; ctx.fillRect(281,144,6,2);
        ctx.fillStyle='#ffe69b'; ctx.fillRect(282,144.5,4,1);
      }
      const lamp = ctx.createRadialGradient(288,152,0,288,152,17);
      lamp.addColorStop(0,'#bcffffa0'); lamp.addColorStop(1,'#72cfff00');
      ctx.fillStyle=lamp; ctx.fillRect(271,135,34,34);
    }
    if (damage>0) {
      if (!wreck) wreck = sprite(-16,88,320,88,paintWreck);
      ctx.save(); ctx.globalAlpha*=Math.min(1,damage*3); wreck(); ctx.restore();
      sparks(37,55,damage*2);
      sparks(222,100,(damage-.21)*2.5);
      sparks(284,149,(damage-.43)*2.2);
      if (damage===1) sparks(284,149,State.runTime*3%8);
    }
    ctx.restore();
  }
  function drawPassenger(t) {
    const p=State.player, size=.8+.2*t;
    ctx.save();
    ctx.translate(48,162+14*t*t-5*Math.sin(t*Math.PI));
    ctx.scale(size,size);
    Crew.drawPlayer({...p,x:-p.w/2,y:-p.h,onGround:t===0,vy:t-.25});
    ctx.restore();
  }
  return {reset,skip,hidden,update,draw};
})();
