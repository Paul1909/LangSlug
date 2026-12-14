from kit import *
kit={36:(228,36),38:(226,38),39:(228,38),40:(228,40),41:(226,41),43:(226,43),45:(226,45),47:(226,47),48:(226,48),49:(226,49),51:(226,51),42:(226,42),46:(226,46),52:(226,52),53:(226,53),57:(226,57)}
# Picked clean guitar at five positions plus bass pick for extra attack.
kit.update({80:(58,48),81:(58,60),82:(58,67),83:(58,72),84:(58,83),85:(70,30),86:(70,40),87:(70,50)})
with open('drums.tmp','wb') as kitfile:
 for note,(prog,key) in kit.items():
  for lo,hi,ix,r in reg(prog):
   if not lo<=key<=hi: continue
   w=dict(chunks(wav[ix]));rate=S.unpack_from('<I',w['fmt '],4)[0];_,n,cs,g,o,lp=S.unpack_from('<IHhiII',r['wsmp']);start,length=S.unpack_from('<II',r['wsmp'],28) if lp else (0,0)
   samples=w['data']
   kitfile.write(S.pack('<iiiif',note,len(samples),start,length,rate*2**((key-n+cs/100)/12)))
   kitfile.write(samples)
