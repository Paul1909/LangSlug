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

start(4,'vollgas',168,36,45)
A,F,D,E,C,G,Bb=45,41,50,40,48,43,46
changes=[A,F,D,E,A,F,D,E,C,G,D,A,F,C,D,E,A,Bb,A,E,F,G,A,E,A,F,D,E,A,F,D,E,F,D,E,E]
# Each lead figure consists of a scoop or sustained opener followed by a tremolo run.
hook=[
 [(0,69,2.7,-2),(3,68,.87),(4,69,1.75),(6,72,1.81),(8,76,1),(9,76,1),(10,76,1),(11,76,1),(12,74,1.8),(14,72,1.67)],
 [(0,69,3.45),(4,65,1.4),(6,69,1.5),(8,72,2.69,-1),(11,71,.9),(12,69,1.45),(14,65,1.55)],
 [(0,65,1.61),(2,69,1.8),(4,74,.95),(5,74,.95),(6,74,.95),(7,74,.95),(8,77,2.85,-2),(11,76,.87),(12,74,1.64),(14,72,1.6)],
 [(0,71,4.9,-2),(6,68,1.69),(8,64,2.7),(12,64,.9),(13,65,.91),(14,67,.93),(15,68,.93)],
 [],
 [(0,77,2.95,2),(3,79,.96),(4,77,2.8),(8,72,1.88),(10,69,1.79),(12,65,1.68),(14,69,1.65)],
 [(0,74,2.2,-2),(3,74,.87),(4,77,1.55),(6,76,1.68),(8,74,.92),(9,74,.92),(10,74,.92),(11,74,.92),(12,72,1.66),(14,71,1.66)],
 [(0,68,1.85),(2,71,1.85),(4,76,2.55,-2),(7,74,.9),(8,72,1.3),(10,71,1.55)]]
hook[4]=hook[0]
chorus=[
 [(0,79,5.5,-2),(6,76,3.7),(10,72,1.6),(12,76,2.95)],
 [(0,74,3.4),(4,71,1.5),(6,74,6.5,-2),(14,72,1.7)],
 [(0,69,2.6),(3,74,.9),(4,77,4.8,-1),(10,76,1.6),(12,74,1.7),(14,72,1.7)],
 [(0,76,8,-2),(10,72,1.7),(12,71,1.7),(14,69,1.7)],
 [(0,65,1.5),(2,69,1.5),(4,72,4.8),(10,77,1.5),(12,76,1.6),(14,74,1.6)],
 [(0,72,4.8,-1),(6,67,1.7),(8,64,2.7),(12,67,3.7,2)],
 [(0,69,1.6),(2,74,1.5),(4,77,4.4),(9,74,.89),(10,76,1.53),(12,77,1.66),(14,79,1.8)],
 [(0,80,5.8,-1),(6,76,1.6),(8,64,2.65,-2)]]
def play(phrase,harm=False):
 for pos,k,dur,*bend in phrase:
  emit('l',t+pos,k,dur,.85 if pos%2 else 1.03,bend[0] if bend else 0)
  if harm:
   interval={0:3,2:3,4:4,5:3,7:3,8:4,9:4,11:3}.get(k%12,4)
   emit('t',t+pos,k-interval,dur,.91,bend[0] if bend else 0)
for i,root in enumerate(changes):
 bar(i)
 r=root-12
 nxt=changes[(i+1)%len(changes)]-12
 pickup=nxt+(1 if nxt<r else -1)
 if i<8 or 24<=i<32:
  j=i%8
  play(hook[j],i>=24 and j in [0,2,4,5,6,7])
  drums([[0,3,6,8,10],[0,2,6,8,11,14],[0,3,6,8,10],[0,2,6,8,10]][j%4],[4,12],
       'r' if i>=24 else 'h',49 if j==0 else 57 if j==4 else 0,2 if j==7 else 1 if j==3 else 0,[9] if j%2 else [],[6,14])
  pattern=[(0,'p',2.6),(3,'m',.77),(4,'g',1.38),(6,'p',2.76),(10,'m',1.14),(12,'g',1.33),(14,'m',1.26)]
  if j%2:pattern=[(0,'p',1.6),(2,'g',1.36),(4,'m',1.25),(6,'g',1.35),(8,'p',3.31),(12,'p',1.53),(14,'g',1.4)]
  low=[r,r,r+7,r,r,r+12,r+7,pickup]
 elif i<16:
  j=i-8
  play(chorus[j],j in [0,1,4,5])
  drums([0,2,6,8,10,14] if j%2==0 else [0,3,6,8,11],[4,12] if j!=7 else [4],'o',49 if j%4==0 else 57 if j==2 else 0,3 if j==7 else 1 if j==3 else 0)
  pattern=[(0,'p',5.41),(6,'p',1.72),(8,'p',3.45),(12,'g',1.45),(14,'p',1.56)]
  low=[r,r,r,r+7,r+12,r+7,r+(3 if root in (A,D) else 4),pickup]
 elif i<20:
  j=i-16
  play([(0,r+24,1.55,-1),(3,r+24,.8),(4,r+27,1.6),(6,r+24,1.4),(10,r+31,1.57),(12,r+30,1.53),(14,r+29,1.5)] if j!=3 else [(0,56,3.3),(4,59,3.5),(8,64,3.33,-2)])
  drums([0,3,6,10,14],[8],'b',57 if not j else 0,2 if j==3 else 0,[7,11])
  pattern=[(0,'p',1.6),(3,'g',.85),(4,'m',1.28),(6,'p',1.4),(10,'g',1.37),(12,'g',1.5),(14,'g',1.31)]
  low=[r,None,r,r,None,r+7,r+6,r+5]
 elif i<24:
  j=i-20
  for a in range(4):
   emit('a',t+4*a,r+24+[0,7,12,7][a],3.87,.87,.4*(-1)**a)
  play([(0,[65,67,69,71][j],10.5,-2),(12,[69,71,72,74][j],3.4)] if j!=3 else [(a,76,.95) for a in range(10)])
  drums([0,4,8,12],[4,12] if j<2 else [2,4,6,8,10,12,14] if j==2 else [2,4,6],['q','q','o','C'][j],49 if j==0 else 0,4 if j==3 else 0)
  pattern=[(0,'p',7.2),(8,'p',6.5)] if j<2 else [(a,'g',1.48) for a in range(0,16,2)]
  low=[r,r,r,r,r+7,r,r+7,pickup]
 else:
  j=i-32
  play([[(0,77,4.8,-2),(6,76,1.72),(8,72,2.84),(12,69,3.14)],hook[2],[(a,k,.92) for a,k in enumerate([64,64,64,64,68,68,68,68,71,71,71,71,74,74,74,74])],[(0,76,5.9,-2),(8,64,1.53),(12,64,.91),(13,65,.91),(14,67,.91),(15,68,.97)]][j],j<2)
  drums([0,2,6,8,10] if j<3 else [0,6,8],[4,12] if j<3 else [4,8],'r' if j<3 else '-',49 if j==0 else 57 if j==3 else 0,3 if j==2 else 0)
  pattern=[(0,'p',3.78),(4,'g',1.31),(6,'p',1.65),(8,'p',3.5),(12,'g',1.55),(14,'g',1.5)]
  low=[r,r,r+7,r,r,r+7,r+12,pickup]
 stop=10 if i in [15,23,35] else 12 if i in [7,19,31] else 16
 for a,voice,d in pattern:
  if a<stop:emit(voice,t+a,root,min(d,stop-a-.1),.89 if voice=='p' else 1.)
 for n,k in enumerate(low):
  if k is not None and n*2<stop:emit('b',t+n*2,k,1.8,.95 if n%2 else 1.1)
save()
