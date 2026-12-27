# Cuts a told story together. cut.py <story folder> <voice> <look: full|frame> -> <story folder>/out/<look>-<voice>.mp4
# shots.json: line id -> list of [film, start in film, caption it starts on, x position 0-1, extras]
# Every shot is drawn once, with its captions, and the shots are then joined without redrawing.
import json,subprocess,sys,os
from concurrent.futures import ThreadPoolExecutor
story,v,look=sys.argv[1:4]; O=story+'/out/'; out=f'{O}{look}-{v}.mp4'; S=json.load(open(story+'/shots.json')); C=json.load(open(story+'/films.json'))
T=json.load(open(f'{O}timing-{v}.json')); ov=f'{O}captions-{look}-{v}'; caps=json.load(open(f'{ov}/caps.json')); L=T['lines']; tot=T['total']; FPS=30
d_=f'{O}shots-{look}-{v}'; os.makedirs(d_,exist_ok=True)
def ff(*a): subprocess.run(['ffmpeg','-loglevel','error','-y',*a],check=True)
CY=1150 if look=='full' else 1300
if look=='full': ff('-f','lavfi','-i',"color=c=black:s=1080x1920,format=rgba,geq=r=0:g=0:b=0:a='if(gt(Y,1000),min(105,(Y-1000)*0.42),if(lt(Y,330),(330-Y)*0.24,0))'",'-i',f'{ov}/fixed.png','-filter_complex','[0][1]overlay=format=auto','-frames:v','1',f'{d_}/top.png')
else: ff('-i',f'{ov}/fixed.png','-vf','crop=1080:150:0:180','-frames:v','1',f'{d_}/top.png')
segs=[]
first={}   # when each caption of each line starts
q=0
for l in L:
    first[l['id']]=[caps[q+n]['a'] for n in range(len(l['caps']))]; q+=len(l['caps'])
for i,l in enumerate(L):
    a=0 if i==0 else l['start']; b=L[i+1]['start'] if i+1<len(L) else tot; X=S[l['id']]
    cut=[a]+[first[l['id']][x[2]] for x in X[1:]]+[b]      # every later shot starts on a caption, so picture and words change together
    for n,x in enumerate(X): segs.append((round(cut[n]*FPS),round(cut[n+1]*FPS),x))
def one(k):
    fa,fb,s=segs[k]; x=s[3]; e=s[4] if len(s)>4 else {}; W,H=(1080,1920) if look=='full' else (1080,960); f=f'{d_}/{k:02d}.mp4'
    c='[0:v]'+(f"setpts=PTS*{(fb-fa)/FPS/(e['to']-s[1]):.4f}," if 'to' in e else '')+f"fps={FPS}"
    if e.get('still'): c+=f",loop=loop=-1:size=1:start=0,setpts=N/{FPS}/TB,eq=brightness=-0.04"   # the 'photo' before it moves
    if e.get('crop'): c+=f",crop={e['crop']}"
    if not e.get('crop'): c+=",crop=iw*.965:ih*.965"
    c+=f",scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}:(iw-{W})*({x}+({e.get('x2',x)}-{x})*n/{fb-fa}):(ih-{H})*{e.get('y',.5)}"
    c+=f",eq=contrast=1.05:brightness=0.015:gamma={1.06*e.get('lift',1):.2f},colorbalance=rs=.03:bs=-.03:rm=.03:bm=-.03,setsar=1"
    if look=='frame': c+=",pad=1080:1920:0:336:color=0x67BFE9"
    c+=f"[v0];[v0][1:v]overlay=0:{0 if look=='full' else 180}[v1]"; inp=[]; n=2; last='v1'
    for q in caps:
        a,b=q['a']*FPS-fa,q['b']*FPS-fa
        if b<=0 or a>=fb-fa: continue
        inp+=['-i',f"{ov}/{q['f']}"]; c+=f";[{n}:v]crop=1080:260:0:{CY}[c{n}];[{last}][c{n}]overlay=0:{CY}:enable='between(n,{max(0,round(a))},{round(b)-1})'[v{n}]"; last=f'v{n}'; n+=1
    ss=s[1] if 'end' not in e else e['end']-(fb-fa)/FPS   # 'end': the film second this shot must finish on
    ff('-ss',f"{ss-C[s[0]]['from']:.3f}",'-i',f'{story}/film/{s[0]}.mp4','-i',f'{d_}/top.png',*inp,'-filter_complex',c+f';[{last}]format=yuv420p[o]','-map','[o]','-an','-frames:v',str(fb-fa),'-r',str(FPS),'-c:v','libx264','-preset','veryfast','-crf','24','-threads','1',f)
    g=int(subprocess.run(['ffprobe','-v','error','-count_packets','-show_entries','stream=nb_read_packets','-of','csv=p=0',f],capture_output=True,text=True).stdout or 0)
    if g!=fb-fa: print('SHORT',k,s[0],g,'of',fb-fa)
with ThreadPoolExecutor(4) as ex: list(ex.map(one,range(len(segs))))
open(f'{d_}/list.txt','w').write(''.join(f"file '{k:02d}.mp4'\n" for k in range(len(segs))))
ff('-f','concat','-safe','0','-i',f'{d_}/list.txt','-i',f'{O}sound-{v}.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-ar','48000','-t',str(tot),'-movflags','+faststart',out)
print('made',out,tot,'s',os.path.getsize(out)//1000,'KB')
