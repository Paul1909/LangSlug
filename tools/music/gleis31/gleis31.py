from pathlib import Path
from random import Random
from math import *
def start(i,name,bpm,bars,tonic):
 global events,spec,title,rng,base
 title=name;spec=(i,bpm,bars);events=[];base=tonic;rng=Random(321+i)
def emit(voice,at,key,duration=0,vol=1,bend=0):
 assert 0<=at<spec[2]*16,(voice,at,key)
 events.append((voice,at,key,duration,vol,bend))
def save():
 with open(title+'.score','w') as f:
  print(*spec,file=f)
  for e in sorted(events,key=lambda e:e[1]):print(*e,file=f)
def bar(i): 
 global t;t=i*16
def drums(kicks,snares,cym='h',crash=0,fill=0,ghost=(),opens=()):
 def hit(key,at,v=1,p=0,length=0): emit('d',t+at,key,length,v,p)
 for a in kicks:
  hit(36,a,1.04 if a%4==0 else .92 if a%2==0 else .825)
 for a in snares: hit(38,a,1,-.04)
 for a in ghost: hit(38,a,.32,-.04)
 if crash: hit(crash,0,1.03,-.46 if crash==49 else .54)
 end=16-[0,2,4,6,8,4][fill]
 for a in range(0,end,4 if cym in ('q','C') else 2):
  if a==0 and crash:continue
  if cym=='-':continue
  v=1 if a%4==0 else .74
  if a in opens:hit(46,a,v*.89,-.39,1.94)
  elif cym=='r':hit(51,a,v,.36)
  elif cym=='b':hit(53 if a%4==0 else 51,a,v*.75,.41)
  elif cym=='C':hit(52 if a in (4,12) else 57,a,v*.71,.53 if a in (0,8) else -.39)
  elif cym=='o':hit(46,a,v*.69,-.35,2.2)
  elif cym=='q':hit(46,a,v*.7,-.38,3.1)
  else:hit(42,a,v*.89,-.30)
 notes=[[],[47,43],[38,48,45,41],[38,38,48,45,43,41],[38,38,47,47,45,45,41,41],[38,38,38,38]][fill]
 for i,key in enumerate(notes):
  if end+i in snares and key==38:continue
  hit(key,end+i,.94 if not i%2 else .81,{38:-.04,48:-.36,47:-.25,45:.13,43:.29,41:.51}[key])

# Gleis 31 • two-note whistle call, a sax break and double-time chorus.
start(3,'gleis31',152,32,38)
# roots, top voicings, bass passing tones
chord={
 'd':(38,(57,62,65,69),(38,41,45,48)),
 'b':(34,(58,62,65,70),(34,38,41,45)),
 'g':(31,(58,62,67,70),(31,34,38,41)),
 'a':(33,(57,61,64,67),(33,37,40,43)),
 'f':(41,(57,60,65,69),(41,45,48,52)),
 'c':(36,(55,60,64,67),(36,40,43,46))}
form='dbga'+'dbga'+'gdcf'+'bgda'+'bfcd'+'bfca'+'dbga'+'bgda'
# each horn phrase is a list of time, pitch, articulation duration
chorus=[
 [(0,69,1.55),(2,69,1.45),(5,72,1.2),(6,74,3.8),(11,72,1.1),(12,69,1.8),(14,65,1.55)],
 [(0,70,3.35),(4,69,1.7),(6,65,1.55),(10,62,2.8),(14,65,1.5)],
 [(0,67,1.55),(2,67,1.5),(5,69,1.2),(6,70,3.5),(11,69,1.1),(12,67,1.6),(14,65,1.45)],
 [(0,64,2.9),(4,61,1.7),(6,64,1.4),(10,69,1.4),(12,67,1.6),(14,64,1.5)],
 [(0,69,1.55),(2,69,1.45),(5,72,1.2),(6,74,4.7),(12,76,1.6),(14,77,1.6)],
 [(0,77,3.5),(4,74,1.6),(6,70,1.6),(10,69,1.6),(12,70,1.6),(14,72,1.6)],
 [(0,74,2.9),(4,70,1.7),(6,67,1.4),(9,65,1.1),(10,67,2.8),(14,70,1.6)],
 [(0,69,1.7),(3,67,1.55),(6,64,1.8),(10,61,1.6),(12,62,2.6)]]
solo=[
 [(2,62,1.7),(5,65,1.05),(6,67,3.7),(10,70,1.45),(12,69,1.5),(14,67,1.4)],
 [(0,65,1.9),(3,62,3.7),(10,57,1.75),(12,60,1.6),(14,62,1.55)],
 [(0,64,3.0),(4,67,1.4),(6,64,1.4),(8,60,3.2),(12,62,1.3),(14,64,1.4)],
 [(0,65,5.1),(6,69,1.45),(8,67,2.7),(12,65,3.2)],
 [(0,62,1.6),(2,65,1.55),(5,67,1.05),(6,70,3.6),(12,69,1.5),(14,65,1.5)],
 [(0,67,3.1),(4,65,1.6),(6,62,3.5),(10,65,1.25),(12,62,1.35),(14,58,1.5)],
 [(0,57,1.7),(3,60,1.2),(4,62,4.8),(10,65,1.8),(12,64,1.6),(14,62,1.4)],
 [(0,61,1.7),(3,64,1.6),(6,69,2.5)]]
lift=[
 [(0,70,5.4),(6,69,1.65),(8,65,3.5),(12,62,2.8)],
 [(0,65,1.6),(2,65,1.7),(6,69,3.4),(10,72,5.4)],
 [(0,72,5.4),(6,70,1.6),(8,67,3.4),(12,64,2.8)],
 [(0,65,1.65),(2,65,1.6),(6,69,3.5),(10,74,4.8)],
 [(0,77,5.6),(6,76,1.6),(8,74,3.6),(12,70,3.0)],
 [(0,69,1.65),(2,69,1.6),(6,72,3.3),(10,77,4.6)],
 [(0,76,3.3),(4,74,1.6),(6,72,1.6),(9,70,1.1),(10,69,2.9),(14,67,1.5)],
 [(0,69,1.6),(3,69,1.6),(6,69,3.25),(12,64,1.6),(14,67,1.6)]]
for i,c in enumerate(form):
 bar(i)
 r,h,walk=chord[c]; nextroot=chord[form[(i+1)%32]][0]
 punk=16<=i<24
 dub=8<=i<16
 stop=i in (7,15,23,31)
 if stop:
  drums([0,3,6],[3,6],'-',57,3 if i!=31 else 2)
 elif punk:
  drums([0,2,6,8,10,14] if i%2 else [0,2,7,8,14],[4,12],'o',49 if not i%2 else 0,1 if i==19 else 0)
 else:
  drums(([0,7,8,10] if dub else [0,6,8,14]) if not i%2 else [0,3,6,10,14],[4,12],'r' if i>=24 or 4<=i<7 else 'h',49 if not i%4 else 0,1 if i%4==3 else 0,(11,) if not i%2 else (2,),[6,14] if i%2 else [14])
 if stop:
  bassline=[(0,r),(3,r),(6,r+12)]
 elif punk:
  bassline=[(a,r if a<9 else r+7 if a<13 else nextroot-1) for a in range(0,16,2)]
 else:
  bassline=[(0,r),(3,walk[1]),(4,walk[2]),(6,r+12),(8,walk[3]),(12,walk[2]),(14,nextroot+1)] if not i%2 else [(0,r),(2,r+12),(4,walk[3]),(7,walk[1]),(8,walk[2]),(10,walk[1]),(12,r),(14,nextroot-1)]
 for j,(a,k) in enumerate(bassline):
  end=bassline[j+1][0] if j+1<len(bassline) else 16
  emit('b',t+a,k,min(2.1 if stop else 3.7,end-a-.08),1 if a%4==0 else .84)
 if not stop:
  for a in (2,6,10,14):
   for j,k in enumerate(h[::-1]):
    emit('x',t+a+.055*j,k,1.03-.03*j,1 if a in (6,14) else .83)
    emit('y',t+a+.085,k-12,1.45,.43)
   if dub or i%2:
    emit('w',t+a+1.2,h[-1],.59,.41)
 if punk or stop or i>=24 or i in (0,4):
  for a,k in ([(0,1.62),(3,1.62),(6,2.8)] if stop else [(0,3.7),(4,1.5),(6,3.6),(10,1.75),(12,1.6),(14,1.6)] if punk else [(0,2.8),(8,1.7)]):
   emit('p' if k>1.7 or stop else 'g',t+a,r+12 if r<36 else r,k,.93 if punk or stop else .61)
 # Last four bars trade the front line over a turnaround.
 tune=(solo if dub else lift if punk else chorus)[i%8]
 if i==28:tune=lift[4]
 if i==29:tune=chorus[6]
 if i==30:tune=chorus[0]
 if i==31:tune=[(0,69,1.7),(3,67,1.4),(6,64,2.0),(12,61,1.4),(14,64,1.4)]
 for j,(a,k,length) in enumerate(tune):
  bend=-.65 if length>2.9 else -.16
  accent=.97 if length>2.8 or a%4==0 else .86
  if dub:
   emit('z',t+a,k,length,1.31,bend)
  else:
   emit('u',t+a,k,length,accent,bend)
   if j<2 or length>2.3 or i>=24 or stop:
    emit('z',t+a+.065,k-12,length,.74,-.32)
 if dub and not stop:
  for a in ([10,14] if i%2 else [2,6]):
   emit('u',t+a,h[0]+12,1.21,.54,-.38)
   emit('v',t+a,h[1]-12,1.25,.82,-.25)
 else:
  for j,a in enumerate([0,3,6] if stop else [0,6,10] if i%2 else [0,2,6,12]):
   emit('v',t+a,h[j%3]-12,2.5 if a==6 else 1.45,.82,-.38)
save()
