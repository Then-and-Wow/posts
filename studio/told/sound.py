# Soundtrack for a told story: voice in front, our own music underneath.
# sound.py <story folder> <voice> -> out/timing-<voice>.json, out/sound-<voice>.wav
# story.json's "beats" name the lines where the music stops ("stop") and where it all comes back ("big").
# The longer shape adds "back" and "no" (see first-cinema). "seed" picks the key, the speed and the chords.
import sys, os, json, numpy as np, soundfile as sf
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import music as M
SR=M.SR; story,v=sys.argv[1:3]; O=story+'/out/'
J=json.load(open(story+'/story.json')); L=J['lines']; Q=J['beats']
GAP=0.16
def load(p):
    a,r=sf.read(p); a=a if a.ndim==1 else a.mean(1)
    n=int(len(a)*SR/r); a=np.interp(np.arange(n)*r/SR,np.arange(len(a)),a)
    lv=np.abs(a)>0.012; i=np.argmax(lv); j=len(a)-np.argmax(lv[::-1])
    return a[max(0,i-int(.02*SR)):j+int(.06*SR)]
t=0.12; T=[]; parts=[]
for i,l in enumerate(L):
    a=load(f'{O}{v}-{i:02d}.wav'); d=len(a)/SR
    T.append(dict(id=l['id'],start=round(t,3),end=round(t+d,3),caps=l['cap'].split('|'))); parts.append((t,a)); t+=d+GAP+l.get('after',0.12)
total=round(t+0.3,2)
at={x['id']:x for x in T}
json.dump(dict(total=total,lines=T),open(f'{O}timing-{v}.json','w'),indent=1)
voice=np.zeros(int(total*SR)+SR)
for s,a in parts:
    i=int(s*SR); voice[i:i+len(a)]+=a
voice=voice[:int(total*SR)]
voice=M.ffilt(voice,lo=75); voice/=np.abs(voice).max(); voice=np.tanh(voice*1.5)/np.tanh(1.5)
# music
seed=J.get('seed',1895); rng=np.random.default_rng(seed); mx=M.Mix(total,rng)
tonic=J.get('tonic',[60,58,62,57][seed%4]); prog=M.PROGS[J.get('prog',seed%len(M.PROGS))]; bpm=J.get('bpm',[86,80,92,84][seed%4])
if 'no' in Q:   # stops, comes back, gets a no, then its biggest moment
    A=at[Q['stop']]['start']; B=at[Q['back']]['end']-0.75; B0=at[Q['back']]['start']; OFF=at[Q['no']]['end']-0.55; MOON=at[Q['big']]['start']-0.35
    M.groove(mx,0,A+1.2,bpm,tonic,prog,rng,kick_on=False,density=.6)
    x=mx.bus['music']+mx.bus['drums']; M.tape_stop(x,A+0.8,A+1.4); mx.bus['music'][:]=x; mx.bus['drums'][:]=0
    mx.bus['verb'][:,int((A+1.4)*SR):]=0
    k=0
    while A+1.6+k*.5<B0-.1: mx.add(M.tick(1900 if k%2==0 else 1500,.3),A+1.6+k*.5,'fx',.5,pan=.3 if k%2 else -.3); k+=1
    mx.add(M.pad(M.voicing(tonic-3,'m9'),B-A-1.4,.4,rng),A+1.4,'music',.6,send=.3)
    mx.add(M.riser(B-B0+.5,rng),B0-.5,'fx',.25)
    mx.add(M.boom(.9),B,'fx',.8); M.sting(mx,B,tonic,rng)
    kicks=M.groove(mx,B,OFF,bpm,tonic,prog,rng)
    mx.add(M.stamp(.9,rng),OFF,'fx',.7,send=.15)
    mx.add(M.pad(M.voicing(tonic-3,'m9'),MOON-OFF,.45,rng),OFF+.1,'music',.7,send=.3)
    mx.add(M.riser(1.6,rng),MOON-1.6,'fx',.25); mx.add(M.boom(1),MOON,'fx',.9); M.sting(mx,MOON,tonic,rng)
    kicks+=M.groove(mx,MOON,total,bpm,tonic,prog,rng)
else:           # the usual shape: music, everything stops dead at "stop", and it all comes back at "big"
    A=at[Q['stop']]['start']; B=at[Q['big']]['start']-.1; B=max(B,A+2.6); IN=at[L[1]['id']]['start']
    mx.add(M.boom(.8),0,'fx',.7)
    mx.add(M.pad(M.voicing(tonic-3,'m9'),IN+.4,.4,rng),0,'music',.6,send=.3)
    kicks=[t_ for t_ in M.groove(mx,IN,A+.6,bpm,tonic,prog,rng,density=.8) if t_<A]
    x=mx.bus['music']+mx.bus['drums']; M.tape_stop(x,A-.1,A+.5); mx.bus['music'][:]=x; mx.bus['drums'][:]=0
    mx.bus['verb'][:,int((A+.5)*SR):]=0
    mx.add(M.pad(M.voicing(tonic-3,'m9'),B-A-.5,.4,rng),A+.5,'music',.6,send=.3)
    k=0
    while A+.9+k*.5<B-.3: mx.add(M.tick(1900 if k%2==0 else 1500,.25),A+.9+k*.5,'fx',.4,pan=.3 if k%2 else -.3); k+=1
    mx.add(M.riser(1.5,rng),B-1.5,'fx',.25); mx.add(M.boom(1),B,'fx',.9); M.sting(mx,B,tonic,rng)
    kicks+=M.groove(mx,B,total,bpm,tonic,prog,rng)
M.sting(mx,T[-1]['end']+.05,tonic,rng,gain=.35)
M.duck(mx,kicks)
# the projector: a soft clatter, 16 pictures a second, once the film is running
n=int(.022*SR); clk=rng.standard_normal(n)*np.exp(-np.arange(n)/SR/.004); clk=M.ffilt(clk,lo=900,hi=5200)
def proj(a,b,g):
    s=a
    while s<b: mx.add(clk*rng.uniform(.6,1),s,'fx',g*min(1,(s-a)/.4+.15),pan=rng.uniform(-.2,.2)); s+=1/16+rng.normal(0,.0012)
for a,b in J.get('projector',[]): proj(max(at[a]['start'],B) if a==Q.get('back') else at[a]['start'],at[b]['end'],.09)
m=M.master(mx,total)[:, :len(voice)]
# the music steps back whenever the voice speaks
w=int(.05*SR); e=np.sqrt(np.convolve(voice**2,np.ones(w)/w,'same')); act=np.clip(e/.06,0,1)
c=np.zeros_like(act); up=np.exp(-1/(.03*SR)); dn=np.exp(-1/(.35*SR)); s=0.
from numpy import nditer
step=48; a2=act[::step]; o=[]
upk=np.exp(-step/(.03*SR)); dnk=np.exp(-step/(.35*SR))
for q in a2: k_=upk if q>s else dnk; s=q+(s-q)*k_; o.append(s)
g=1-0.68*np.interp(np.arange(len(voice)),np.arange(len(o))*step,o)
out=m*g*.62+voice*.80
on=act>.5; lead=20*np.log10(np.sqrt(np.mean((voice[on]*.8)**2))/np.sqrt(np.mean((m*g*.62)[:,on]**2)))
if lead<11: out-=m*g*.62*(1-10**((lead-11)/20))   # the voice stays at least 11 dB clear of the music
print(f'voice ahead of the music by {max(lead,11):.1f} dB (was {lead:.1f})')
out/=max(1,np.abs(out).max()/.95)
sf.write(f'{O}sound-{v}.wav',out.T,SR); print(v,total,{k:round(x['start'],1) for k,x in at.items()})
