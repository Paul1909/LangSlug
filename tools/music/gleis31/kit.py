from pathlib import Path
import struct as S,math
f=Path('/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls').read_bytes()
def chunks(data):
 i=0
 while i<len(data)-7:
  tag,n=S.unpack_from('<4sI',data,i)
  b=data[i+8:i+8+n]
  if tag in (b'LIST',b'RIFF'): tag,b=b[:4],b[4:]
  yield tag.decode(),b
  i+=8+n+(n%2)
def get(data,key):return [v for k,v in chunks(data) if k==key]
def name(data): return dict(chunks(dict(chunks(data)).get('INFO',b''))).get('INAM',b'').decode(errors='replace').strip('\0 ')
main=dict(chunks(f[12:]))
wav=get(main['wvpl'],'wave')
inst=get(main['lins'],'ins ')
def reg(num):
 for r in get(dict(chunks(inst[num]))['lrgn'],'rgn '):
  x=dict(chunks(r))
  a,b=S.unpack_from('<HH',x['rgnh'])
  ix=S.unpack_from('<I',x['wlnk'],8)[0]
  yield a,b,ix,x
def info(i):
 for a,b,ix,x in reg(i):
  if not(33<=a<=59) and i>180: continue
  d=dict(chunks(wav[ix]));fmt=S.unpack_from('<HHIIHH',d['fmt ']);r=x['wsmp'];_,n,cs,g,o,lp=S.unpack_from('<IHhiII',r)
  print(f"{a:2}–{b:2} {ix:3} {name(wav[ix]):10} {fmt[2]} {fmt[5]} {len(d['data'])//fmt[4]} base {n} {cs} {list(S.unpack_from('<II',r,28)) if lp else ''}")
if __name__=='__main__':
 print([(i,name(e)) for i,e in enumerate(inst) if 'Kit' in name(e) or not i%20 or i>221])
 for i in range(len(inst)-1,0,-1):
  if S.unpack_from('<I',dict(chunks(inst[i]))['insh'],4)[0]&0x80000000: 
   if 'STAND' in name(inst[i]).upper() or 'POWER' in name(inst[i]).upper(): print(i,name(inst[i]));info(i)
