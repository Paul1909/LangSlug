// Kreis 4. Offline stereo synthesizer and 32-bar score. No sample files.
// c++ -std=c++17 -O3 kreis4.cpp -o render && ./render
#include <cmath>
#include <vector>
#include <random>
#include <algorithm>
#include <iostream>
#include <fstream>
#include <cstdint>
using namespace std;
constexpr int fs=32000, step=3750, len=512*step;
constexpr double pi=3.141592653589793, w=2*pi;
double sec(int n){return n/double(fs);}
double hz(double key){return 440*exp2((key-69)/12.);}
double clip(double a){return a/(1+abs(a));}
double cap(double a){return min(1.,max(0.,a));}
mt19937 randgen(3104);
double noise(){return (double(randgen())/2147483648.)-1;}
double square(double x){return x*x;}
int at(double tick){return (int(round(tick*step))+len)%len;}
double env(double t,double d,double a,double r){return cap(t/a)*cap((d-t)/r);}
struct Bus{
 vector<double> l=vector<double>(len),r=vector<double>(len);
 void add(int p,double x,double pan=0){
   p%=len;l[p]+=x*sqrt(1.-pan);r[p]+=x*sqrt(1.+pan);
 }
 void delay(int taps,double feedback,int delaySamples=0){
   int n=taps*step+delaySamples;
   auto left=l,right=r;
   for(int i=0;i<len;i++){int j=(i+n)%len;l[j]+=right[i]*feedback;r[j]+=left[i]*feedback;}
 }
 void filter(double f,bool hp=false){
   double s=1.-exp(-w*f/fs);
   for(auto ptr:{&l,&r}){
     double lp=0;
     for(int i=-8192;i<len;i++){
       double& x=ptr->at((i+len)%len);
       lp+=s*(x-lp);
       if(i>=0) x=hp?x-lp:lp;
     }
   }
 }
 void level(double db){
   vector<double> win;
   for(int i=0;i<len;i+=step){
     double q=0;for(int j=0;j<step;j++)q+=square(l[i+j])+square(r[i+j]);
     win.push_back(sqrt(q/(2*step)));
   }
   sort(win.begin(),win.end());
   double mult=pow(10.,db/20)/win[470];
   for(int i=0;i<len;i++){l[i]*=mult;r[i]*=mult;}
 }
}kick,snare,metal,low,pad,echo,lead,arp,fx,out;
void boom(double p,double v){
 int pos=at(p);
 for(int i=0;i<15000;i++){
   double t=sec(i);
   double cycle=46.25*t+1.33*(1-exp(-54*t))+.22*(1-exp(-265*t));
   double y=sin(w*cycle)*exp(-7*t)+.14*sin(w*(cycle*2+.08))*exp(-11*t);
   y+=.33*noise()*exp(-420*t)+.32*sin(w*cycle*5.33)*exp(-145*t);
   kick.add(pos+i,v*tanh(2.3*y)*env(t,.455,.00014,.16));
 }
}
void clap(double p,double v){
 int pos=at(p);double a=0,b=0,c=0;
 for(int i=0;i<13760;i++){
   double t=sec(i),x=noise();a+=.22*(x-a);b+=.74*(x-b);c+=.088*(x-c);
   double hand=0;
   for(double s:{.0,.011,.019,.030})if(t>=s)hand+=exp(-(t-s)*(s==.030?23:270));
   double snap=(b-a)*hand+(b-c)*.25*exp(-11*t);
   double shell=sin(w*(184*t+.3*(1-exp(-110*t))))*exp(-22*t);
   snare.add(pos+i,v*env(t,.43,.0004,.12)*tanh(1.9*(snap+.57*shell)),.15*sin(210*t));
 }
}
void hat(double p,double v,double d,double pan,bool open=false){
 double a=0,b=0;
 int pos=at(p+.008*noise());
 for(int i=0;i<int(d*fs);i++){
   double t=sec(i), x=noise();
   x+=.18*(sin(w*7561*t)+sin(w*9680*t)+sin(w*5219*t));
   a+=.72*(x-a);b+=.54*(a-b);
   metal.add(pos+i,v*(x-b)*env(t,d,.0006,.009)*exp(-(open?3.25:4.2)*t/d),pan);
 }
}
void sweep(int p,double duration,bool up,double gain){
 int pos=at(p);double a=0,b=0,r=0;
 for(int i=0;i<step*duration;i++){
   double x=i/(duration*step),y=up?x:1.-x,t=sec(i);
   double f=300+8000*y*y*y;
   double c=1-exp(-w*f/fs),z=noise();
   a+=c*(z-a);b+=.23*c*(a-b);
   r+=hz(49+y*12.)/fs;
   fx.add(pos+i,gain*(a-b+.11*sin(w*r)+.062*sin(w*r*2.003))*square(y)*env(t,sec(step*duration),.022,.042),.52*sin(t*6));
 }
}
// PolyBLEP correction for saw oscillators.
double saw(double ph,double inc){
 ph-=floor(ph);double x=ph*2-1;
 if(ph<inc){double z=ph/inc-1;x+=z*z;}
 else if(ph>1-inc){double z=(ph-1)/inc+1;x-=z*z;}
 return x;
}
void bass(double p,int key,double ticks,double v,double drive){
 int pos=at(p);double dur=sec(ticks*step),f=hz(key),last=0,q=0,ph=0,edge=0;
 for(int i=0;i<dur*fs;i++){
   double t=sec(i), inc=f/fs*(1.+.072*exp(-95*t));ph+=inc;
   double bite=exp(-t*13), z=saw(ph*2,inc*2)+.66*saw(ph*.996+.28,inc)+.19*saw(ph*4,inc*4);
   double lp=1.-exp(-w*(230+drive*1950*bite+155*sin(t*15))/fs);
   last+=lp*(z-last);q+=lp*(last-q);edge+=.018*(q-edge);
   double sub=sin(w*ph)+.21*sin(w*ph*2)+.18*sin(w*ph*3);
   double y=.86*sub+.75*tanh(2.8*(q-edge))+.3*q;
   low.add(pos+i,v*env(t,dur,.002,min(.038,.32*dur))*tanh(1.47*y));
 }
}
// Twin synth voices: a sweeping polyphonic pad and a sync-style lead.
void note(Bus& bus,double p,int key,double ticks,double v,int kind,double slide=0){
 int pos=at(p);double dur=sec(step*ticks),f=hz(key);
 for(int voice=-1;voice<=1;voice++){
   double ph=voice==0?0:.3+noise()*.28;
   double a=0,b=0,c=0;
   for(int i=0;i<dur*fs;i++){
     double t=sec(i),vib=sin(w*(5.8+.13*voice)*t)*min(.003,.008*t);
     double inc=f/fs*exp2((slide*exp(-34*t)+voice*.078)/12.)*(1+vib);
     ph+=inc;
     double decay=exp(-t*(kind==0?2:kind==1?6:17));
     double tone=saw(ph,inc);
     if(kind==1) tone=.57*tone-.44*saw(ph+.355+.08*sin(t*11),inc)+.33*sin(w*ph)+.13*sin(w*ph*2);
     if(kind==2) tone=.64*sin(w*ph+decay*1.85*sin(w*ph*2))+.21*tone;
     double cutoff=kind==0?610+decay*1160:kind==1?1380+2800*decay:1200+5000*decay;
     double g=1.-exp(-w*cutoff/fs);
     a+=g*(tone-a);b+=g*(a-b);c+=.03*(b-c);
     double vol=kind==2?.19+.81*decay:kind==1?.71+.29*decay:.61+.39*decay;
     double y=tanh(1.63*(1.22*b-.22*c))*vol*env(t,dur,kind==0?.042:.004,min(dur*.33,kind==0?.19:.061));
     bus.add(pos+i,v*y,voice*(kind==0?.83:.55));
   }
 }
}
struct Tone{int root,a,b,c,d;};
Tone harmony[]={{30,54,57,61,68},{26,54,57,61,64},{33,52,57,61,68},{28,52,56,59,66},
                {30,54,57,61,68},{26,54,57,61,64},{35,54,59,62,69},{25,53,56,61,68}};
// The offbeat motif and its descending answer are traded between octaves.
int motif[8][8]={
 {73,69,68,66,73,76,78,76},{73,69,68,66,64,66,69,68},
 {73,69,68,64,73,76,81,80},{76,71,68,66,68,71,73,71},
 {73,69,68,66,73,76,78,80},{81,78,76,73,69,73,76,73},
 {74,73,71,66,74,78,81,78},{77,73,68,65,68,71,73,77}
};
void score(){
 for(int bar=0;bar<32;bar++){
   int t=bar*16,h=bar%8;
   bool last=h==7,down=bar>=16&&bar<20,building=bar>=20&&bar<24,drop=bar>=24;
   Tone k=harmony[h];
   if(!down){
     for(int j=0;j<16;j+=4){
       if((last&&j>=12)||(building&&j==4))continue;
       boom(t+j,j?.92:1.05);
     }
     if(h==3||h==6)boom(t+14,.86);
     if(!building||bar>=22){
       clap(t+4.01,1);
       if(!last)clap(t+12.02,1.1);
     }else clap(t+8,.91);
     if(h==3||h==5)clap(t+11.08,.22);
     for(int j=0;j<(last?12:16);j+=4){
       hat(t+j,.39,.07,-.3);hat(t+j+2,.77,.185,.26,true);
       if(!building&&(j%8==4||drop)){
         hat(t+j+1.09,.34,.05,-.45);hat(t+j+3.08,.46,.07,-.14);
       }
     }
     if(last){
       clap(t+12,1.1);clap(t+13,.49);clap(t+14,.75);
       if(bar==23)for(int j=0;j<4;j++)clap(t+14.5+j*.25,.45+j*.13);
       else if(bar!=31)hat(t+14.5,.65,.10,.2);
       sweep(t+8,7.95,true,.59);
     }
   }else{
     if(h==0)boom(t,1);
     clap(t+8,.59);
     for(int j=0;j<4;j++) hat(t+2+4*j,.4,.13,-.28);
   }
   if(h==0||h==4)sweep(t,6.1,false,h==0?.58:.27);
   if(h==3)sweep(t+10,5.86,true,.31);
   if(bar==19||bar==22)sweep(t,15.83,true,.53);
   const int root=k.root;
   if(down)bass(t,root,13.8,.69,.19);
   else{
     double g=building?.58:drop?1.34:1;
     bass(t,root,1.7,1,g);
     bass(t+2,root,1.78,.92,g);
     bass(t+4.08,root+12,.77,.78,g);
     bass(t+5.1,root,1.78,.92,g);
     bass(t+7,root+(h%2==1?7:12),.87,.84,g);
     bass(t+8,root,1.76,.97,g);
     bass(t+10,root,1.58,1.03,g);
     if(!last){
       bass(t+12.12,root+12,1.25,.87,g);
       bass(t+14,root+7,.83,.86,g);
       bass(t+15,root+(h%2?-1:3),.89,.73,g);
     }else bass(t+12,root,1.5,.85,g);
   }
   int notes[]={k.a,k.b,k.c,k.d};
   for(int key:notes){
     if(h>=4||bar>=8){
       if(down||building)note(pad,t,key,last?12:16.7,.51,0);
       else{
         note(pad,t+2,key,3.55,.79,0);
         note(pad,t+7,key,2.82,.68,0);
         note(pad,t+10,key,last?2:4.31,.8,0);
       }
     }
   }
   for(int j=0;j<8;j++){
     int arps[]={0,2,1,3,2,1,2,3};
     int key=notes[arps[j]]+12;
     if(last&&j>5)break;
     if(bar>=8||h>=4)note(arp,t+j*2+(j%2?.10:0.),key,1.46,(j%2?.76:.56)*(down?1.32:1.),2);
   }
   int* m=motif[h];
   auto play=[&](double start,int i,double time,double volume=1,double bend=0){
     note(lead,t+start,m[i],time,volume,1,bend);
   };
   if(bar<8||drop){
     play(0,0,2.68,.95,-1.84);play(3,1,1.73,.91);play(5,2,.82,.77);play(6,3,3.03,1.04);
     play(10,4,1.64,.88,-.38);
     if(!last){
       play(12,5,.87,.74);play(13,6,1.73,.96,-.88);play(15,7,.92,.78);
     }
     if(drop&&!last)note(lead,t+6,m[3]+12,2.82,.36,1);
   }else if(bar<16){
     if(h%2==0){
       play(2,4,2.74,.96,-2.8);play(5,5,.95,.78);play(6,6,5.64,.92);play(12,7,2.25,.82);
     }else{
       play(0,0,2.86,.85);play(3,1,2,.9);play(6,3,3.96,.97,-.7);
       if(h==3){play(11,4,1.7);play(13,5,1.8);play(15,6,.85);}
     }
   }else if(building){
     play(0,0,2.69,.8,-1.9);play(3,1,1.79,.78);play(5,2,.89,.73);play(6,3,3.13,.91);
     if(h==6||h==7)play(10,4,1.49,.84);
   }
 }
}
void finish(){
 kick.level(-14.4);snare.level(-17.6);metal.level(-26.3);low.level(-15.35);fx.level(-30.7);
 low.filter(29,true);
 pad.delay(3,.23);pad.filter(250,true);pad.level(-24.5);
 arp.delay(3,.38);arp.delay(5,.22);arp.filter(520,true);arp.level(-26.);
 lead.delay(3,.251);lead.delay(6,.122);lead.filter(235,true);lead.level(-19.5);
 echo=lead;
 echo.delay(0,.82,1313);echo.delay(0,.72,2459);echo.delay(0,.69,3401);echo.delay(0,.59,2851);
 echo.filter(950,true);echo.filter(3300);echo.level(-35);
 double comp=0;
 for(int i=-fs;i<len;i++){
   int j=i<0?len+i:i;
   double t=sec(j%(step*4));
   double punch=(j>=16*16*step&&j<20*16*step)?1:1-.83*exp(-16*t);
   double cut=.49+.51*punch;
   auto channel=[&](bool right){
     auto s=[&](Bus& b){return right?b.r[j]:b.l[j];};
     return s(kick)+s(snare)+s(metal)+s(fx)+punch*(s(low)+s(pad))+cut*(s(lead)+s(arp)+s(echo));
   };
   double x=channel(false),y=channel(true);
   double powr=.5*(x*x+y*y);comp+=(powr-comp)*(powr>comp?.00245:.000185);
   double gain=1.18*pow(1.+comp*13,-.316);
   if(i>=0){out.l[i]=tanh(x*gain*1.46);out.r[i]=tanh(y*gain*1.46);}
 }
 // Blend the last millisecond into the downbeat at the buffer boundary.
 for(auto channel:{&out.l,&out.r}){
   auto &v=*channel;
   const double delta=v.front()-v.back();
   for(int i=0;i<32;i++)v[len-1-i]+=delta*(.5+.5*cos(pi*i/32));
 }
 double a=0,pk=0;
 for(auto v:{&out.l,&out.r})for(double x:*v){a+=x*x;pk=max(pk,abs(x));}
 double gain=min(.915/pk,.176/sqrt(a/(2*len)));
 ofstream o("kreis4.wav",ios::binary);
 auto put=[&](unsigned x,int n){for(int j=0;j<n;j++) o.put(char(x>>(8*j)));};
 o<<"RIFF";put(36+4*len,4);o<<"WAVEfmt ";put(16,4);put(1,2);put(2,2);put(fs,4);put(fs*4,4);put(4,2);put(16,2);o<<"data";put(4*len,4);
 for(int i=0;i<len;i++){put(int(round(out.l[i]*gain*32767)),2);put(int(round(out.r[i]*gain*32767)),2);}
}
int main(){score();finish();}
