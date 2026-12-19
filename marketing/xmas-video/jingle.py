# Synthesises a gentle "Jingle Bells" (public domain) music-box arrangement + sleigh bells, 25 s.
import numpy as np, wave
SR=44100; DUR=25.0; N=int(SR*DUR); out=np.zeros(N)
bpm=128; beat=60/bpm
def f(n): return 440*2**((n-69)/12)
E,F,G,C,D,A=76,77,79,72,74,81
mel=[(E,1),(E,1),(E,2),(E,1),(E,1),(E,2),(E,1),(G,1),(C,1.5),(D,.5),(E,4),
     (F,1),(F,1),(F,1.5),(F,.5),(F,1),(E,1),(E,1),(E,.5),(E,.5),(E,1),(D,1),(D,1),(E,1),(D,2),(G,2),
     (E,1),(E,1),(E,2),(E,1),(E,1),(E,2),(E,1),(G,1),(C,1.5),(D,.5),(E,4),
     (F,1),(F,1),(F,1.5),(F,.5),(F,1),(E,1),(E,1),(E,.5),(E,.5),(G,1),(G,1),(F,1),(D,1),(C,4)]
def bell(freq,dur,amp):
    n=int(SR*min(dur*3,2.5)); t=np.arange(n)/SR
    env=np.exp(-t*3.2)*(1-np.exp(-t*400))
    s=np.sin(2*np.pi*freq*t)+.45*np.sin(2*np.pi*freq*2.0*t)*np.exp(-t*5)+.22*np.sin(2*np.pi*freq*3.01*t)*np.exp(-t*8)
    return s*env*amp
t0=1.0
for n,d in mel:
    i=int(t0*SR)
    if i>=N: break
    s=bell(f(n),d*beat,.28); e=min(N,i+len(s)); out[i:e]+=s[:e-i]
    # soft bass on downbeats
    t0+=d*beat
# bass pad following chord roots per bar
roots=[48,48,53,48,50,55,48,48,48,53,48,55,48]
for k,r in enumerate(roots):
    i=int((1.0+k*4*beat)*SR); n=int(SR*4*beat); t=np.arange(n)/SR
    if i>=N: break
    s=(np.sin(2*np.pi*f(r)*t)+.3*np.sin(2*np.pi*f(r+7)*t))*np.exp(-t*.9)*.12
    e=min(N,i+n); out[i:e]+=s[:e-i]
# sleigh bells: filtered noise bursts on every beat, accent off-beats
rng=np.random.default_rng(3)
b=0.0
while b<DUR:
    i=int(b*SR); n=int(SR*.18); t=np.arange(n)/SR
    noise=rng.standard_normal(n); hp=np.diff(noise,prepend=0); hp=np.diff(hp,prepend=0)
    s=hp*np.exp(-t*28)*(.035 if int(round(b/beat*2))%2==0 else .02)
    e=min(N,i+n); out[i:e]+=s[:e-i]; b+=beat/2
# fade in/out
fi=int(SR*.6); fo=int(SR*2.0)
out[:fi]*=np.linspace(0,1,fi); out[-fo:]*=np.linspace(1,0,fo)
out/=np.max(np.abs(out))*1.15
pcm=(out*32767).astype(np.int16)
st=np.stack([pcm,pcm],1)
with wave.open('jingle.wav','wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
print('ok')
