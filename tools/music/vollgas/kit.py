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
