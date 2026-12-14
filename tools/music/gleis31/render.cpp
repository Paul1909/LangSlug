// Stereo ska score renderer. Input times are sixteenths at the song tempo.
#include <cmath>
#include <cstdlib>
#include <cstdio>
#include <string>
#include <vector>
#include <fstream>
#include <iostream>
#include <algorithm>
#include <random>
using namespace std;
using F = vector<float>;
const int R=32000; const double pi=M_PI, tau=pi*2;
int N, song; double step;
mt19937 rng;
double u(){return rng()*(1./4294967296.);}
double noise(){return 2*u()-1;}
double pitch(double key){return 440*exp2((key-69)/12.);}
double sq(double x){return x*x;}
double sat(double a){return a/(1+abs(a));}
int pos(double t,double offset=0){return ((int)round((t*step+offset)*R)+N)%N;}
string filename;
struct Filter{
 double b0=0,b1=0,b2=0,a1=0,a2=0,z1=0,z2=0;
 Filter(char type,double f,double q=.71,double db=0,double rate=R){
  double a=pow(10.,db/40),w=tau*f/rate,c=cos(w),d=sin(w)/(2*q),a0=1+d;
  a1=-2*c;a2=1-d;
  if(type=='h'){b0=b2=(1+c)/2;b1=-1-c;}
  if(type=='l'){b0=b2=(1-c)/2;b1=1-c;}
  if(type=='p'){b0=1+d*a;b1=-2*c;b2=1-d*a;a0=1+d/a;a2=1-d/a;}
  b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;
 }
 double at(double x){
  double y=b0*x+z1;z1=b1*x-a1*y+z2;z2=b2*x-a2*y;return y;
 }
 void run(F& buf){
  for(int i=(int)buf.size()-4096;i<buf.size();i++) at(buf[i]);
  for(auto& x:buf) x=at(x);
 }
};
struct Stem{
 F l,r;
 void init(){l.assign(N,0);r.assign(N,0);}
 void mix(int n,double a,double pan){l[n]+=a*sqrt(1-pan);r[n]+=a*sqrt(1+pan);}
 void add(Stem& b,double gain,double width=1){
  for(int i=0;i<N;i++){
   double mid=.5*(b.l[i]+b.r[i])*gain,side=.5*(b.l[i]-b.r[i])*gain*width;
   l[i]+=mid+side;r[i]+=mid-side;
  }
 }
 void filter(char type,double f,double q=.71,double db=0){
  Filter(type,f,q,db).run(l);Filter(type,f,q,db).run(r);
 }
 double rms(){double a=0;for(int i=0;i<N;i++)a+=sq(l[i])+sq(r[i]);return sqrt(a/(2*N));}
 double peak(){double p=0;for(auto buf:{&l,&r})for(auto a:*buf)p=max(p,abs(double(a)));return p;}
 void gain(double g){for(auto v:{&l,&r}) for(auto& x:*v)x*=g;}
 void level(string name,double db,double pct=.85){
  // Level by the upper percentiles of 70 ms windows, retaining natural rests.
  vector<double> win;
  for(int i=0;i+2240<N;i+=2240){
   double a=0;for(int k=i;k<i+2240;k++)a+=sq(l[k])+sq(r[k]);win.push_back(sqrt(a/4480));
  }
  sort(win.begin(),win.end());
  double active=win[size_t(pct*win.size())];if(active<1e-6)return;
  gain(pow(10.,db/20)/active);
  fprintf(stderr,"%-10s %5.1f dB avg   %5.1f peak\n",name.c_str(),20*log10(rms()),20*log10(peak()));
 }
 void delay(double time,double boost,bool cross){
  int d=round(time*R);F a=l,b=r;
  for(int k=0;k<N;k++){int j=(k+N-d)%N;l[k]+=boost*(cross?b[j]:a[j]);r[k]+=boost*(cross?a[j]:b[j]);}
 }
} rhythm,bass,lead,twin,kick,snare,toms,metal,pad,echo,mix,room;
struct KitSample{
 int count,loop,len;
 double rate;
 F pcm;
 double read(double address) {
  if(len>0 && address>=loop+len)address=loop+fmod(address-loop,len);
  int i=address; if(i>=count-1)return 0;
  return pcm[i]+(pcm[i+1]-pcm[i])*(address-i);
 }
} kit[128];
void loadkit(){
 ifstream in("drums.tmp",ios::binary);
 int key;
 while(in.read((char*)&key,4)){
  auto& s=kit[key];float r;
  in.read((char*)&s.count,4);in.read((char*)&s.loop,4);in.read((char*)&s.len,4);
  in.read((char*)&r,4);s.rate=r;
  vector<unsigned char>b(s.count);in.read((char*)b.data(),b.size());
  double peak=0;
  for(auto a:b)peak=max(peak,abs(double(a)-128.));
  for(auto a:b)s.pcm.push_back((double(a)-128.)/peak);
 }
}
void drum(double beat,int key,double vol,double dur,double pan){
 double jitter=noise()*.0026;
 int p=pos(beat,jitter+(key==38?.002:0)); auto& s=kit[key];
 double vel=vol*(.98+.055*noise()),tune=1+noise()*.023;
 double offset=0,phase=0;
 Filter hp('h',key==36?155:key==38?125:key<42?35:600);
 double tmax=key==36?.33:key==38?.42:(key==49||key==57||key==52)?2.1:key==51||key==53?.93:key==42?.08:key==46?.48:.52;
 if(dur>0)tmax=min(tmax,step*dur);
 double fund=key==36?53.*tune:key==38?191.*tune:94*exp2((key-41)/13.)*tune;
 for(int j=0;j<tmax*R;j++){
  int i=(p+j)%N;double t=j/double(R),v=s.read(offset);offset+=s.rate*tune/R;
  double end=min(1.,(tmax-t)/.009);
  if(key==36){
   double a=sin(tau*(fund*t+.57*(1-exp(-t*152))+.32*(1-exp(-t*27))));
   double punch=sin(tau*(fund*1.68*t+.47*(1-exp(-t*120))));
   double mix=.82*a*exp(-t*15.4)+.34*punch*exp(-t*33)+.53*hp.at(v)*exp(-t*13)+.22*noise()*exp(-t*530);
   kick.mix(i,tanh(1.65*mix)*vel*end,0);
  }else if(key==38){
   double a=sin(tau*(fund*t+.32*(1-exp(-t*140))))*.48*exp(-t*19);
   double b=sin(tau*(fund*1.81*t+.24*(1-exp(-t*100))))*.16*exp(-t*33);
   double snap=hp.at(v*.69+kit[39].read(t*kit[39].rate*tune*1.08)*.74+noise()*.17*exp(-t*20));
   snare.mix(i,tanh(1.75*(a+b+snap))*end*vel,pan);
  }else if(key==41||key==43||key==45||key==47||key==48){
   double a=sin(tau*(fund*t+.35*(1-exp(-t*113))))*.64*exp(-t*10.7);
   toms.mix(i,tanh(1.7*(a+.91*v*exp(-t*6)))*end*vel,pan);
  }else{
   double decay=key==42?22:key==46?8.6:key==51||key==53?4.9:2.25;
   double air=noise()*(key==42?.105:.071);
   double amp=key==42?1.27:key==46?.88:key==51?.77:.92;
   double wave=hp.at(v+air)*amp;
   metal.mix(i,wave*vel*exp(-t*decay)*end,pan);
  }
 }
}
// Electric string pickup. Two wavetables describe the bright pick transient and
// the remaining bridge-pickup harmonics. Detuned overdubs get independent picks.
const int TABLE=2048;
struct StringTone{
 double start[TABLE+1]={},ring[TABLE+1]={};
 StringTone(double pitchHz,double pick,double bridge,bool mute,bool bass,bool harmonic){
  double amp[50]={},energy=0;
  int count=min(47,int(7700/pitchHz));
  for(int h=1;h<=count;h++){
   double tilt=pow(double(h),bass?1.66:mute?1.40:1.24);
   amp[h]=(sin(pi*h*bridge)+.032)*sin(pi*h*pick)/tilt;
   if(harmonic)amp[h]*=(h%3==0?3.5:.4);
   amp[h]*=1+.22*noise();
   if(mute&&h==1)amp[h]*=1.6;
   energy+=sq(amp[h]);
  }
  for(int h=1;h<=count;h++){
   double a=amp[h]/sqrt(energy),b=a*exp(-(h-1)*(mute?.215:bass?.37:.083));
   double phase=noise()*.34;
   double s=sin(phase),c=cos(phase),ds=sin(tau*h/TABLE),dc=cos(tau*h/TABLE);
   for(int i=0;i<=TABLE;i++){
    start[i]+=s*a;ring[i]+=s*b;
    double tmp=s*dc+c*ds;c=c*dc-s*ds;s=tmp;
   }
  }
 }
 double at(double phi,double env){
  double x=phi*TABLE;int n=x;
  return (start[n]+(start[n+1]-start[n])*(x-n))*env+(ring[n]+(ring[n+1]-ring[n])*(x-n))*(1-env);
 }
};
void stringNote(F& out,double beat,double delay,double key,double dur,double vol,
 bool mute,bool isBass,bool solo,double bend,bool pinch=false){
 double f=pitch(key),phi=.1*u(),len=dur*step;
 double vibration=(5.25+1.2*u()),vibWidth=solo?(.185+.09*u()):.047;
 double sharp=(isBass?.16:mute?.54:solo?.165:.39)*(.85+.35*u());
 StringTone tone(f,.115+.12*u(),isBass?.185:solo?.11:.068+.035*u(),mute,isBass,pinch);
 int st=pos(beat,delay);double rel=(isBass?.010:solo?.014:.009);
 double attack=.0016+.001*u(),decay=mute?10+4*u():isBass?2.4:solo?1.55:1.85;
 double noiseEnv=0;double sign=u()>.34?1:-1;
 double vibOnset=solo?.106:.19;
 double bright=1,loss=exp(-(mute?35:solo?8:13.)/R);
 for(int j=0;j<len*R;j++){
  double t=j/double(R);
  double vib=vibWidth*min(1.,max(0.,(t-vibOnset)*8))*sin(tau*t*vibration);
  double glide=bend>0?bend*(1-exp(-t*19)):bend<0?bend*exp(-t*32):0;
  double hz=f*exp2((vib+sharp*exp(-t*33)+glide)/12.);
  phi+=hz/R;phi-=floor(phi);
  double env=min(1.,t/attack)*exp(-decay*t)*min(1.,max(0.,(len-t)/rel));
  if(t>len-rel)env*=sq((len-t)/rel);
  double signal=tone.at(phi,bright);
  if(!isBass){
   double detune=solo?.005:.011;
   double phi2=fmod(phi+detune*f*t+.05*sin(52*t),1.);
   signal+=.27*tone.at(phi2,bright*.78);
  }
  double pick=noise();
  noiseEnv+=.45*(pick-noiseEnv);
  double rasp=(noiseEnv+.19*pick)*exp(-t*110)*(mute?.32:.245);
  out[(st+j)%N]+=sign*vol*env*(signal+rasp);
  bright*=loss;
 }
}
void rhythmNote(double beat,int key,double span,double vol,char style){
 bool pm=style=='m'||style=='g',single=style=='s'||style=='m'||style=='h',octave=style=='o';
 double len=span*(pm?.94:.995);
 for(int s=0;s<2;s++){
  F& buf=s?rhythm.r:rhythm.l;
  double lag=(s?.005:-.001)+.0029*noise();
  double cents=(s?.035:-.028)+noise()*.019;
  double amp=vol*(.96+noise()*.095)*(pm?1.55:.9);
  stringNote(buf,beat,lag,key+cents,len,amp,pm,false,false,0,style=='h');
  if(!single){
   double off=(.0012+u()*.0018);
   stringNote(buf,beat,lag+off,key+(octave?12:7)+cents+noise()*.026,len,.78*amp,pm,false,false,0);
   if(!pm&&!octave)stringNote(buf,beat,lag+2*off,key+12+cents+noise()*.035,len,.46*amp,pm,false,false,0);
  }
 }
}
void guitarAmp(F& buf,int side,bool solo){
 double f=2*R;
 Filter lo('h',solo?135:90,.69,0,f),tight('h',solo?265:song==1?243:185,.70,0,f);
 Filter pre('p',790,.74,4,f),mid('l',4800,.76,0,f),bias('h',52,.7,0,f);
 Filter anti('l',10000,.53,0,f),anti2('l',11500,.68,0,f);
 double prev=buf.back(),gain=solo?5.7:song==1?9.2:7.65;
 for(int i=-3200;i<N;i++){
  double x=buf[(i+N)%N];
  for(int sub=0;sub<2;sub++){
   double in=sub?x:(prev+x)*.5;
   double s=pre.at(tight.at(lo.at(in)));
   double v=mid.at(sat(gain*s));
   double out=bias.at(tanh(v*3.75+.23));
   out=anti2.at(anti.at(out));
   if(i>=0&&sub)buf[i]=out;
  }
  prev=x;
 }
 double shift=1+side*.047;
 Filter('h',solo?145:78,.86).run(buf);
 Filter('p',118*shift,.98,solo?-2:4.1).run(buf);
 Filter('p',380*shift,1.3,solo?-1.3:-5.9).run(buf);
 Filter('p',762*shift,1.7,solo?1.0:-3.0).run(buf);
 Filter('p',1190*shift,3.,2.2).run(buf);
 Filter('p',1580*shift,3.2,-2.9).run(buf);
 Filter('p',2080*shift,2.7,2.6).run(buf);
 Filter('p',2600*shift,3.1,-4.1).run(buf);
 Filter('p',3450*shift,3.4,3.2).run(buf);
 Filter('l',(solo?3900:4470)*shift,.84).run(buf);
 Filter('l',(solo?4010:4850)*shift,.64).run(buf);
 Filter('l',6290,.65).run(buf);
 // Close-miked speaker and short floor/wall reflections.
 F source=buf;
 for(int k=0;k<20;k++){
  int d=int(R*(.0005+.00022*k+u()*.00067));
  double v=(k%2?1:-1)*(.07+.2*u())*exp(-k*.094);
  for(int i=0;i<N;i++)buf[i]+=source[(i+N-d)%N]*v;
 }
}
void synth(double t,int key,double span,double velocity,double pan){
 int start=pos(t);double f=pitch(key),a=0,b=0,len=span*step;
 for(int j=0;j<R*(len+.13);j++){
  double x=j/double(R);
  a+=f/R;b+=f*1.005/R;
  double env=min(1.,x/.016)*exp(-x*1.45)*exp(-max(0.,x-len)*38);
  double s=sin(tau*a+1.9*exp(-x*6)*sin(3*tau*a))+.55*sin(tau*2*b)+.24*sin(tau*3*b);
  pad.mix((start+j)%N,s*env*velocity,pan);
 }
}
void ambience(Stem& stem,double len){
 // A short stereo room, with spill over the bar line on each pass.
 stem.filter('h',185);
 stem.filter('l',5800);
 F a=stem.l,b=stem.r;
 for(int side=0;side<2;side++){
  F& v=side?stem.r:stem.l; fill(v.begin(),v.end(),0);
  for(double ms:{17.7,23.5,29.9,34.8,37.2,43.8,50.2,58.7}){
   int d=round(R*.001*(ms+side*1.812+noise()*1.4));
   double fb=pow(.001, double(d)/R/len);
   F store(d,0);double lo=0;int k=0;
   for(int i=-int(len*R);i<N;i++){
    int at=(i+N)%N;
    double old=store[k];lo+=.55*(old-lo);
    store[k]=.62*(side?b:a)[at]+.38*(side?a:b)[at]+lo*fb;
    k=(k+1)%d;
    if(i>=0)v[i]+=old*.295;
   }
  }
 }
}
void writeWave(string name,Stem& track){
 ofstream out(name,ios::binary);
 auto w32=[&](int n){out.write((char*)&n,4);};
 auto w16=[&](short n){out.write((char*)&n,2);};
 out<<"RIFF";w32(N*4+36);out<<"WAVEfmt ";w32(16);w16(1);w16(2);w32(R);w32(R*4);w16(4);w16(16);out<<"data";w32(N*4);
 for(int i=0;i<N;i++)for(auto a:{track.l[i],track.r[i]})w16(round(clamp(double(a)*32767+(u()-u())*.85,-32766.,32766.)));
}
void winds(char type,double beat,int key,double span,double vol,double mod){
 bool guitar=type=='x'||type=='w', keys=type=='y', brass=type=='u',bone=type=='v';
 auto& s=kit[guitar?(type=='w'?80:78):keys?79:brass?(key<66?70:key<74?71:72):bone?(key<58?73:74):(key<61?75:key<66?76:77)];
 Stem &dest=(guitar||keys)?pad:brass?lead:twin;
 int st=pos(beat,.002+noise()*.004 +(bone?.006:0));
 double pan=guitar?-.52:keys?.58:brass?-.09:bone?-.34:.47, offset=0, freq=4.9+1.65*u(),len=span*step;
 double att=guitar?.001:.006, rel=guitar?.017:.029;
 double tune=noise()*.04;
 for(int i=0;i<len*R;i++){
   double t=i/double(R);
   double x=tune+mod*exp(-t*28)+(guitar?0:.13*min(1.,t*4)*sin(tau*t*freq));
   double pcm=s.read(offset);offset+=s.rate/R*exp2((key+x-60.)/12.);
   double env=min(1.,t/att)*min(1.,(len-t)/rel);
   dest.mix((st+i)%N,env*vol*tanh(1.4*pcm),pan);
 }
}
void mixdown(){
 guitarAmp(rhythm.l,-1,false);guitarAmp(rhythm.r,1,false);
 // The two takes meet in the middle on a small speaker.
 
 rhythm.filter('p',185,.9,-1.7);
 rhythm.level("Guitars",-18.2);
 // Bass has a clear low end with a separate drive stage in the midrange.
 F grit=bass.l;
 Filter('h',240).run(grit);
 for(auto& a:grit)a=tanh(a*5);
 Filter('p',870,.72,4).run(grit);
 Filter('l',2700).run(grit);
 Filter('l',360,.6).run(bass.l);
 for(int i=0;i<N;i++)bass.l[i]=.87*tanh(1.65*bass.l[i])+.40*grit[i];
 bass.r=bass.l;
 bass.filter('h',34,.78);bass.filter('p',115,1,-1.2);
 bass.level("Bass",song==0?-18.5:-19.3);
 kick.filter('h',32);kick.filter('p',94,.9,1);kick.filter('p',330,.8,-4);
 kick.filter('p',3400,1,3);kick.level("Kick",-14.1,.98);
 snare.filter('h',112);snare.filter('p',590,1.08,-4.5);snare.filter('p',5200,.65,3.6);
 snare.level("Snare",-16.55,.975);
 toms.filter('h',53);toms.level("Toms",-16,.997);
 metal.filter('h',906);metal.filter('p',2300,1.1,-3.5);
 metal.filter('l',12500);metal.level("Cymbals",-26.2,.90);
 room.add(rhythm,.14);room.add(snare,.31);room.add(toms,.29);room.add(metal,.22);room.add(kick,.085);
 ambience(room,.66);
 lead.filter('h',230);lead.filter('l',7300);lead.level("Trumpet",-18.8,.93);
 twin.filter('h',120);twin.level("Band",-20.5,.95);lead.add(twin,1);
 echo.add(lead,1);ambience(echo,.84);lead.delay(step*3,.14,true);
 pad.filter('h',185);pad.level("Skank",-21.3,.95);pad.delay(.017,.19,true);
 mix.add(rhythm,.99,.88);
 mix.add(bass,1.);mix.add(lead,1.);mix.add(echo,.34);mix.add(pad,1.);
 mix.add(snare,1.);mix.add(toms,1.);mix.add(room,1.);mix.add(metal,1.);mix.add(kick,1.);
 mix.filter('h',34,.64);
 mix.filter('p',255,.81,-1.65);
 mix.filter('p',1800,.85,-.7);
 mix.filter('p',7900,.85,1.35);
 // Linked bus compression and a soft safety limiter.
 double mem=0;
 for(int j=-R;j<N;j++){
  int i=(j+N)%N;
  double now=.5*(sq(mix.l[i])+sq(mix.r[i]));
  mem+=(now-mem)*(now>mem?.00265:.00022);
  double g=1.25*pow(1+mem*12,-.27);
  if(j>=0){mix.l[i]=tanh(1.22*g*mix.l[i]);mix.r[i]=tanh(1.22*g*mix.r[i]);}
 }
 mix.gain(min(.915/mix.peak(),.175/mix.rms()));
 fprintf(stderr,"%s  %.2fs RMS %.2f dB peak %.2f dB\n",filename.c_str(),double(N)/R,20*log10(mix.rms()),20*log10(mix.peak()));
 writeWave(filename+".wav",mix);
}
int main(int argc,char** argv){
 if(argc!=2)return 1;filename=argv[1];ifstream in(filename+".score");
 double bpm,bars;if(!(in>>song>>bpm>>bars))return 1;
 rng.seed(4895+song);N=round(R*240*bars/bpm);step=N/(R*16*bars);
 for(Stem* st:{&rhythm,&bass,&lead,&twin,&kick,&snare,&toms,&metal,&pad,&echo,&mix,&room})st->init();
 loadkit();
 char type;double t,len,v,mod;int key;
 while(in>>type>>t>>key>>len>>v>>mod){
  if(string("uvxyzw").find(type)!=string::npos)winds(type,t,key,len,v,mod);
  else if(type=='d')drum(t,key,v,len,mod);
  else if(type=='b')stringNote(bass.l,t,.001+.002*noise(),key,len,v,false,true,false,0);
  else if(type=='l'||type=='t')stringNote(type=='l'?lead.l:twin.l,t,.004*noise()+(type=='t'?.007:0.),key,len,v,false,false,true,mod);
  else if(type=='a')synth(t,key,len,v,mod);
  else rhythmNote(t,key,len,v,type);
 }
 mixdown();
}
