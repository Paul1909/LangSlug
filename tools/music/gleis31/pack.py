from kit import *
kit={36:(228,36),38:(226,38),39:(228,38),40:(228,40),41:(226,41),43:(226,43),45:(226,45),47:(226,47),48:(226,48),49:(226,49),51:(226,51),42:(226,42),46:(226,46),52:(226,52),53:(226,53),57:(226,57)}
with open('drums.tmp','wb') as kitfile:
 for note,(prog,key) in kit.items():
  for lo,hi,ix,r in reg(prog):
   if not lo<=key<=hi: continue
   w=dict(chunks(wav[ix]));rate=S.unpack_from('<I',w['fmt '],4)[0];_,n,cs,g,o,lp=S.unpack_from('<IHhiII',r['wsmp']);start,length=S.unpack_from('<II',r['wsmp'],28) if lp else (0,0)
   samples=w['data']
   kitfile.write(S.pack('<iiiif',note,len(samples),start,length,rate*2**((key-n+cs/100)/12)))
   kitfile.write(samples)
with open('drums.tmp','ab') as kf:
 for prog,key,id in [(100,63,70),(100,70,71),(100,76,72),(101,53,73),(101,60,74),(117,58,75),(117,64,76),(117,69,77),(58,64,78),(35,65,79),(61,64,80)]:
  for lo,hi,ix,r in reg(prog):
   if not lo<=key<=hi:continue
   w=dict(chunks(wav[ix]));rate=S.unpack_from('<I',w['fmt '],4)[0];_,n,cs,g,o,lp=S.unpack_from('<IHhiII',r['wsmp']);startPos,length=S.unpack_from('<II',r['wsmp'],28) if lp else (0,0)
   samples=w['data']
   assert S.unpack_from('<H',w['fmt '],14)[0]==8
   kf.write(S.pack('<iiiif',id,len(samples),startPos,length,rate*2**((60-n+cs/100)/12)))
   kf.write(samples)
   break
