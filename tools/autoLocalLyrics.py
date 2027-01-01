"""Prepare LRC + the exact same local audio excerpt for the existing posting flow."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from localLyricsBot import assess
from transcribeLocal import timestamp

ROOT=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]).resolve()
base=Path(sys.argv[2]).resolve()
lrc=Path(str(base)+'.lrc')
audio=Path(str(base)+'.audio')
base.parent.mkdir(parents=True,exist_ok=True)
key=hashlib.sha256(source.read_bytes()).hexdigest()
cache=base.parent/'.asr-cache'/f'{key}.json'
cache.parent.mkdir(parents=True,exist_ok=True)
if lrc.exists():
    print('Yerel söz dosyası hazır.')
    sys.exit(0)
if cache.exists():
    data=json.loads(cache.read_text(encoding='utf-8'))
    if data.get('blocked'):
        print('Önceki ASR sonucu güvenilir değildi; söz eklenmedi.')
        sys.exit(0)

with tempfile.TemporaryDirectory(prefix='local-lyrics-') as td:
    wav=Path(td)/'clip.wav'
    # ASR and rendered audio must use this exact same cut, not an offset in the full track.
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(source),'-t','29.5','-vn','-ar','16000','-ac','1',str(wav)],check=True)
    from faster_whisper import WhisperModel
    model=WhisperModel('large-v3',device='cpu',compute_type='int8',cpu_threads=min(8,os.cpu_count() or 4),download_root=str(ROOT/'preview/asr-models'),local_files_only=True)
    segments,info=model.transcribe(str(wav),language='tr',beam_size=5,word_timestamps=True,vad_filter=False,condition_on_previous_text=False)
    rows=[{'start':s.start,'end':s.end,'text':s.text.strip(),'words':[{'probability':w.probability,'text':w.word} for w in s.words or []]} for s in segments]
    blocked,issues=assess(rows)
    words=[w for r in rows for w in r['words']]
    if words and sum(w['probability']<0.65 for w in words)/len(words)>0.25:
        blocked=True
        issues.append('Düşük güvenli kelime oranı yüksek; söz eklenmedi.')
    cache.write_text(json.dumps({'blocked':blocked,'issues':issues,'segments':rows},ensure_ascii=False,indent=2),encoding='utf-8')
    if blocked:
        print('ASR sonucu güvenilir bulunmadı; bilgi yazıları kullanılacak.')
        sys.exit(0)
    # Save audio before LRC: the caller treats LRC as the completion marker.
    if not audio.exists():audio.write_bytes(wav.read_bytes())
    else:
        # Existing .audio is an input owned by the user; do not overwrite it.
        # source selection must prefer it so no mismatched timing is introduced.
        if source!=audio:
            print('Mevcut ses korunuyor; otomatik eşleştirme yapılmadı.')
            sys.exit(0)
    lines=[]
    for i,r in enumerate(rows):
        lines.append(f"[{timestamp(r['start'])}]{r['text']}")
        next_start=rows[i+1]['start'] if i+1<len(rows) else info.duration
        if r['end']<next_start-0.05:lines.append(f"[{timestamp(r['end'])}]")
    lrc.write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print(f'Yerel sesten otomatik söz hazır: {len(rows)} satır. Kontrol önerilir.')
