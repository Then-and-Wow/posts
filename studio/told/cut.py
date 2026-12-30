# Cuts a told story together. cut.py <story folder> <voice> <look: full|frame> -> <story folder>/out/<look>-<voice>.mp4
# shots.json: line id -> list of [film, start in film, caption it starts on, x position 0-1, extras]
# Every shot is drawn once, with its captions, and the shots are then joined without redrawing.
import json,subprocess,sys,os,hashlib
from concurrent.futures import ThreadPoolExecutor
story,v,look=sys.argv[1:4]; O=story+'/out/'; CRF=str(json.load(open(story+'/story.json')).get('crf',29)); out=f'{O}{look}-{v}.mp4'; S=json.load(open(story+'/shots.json')); C=json.load(open(story+'/films.json'))
T=json.load(open(f'{O}timing-{v}.json')); ov=f'{O}captions-{look}-{v}'; caps=json.load(open(f'{ov}/caps.json')); L=T['lines']; tot=T['total']; FPS=30
d_=f'{O}shots-{look}-{v}'; os.makedirs(d_,exist_ok=True)
def ff(*a): subprocess.run(['ffmpeg','-loglevel','error','-y',*a],check=True)
CY=1150 if look=='full' else 1300
if look=='full': ff('-f','lavfi','-i',"color=c=black:s=1080x1920,format=rgba,geq=r=0:g=0:b=0:a='if(gt(Y,1000),min(105,(Y-1000)*0.42),if(lt(Y,330),(330-Y)*0.24,0))'",'-i',f'{ov}/fixed.png','-filter_complex','[0][1]overlay=format=auto','-frames:v','1',f'{d_}/top.png')
else: ff('-i',f'{ov}/fixed.png','-vf','crop=1080:150:0:180','-frames:v','1',f'{d_}/top.png')
MADE=hashlib.sha256(open(os.path.abspath(__file__),'rb').read()+open(f'{d_}/top.png','rb').read()).hexdigest()
SEEN=[{**q,'c':hashlib.sha256(open(f"{ov}/{q['f']}",'rb').read()).hexdigest()} for q in caps]
segs=[]
first={}   # when each caption of each line starts
q=0
for l in L:
    first[l['id']]=[caps[q+n]['a'] for n in range(len(l['caps']))]; q+=len(l['caps'])
for i,l in enumerate(L):
    a=0 if i==0 else l['start']; b=L[i+1]['start'] if i+1<len(L) else tot; X=S[l['id']]
    cut=[a]+[first[l['id']][x[2]] for x in X[1:]]+[b]      # every later shot starts on a caption, so picture and words change together
    for n,x in enumerate(X): segs.append((round(cut[n]*FPS),round(cut[n+1]*FPS),x))
def still(k,s,n,W,H):
    # A real picture (film/<name>.jpg): the view slides from x to x2 and y to y2 and moves closer,
    # from zoom to zoom2, heading for zx, zy. 'fit' keeps the whole picture in view, over a dark, blurred copy.
    x=s[3]; e=s[4] if len(s)>4 else {}; N=max(1,n-1); z=e.get('zoom',1); z2=e.get('zoom2',z+.12); y=e.get('y',.5)
    if e.get('fit'): c=f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},gblur=40,eq=brightness=-.18[bg];[b]scale={W}:{int(H*.6)}:force_original_aspect_ratio=decrease:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:{int(H*.4)}-h/2,scale={W*2}:{H*2}"
    else: c=f"scale={W*2}:{H*2}:force_original_aspect_ratio=increase:flags=lanczos,loop=loop=-1:size=1,crop={W*2}:{H*2}:(iw-ow)*({x}+({e.get('x2',x)}-{x})*n/{N}):(ih-oh)*({y}+({e.get('y2',y)}-{y})*n/{N})"
    c+=f",zoompan=z='{z}+({z2}-{z})*on/{N}':x='(iw-iw/zoom)*{e.get('zx',.5)}':y='(ih-ih/zoom)*{e.get('zy',.4)}':d={n if e.get('fit') else 1}:s={W}x{H}:fps={FPS}"
    f=f'{d_}/s{k:02d}.mp4'; ff('-i',f'{story}/film/{s[0]}.jpg','-filter_complex',f'[0:v]{c},setsar=1,format=yuv420p[o]','-map','[o]','-frames:v',str(n),'-r',str(FPS),'-c:v','libx264','-preset','veryfast','-crf','14','-threads','1',f)
    return f
def key(k):   # everything a shot is drawn from: if none of it changed, the shot from last time is used again
    fa,fb,s=segs[k]; src=next(f for f in (f'{story}/film/{s[0]}.jpg',f'{story}/film/{s[0]}.mp4') if os.path.exists(f)); st=os.stat(src)
    return hashlib.sha256(json.dumps([MADE,fb-fa,s,C[s[0]]['from'],st.st_size,st.st_mtime,CRF,[[q['c'],round(q['a']*FPS-fa),round(q['b']*FPS-fa)] for q in SEEN if q['b']*FPS>fa and q['a']*FPS<fb]]).encode()).hexdigest()
def one(k):
    h=key(k); kf=f'{d_}/{k:02d}.key'
    if os.path.exists(kf) and os.path.exists(f'{d_}/{k:02d}.mp4') and open(kf).read()==h: return
    draw(k); open(kf,'w').write(h)
def draw(k):
    fa,fb,s=segs[k]; x=s[3]; e=s[4] if len(s)>4 else {}; W,H=(1080,1920) if look=='full' else (1080,960); f=f'{d_}/{k:02d}.mp4'
    c='[0:v]'+(f"setpts=PTS*{(fb-fa)/FPS/(e['to']-s[1]):.4f}," if 'to' in e else '')+f"fps={FPS}"
    pic=os.path.exists(f'{story}/film/{s[0]}.jpg'); src=still(k,s,fb-fa,W,H) if pic else f'{story}/film/{s[0]}.mp4'
    if e.get('still'): c+=f",loop=loop=-1:size=1:start=0,setpts=N/{FPS}/TB,eq=brightness=-0.04"   # the 'photo' before it moves
    if pic: c+=f",scale={W}:{H}"
    if e.get('crop'): c+=f",crop={e['crop']}"
    if not pic and not e.get('crop'): c+=",crop=iw*.965:ih*.965"
    if not pic and e.get('fit'): c+=f",split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},gblur=40,eq=brightness=-.2[bg];[b]scale={W}:-2:flags=lanczos[fg];[bg][fg]overlay=0:{int(H*.36)}-h/2"
    elif not pic: c+=f",scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}:(iw-{W})*({x}+({e.get('x2',x)}-{x})*n/{fb-fa}):(ih-{H})*{e.get('y',.5)}"
    if not pic: c+=",hqdn3d=2:1:4:4"   # a little less grain, for a much smaller file
    c+=f",eq=contrast=1.05:brightness=0.015:gamma={1.06*e.get('lift',1):.2f},colorbalance=rs=.03:bs=-.03:rm=.03:bm=-.03,setsar=1"
    if look=='frame': c+=",pad=1080:1920:0:336:color=0x67BFE9"
    c+=f"[v0];[v0][1:v]overlay=0:{0 if look=='full' else 180}[v1]"; inp=[]; n=2; last='v1'
    for q in caps:
        a,b=q['a']*FPS-fa,q['b']*FPS-fa
        if b<=0 or a>=fb-fa: continue
        inp+=['-i',f"{ov}/{q['f']}"]; c+=f";[{n}:v]crop=1080:260:0:{CY}[c{n}];[{last}][c{n}]overlay=0:{CY}:enable='between(n,{max(0,round(a))},{round(b)-1})'[v{n}]"; last=f'v{n}'; n+=1
    ss=C[s[0]]['from'] if pic else s[1] if 'end' not in e else e['end']-(fb-fa)/FPS   # 'end': the film second this shot must finish on
    ff(*(['-stream_loop','-1'] if e.get('loop') else []),'-ss',f"{ss-C[s[0]]['from']:.3f}",'-i',src,'-i',f'{d_}/top.png',*inp,'-filter_complex',c+f';[{last}]format=yuv420p[o]','-map','[o]','-an','-frames:v',str(fb-fa),'-r',str(FPS),'-c:v','libx264','-preset','veryfast','-crf',CRF,'-threads','1',f)
    g=int(subprocess.run(['ffprobe','-v','error','-count_packets','-show_entries','stream=nb_read_packets','-of','csv=p=0',f],capture_output=True,text=True).stdout or 0)
    if g!=fb-fa: print('SHORT',k,s[0],g,'of',fb-fa)
with ThreadPoolExecutor(max(4,os.cpu_count() or 4)) as ex: list(ex.map(one,range(len(segs))))
open(f'{d_}/list.txt','w').write(''.join(f"file '{k:02d}.mp4'\n" for k in range(len(segs))))
ff('-f','concat','-safe','0','-i',f'{d_}/list.txt','-i',f'{O}sound-{v}.wav','-map','0:v','-map','1:a','-c:v','copy','-af','loudnorm=I=-14:TP=-1.5:LRA=11','-c:a','aac','-b:a','160k','-ar','48000','-t',str(tot),'-movflags','+faststart',out)
print('made',out,tot,'s',os.path.getsize(out)//1000,'KB')
# The cover: the opening shot without its caption (story.json "cover_at" picks another second of the finished story).
at=json.load(open(story+'/story.json')).get('cover_at',0.8); k=next(i for i,g in enumerate(segs) if g[1]/FPS>at); fa,fb,s=segs[k]; e=s[4] if len(s)>4 else {}
src=f'{d_}/s{k:02d}.mp4' if os.path.exists(f'{d_}/s{k:02d}.mp4') else f'{story}/film/{s[0]}.mp4'; t=at-fa/FPS+(0 if src.startswith(d_) else (s[1] if 'end' not in e else e['end']-(fb-fa)/FPS)-C[s[0]]['from'])
ff('-ss',f'{max(0,t):.3f}','-i',src,'-frames:v','1','-vf',f"crop=iw*.965:ih*.965,scale=1080:1300:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1300:(iw-1080)*{s[3]}:(ih-1300)*.4,eq=contrast=1.06:gamma={1.1*e.get('lift',1):.2f}",f'{O}cover-{look}-{v}.png')
