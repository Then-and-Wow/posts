# Records the told story line by line, so each line can be timed to the film.
import sys, json, os, soundfile as sf
story=sys.argv[1]; H=os.path.dirname(os.path.abspath(__file__))
from kokoro_onnx import Kokoro
v=sys.argv[2]; J=json.load(open(f'{story}/story.json')); L=J['lines']; k=Kokoro(f'{H}/voices/kokoro.onnx',f'{H}/voices/voices.bin'); os.makedirs(f'{story}/out',exist_ok=True)
SPEED={'bm_george':1.12,'bf_emma':1.0}   # chosen so both sound natural
# names the voice gets wrong (sounds it makes -> sounds it should make) are in story.json under "fix"
FIX=J.get('fix',[])
out=[]
for i,l in enumerate(L):
    p=k.tokenizer.phonemize(l['say'],'en-gb')
    for x,y in FIX: p=p.replace(x,y)
    a,r=k.create(p,voice=v,speed=SPEED.get(v,1.05)*l.get('pace',1),is_phonemes=True); sf.write(f'{story}/out/{v}-{i:02d}.wav',a,r); out.append(round(len(a)/r,2))
print(v,out,round(sum(out),1))
