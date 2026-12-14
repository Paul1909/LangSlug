// Music picker. All animation follows the preview clock, including the tape reels.
const Jukebox = (() => {
  const ink = '#100b20', cream = '#fff4e1', pale = '#dacde4', rose = '#ff86bb';
  const rows = [6, 37, 68, 99, 130, 161], rowHeight = 27, footer = 194;
  const tape = {x:84, y:87, angle:-.17};
  const box = (x,y,w,h,color) => { ctx.fillStyle=color; ctx.fillRect(x,y,w,h); };
  const label = (text,x,y,color,scale=1,align='left') =>
    drawPixelText(text,x,y,{color,scale,align,shadow:false});

  function hit(x,y) {
    if (x<0 || y<0 || x>=W || y>=H) return null;
    if (y>=footer) return x<87?'back':x<192-(y-footer)*.3?'original':'save';
    if (x>=9 && x<150 && y>=151 && y<182) return 'mute';
    // Undo the cassette tilt so a tap on either reel toggles playback.
    const dx=x-tape.x, dy=y-tape.y, c=Math.cos(tape.angle), s=Math.sin(tape.angle);
    if (Math.abs(dx*c+dy*s)<=72 && Math.abs(dy*c-dx*s)<=47) return 'toggle';
    if (x>=181 && x<379) {
      const i=rows.findIndex(top=>y>=top-2 && y<top+rowHeight+2);
      if (i>=0) return i;
    }
    return null;
  }

  function shape(color,...points) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();
    ctx.fill();
  }

  function street(color) {
    if (!drawLangstrasseBackdrop(1,2)) drawSoftBg(0);
    box(0,0,W,H,'#160b2b81');
    const glow = ctx.createRadialGradient(85,80,25,85,80,120);
    glow.addColorStop(0,color+'a0');
    glow.addColorStop(1,color+'00');
    box(0,0,190,footer,glow);
    for (const [y,h,alpha] of [[56,11,'38'],[75,2,'90'],[142,26,'39'],[186,2,'77']]) {
      shape(color+alpha,0,y,190,y-76,190,y-76+h,0,y+h);
    }
    shape(ink,179,0,384,0,384,194,162,194);
    shape(color,176,0,179,0,162,194,159,194);
    shape(color+'a6',170,0,172,0,164,67);
    shape(color+'a6',161,116,155,194,152,194);
  }

  function reel(x,angle) {
    ctx.save();
    ctx.translate(x,42);
    // The hub and gear teeth turn together, inside the stationary window.
    for (const [r,c] of [[11,'#514162'],[10,ink],[9,cream],[7,'#231831']]) {
      ctx.fillStyle=c;
      ctx.beginPath();
      ctx.arc(0,0,r,0,2*Math.PI);
      ctx.fill();
    }
    ctx.rotate(angle);
    for (let i=0;i<6;i++) {
      box(-1,-8,2,4,cream);
      ctx.rotate(Math.PI/3);
    }
    ctx.restore();
  }

  function cassette(color,index,position,fraction) {
    // A black C-60 with a screen-printed label, transparent spool window
    // and a bevel along its lower edge. The left reel unwinds into the right.
    ctx.save();
    ctx.translate(tape.x,tape.y);
    ctx.rotate(tape.angle);
    ctx.translate(-70,-45);
    box(1,6,141,90,'#070412cc');
    box(-2,1,144,90,'#090719');
    box(1,-2,138,96,'#090719');
    box(0,1,140,89,'#493454');
    box(1,0,138,87,'#21182f');
    box(1,0,138,1,cream);
    box(0,1,2,83,color);
    box(138,1,2,86,'#785d8c');
    box(4,86,132,1,'#8d7094');
    for (let y=12;y<77;y+=3) for (const x of [3,133]) box(x,y,4,1,'#5c456a');
    for (const x of [7,133]) for (const y of [6,81]) {
      box(x-3,y-3,6,6,ink);
      box(x-2,y-2,4,4,'#b6a2bf');
      box(x-1,y-1,2,2,'#493454');
    }
    box(9,9,122,59,'#0b0714');
    box(10,10,120,56,cream);
    box(12,12,12,12,ink);
    label(index+1,18,15,cream,1,'center');
    ctx.save();
    ctx.transform(1,0,-.21,1,0,0);
    ctx.scale(1.36,1.36);
    label('LANGSTRASSE',26,10,ink);
    ctx.restore();
    for (let i=0;i<3;i++) {
      const x=121+i*2;
      shape(ink,x,22,x+2,14,x+3,14,x+1,22);
    }
    box(10,25,120,33,ink);
    box(10,26,120,11,color);
    box(10,38,120,7,rose);
    box(10,46,120,5,'#ad52a8');
    box(10,52,120,4,'#653a98');
    box(22,28,96,28,ink);
    box(19,31,102,22,ink);
    box(52,34,36,16,'#55456a');
    box(53,35,34,14,'#b8a6c0');
    const wind=Math.round(fraction*12);
    box(53,35,14-wind,14,'#32213d');
    box(85-wind,35,2+wind,14,'#32213d');
    for(let i=-3;i<=3;i++) box(70+i*4,46,1,i%3===0?-7:-3,'#0f0a2088');
    reel(35,-position*2.5);
    reel(105,-position*2.5);
    box(15,61,54,1,ink);
    box(71,61,37,1,ink);
    for(let i=111;i<127;i+=3) box(i,60,2,3,ink);
    shape('#8d7094',21,86,27,69,113,69,119,86);
    shape('#30243e',23,87,28,70,112,70,117,87);
    for (let i=0;i<4;i++) {
      const x=[33,48,92,107][i];
      box(x-3,77,6,6,'#a3839e');
      box(x-3,76,6,6,ink);
    }
    box(60,80,20,9,ink);
    box(68,72,4,4,'#8d7094');
    box(69,73,2,2,ink);
    shape('#ffffff1f',8,65,59,1,78,1,9,86);
    shape('#ffffff21',16,86,84,1,89,1,20,86);
    ctx.restore();
  }

  function heading(color,beat,playing) {
    ctx.save();
    ctx.translate(86,4);
    ctx.transform(1,0,-.18,1,0,0);
    label('JUKEBOX',3,4,ink,3,'center');
    label('JUKEBOX',2,2,color,3,'center');
    label('JUKEBOX',0,0,cream,3,'center');
    ctx.restore();
    for (let i=0;i<5;i++) {
      const n=playing?Math.round(4+2*Math.sin(beat*Math.PI+i*1.6)):[2,4,6,3,5][i];
      for (let y=0;y<n;y++) {
        for (const x of [3+i*4,165-i*4]) box(x,23-y*3,2,2,color);
      }
    }
  }

  function row(track,i,selected,playing,saved,boss) {
    const y=rows[i], color=track.color, fg=selected?ink:cream;
    box(184,y,191,rowHeight,selected?color:'#30233f');
    box(184,y,3,rowHeight,color);
    if (selected) {
      shape('#ffffff38',222,y,273,y,236,y+rowHeight,185,y+rowHeight);
      for (const x of [182,377]) for (const v of [y-2,y+rowHeight+2]) {
        const sx=x===182?1:-1, sy=v<y?1:-1;
        box(x,v,11*sx,2*sy,cream);
        box(x,v,2*sx,10*sy,cream);
      }
    }
    const icon=selected?ink:color, mark=selected?color:ink;
    box(190,y+6,15,15,icon);
    label(i+1,198,y+10,mark,1,'center');
    label(track.title,210,y+2,fg,2);
    label(track.genre,210,y+18,selected?ink:pale);
    label(track.bpm+' BPM',354,y+18,icon,1,'right');
    if (saved || boss) {
      box(321,y+3,33,11,icon);
      label(boss?'BOSS':'LEVEL',337,y+5,mark,1,'center');
      // Nachtzug can also be selected as the street track.
      if (saved && boss) label('LEVEL',297,y+18,icon,1,'center');
    }
    if (playing) {
      box(360,y+8,3,11,icon);
      box(366,y+8,3,11,icon);
    } else {
      shape(icon,361,y+7,370,y+13,361,y+20);
    }
  }

  function speaker(silent,color) {
    box(16,159,3,3,color);
    shape(color,18,159,22,156,22,165,18,162);
    if (silent) {
      for (let i=0;i<5;i++) {
        box(23+i,158+i,1,1,color);
        box(23+i,162-i,1,1,color);
      }
    } else {
      box(24,159,1,3,color);
      box(26,157,1,1,color);
      box(27,158,1,5,color);
      box(26,163,1,1,color);
    }
  }

  function player({playing,muted,position,duration,problem,level,adjustingVolume},color,fraction) {
    const clock = seconds => Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
    box(9,151,141,31,'#110b22f0');
    speaker(muted || level===0,muted || level===0 ? rose:color);
    if (problem || muted || level===0) {
      const message=problem?'TRY AGAIN':muted?'M  UNMUTE':'+  VOLUME UP';
      label(message,86,157,rose,1,'center');
    } else if (adjustingVolume) {
      label('VOLUME',33,157,color);
      ctx.fillStyle=cream;
      ctx.font='bold 10px monospace';
      ctx.textAlign='right';
      ctx.textBaseline='alphabetic';
      ctx.fillText(Math.round(level*100)+'%',143,164);
    } else {
      label(playing?'PLAYING':position?'PAUSED':'READY',33,157,color);
      label(duration>0?clock(position)+' / '+clock(duration):'1-6 PREVIEW',143,157,cream,1,'right');
    }
    const amount=adjustingVolume?level:fraction;
    box(16,171,127,4,'#544365');
    box(16,171,Math.round(127*amount),4,color);
    box(16+Math.round(124*amount),170,3,6,cream);
  }

  function actions(color,saved) {
    box(0,footer,W,H-footer,'#090617');
    box(0,footer,196,1,'#574267');
    for (const [x,key,title] of [[10,'ESC','Back'],[89,'0','Original']]) {
      box(x,201,24,16,'#392c49');
      label(key,x+12,206,cream,1,'center');
      ctx.textBaseline='alphabetic';
      ctx.font='bold 11px monospace';
      ctx.textAlign='left';
      ctx.fillStyle=key==='0' && saved===-1 ? cream:pale;
      ctx.fillText(title,x+30,213);
    }
    shape(color,192,194,W,194,W,H,183,H);
    box(197,201,38,16,ink);
    label('ENTER',216,206,color,1,'center');
    label('USE TRACK',302,202,ink,2,'center');
    shape(ink,367,203,374,209,367,215);
  }

  function draw(view) {
    const {tracks,index,playing,position,duration,saved,muted,problem,level}=view;
    const track=tracks[index], color=track.color;
    const fraction=duration>0 ? clamp(position/duration,0,1):0;
    ctx.save();
    street(color);
    cassette(color,index,position,fraction);
    player(view,color,fraction);
    heading(color,position*track.bpm/60,playing && !muted && level!==0 && !problem);
    tracks.forEach((t,i)=>row(t,i,i===index,playing && i===index,saved===i,t===view.bossTrack));
    actions(problem?'#796c86':color,saved);
    ctx.restore();
  }

  return {draw,hit};
})();
