# Puts a soundtrack on a Reel at a steady loudness (-14 LUFS, Instagram's level).
import json, subprocess, sys
video, music, out = sys.argv[1:4]
r = subprocess.run(['ffmpeg', '-hide_banner', '-i', music, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True)
m = json.loads(r.stderr[r.stderr.rindex('{'):])
af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
      f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000")
dur = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], capture_output=True, text=True).stdout.strip()
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', video, '-i', music, '-map', '0:v', '-map', '1:a',
                '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-t', dur, '-movflags', '+faststart', out], check=True)
print('made', out, dur + 's')
