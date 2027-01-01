"""Local-file lyrics preview bot. Never downloads songs or publishes posts."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import time
import unicodedata
from pathlib import Path

from transcribeLocal import timestamp

ROOT = Path(__file__).resolve().parents[1]
EXTENSIONS = {'.mp4', '.mov', '.mkv', '.webm'}
VERSION = 2

def fold(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.lower().replace('ı','i')) if not unicodedata.combining(c))

def assess(segments):
    issues=[]
    if not segments:
        issues.append('Söz algılanamadı.')
    junk=('altyazi', 'abone ol', 'izlediginiz icin', 'subtitle', 'thanks for watching')
    if any(any(j in fold(s['text']) for j in junk) for s in segments):
        issues.append('Alakasız altyazı/abonelik metni algılandı; ASR sonucu kullanılmadı.')
    words=[w for s in segments for w in s.get('words',[])]
    uncertain=[w for w in words if w.get('probability',1)<0.65]
    if uncertain:
        issues.append(f'{len(uncertain)} kelimede model güveni düşük; dinleyerek kontrol edin.')
    blocked=not segments or any(any(j in fold(s['text']) for j in junk) for s in segments)
    return blocked,issues

def read_lrc(path,duration):
    rows=[]
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        m=re.match(r'^\s*\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)',line)
        if m: rows.append({'start':int(m[1])*60+float(m[2]),'text':m[3].strip(),'words':[]})
    rows.sort(key=lambda r:r['start'])
    for i,r in enumerate(rows):r['end']=min(duration,rows[i+1]['start'] if i+1<len(rows) else r['start']+5)
    return [r for r in rows if r['text'] and 0<=r['start']<r['end']]

def fingerprint(path,lrc):
    h=hashlib.sha256(path.read_bytes())
    if lrc.exists():h.update(lrc.read_bytes())
    h.update(str(VERSION).encode())
    return h.hexdigest()

def run(model,args):
    args.output.mkdir(parents=True,exist_ok=True)
    source=args.input
    paths=[source] if source.is_file() else sorted(p for p in source.iterdir() if p.suffix.lower() in EXTENSIONS)
    for path in paths:
        # Wait until a watched file has finished copying.
        if args.watch and time.time()-path.stat().st_mtime<5:continue
        label=path.stem.removeprefix('sarki-')
        lrc=ROOT/'sozler'/f'{label}.lrc'
        key=fingerprint(path,lrc)
        dest=args.output/(re.sub(r'[^a-zA-Z0-9_-]+','-',fold(label))[:65]+'-'+key[:8])
        report=dest/'rapor.json'
        if report.exists() and not args.force:
            continue
        dest.mkdir(parents=True,exist_ok=True)
        started=time.perf_counter()
        print(f'İşleniyor: {path.name}',flush=True)
        result={'input':str(path.resolve()),'fingerprint':key,'auto_publish':False}
        try:
            probe=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(path)],capture_output=True,text=True,check=True)
            duration=float(probe.stdout.strip())
            if lrc.exists():
                rows=read_lrc(lrc,duration)
                blocked=not rows
                issues=['Yerel LRC kullanıldı. Zamanlar bu video kesitinin başlangıcına göre olmalı.']
                origin='local-lrc'
            else:
                if model is None:
                    from faster_whisper import WhisperModel
                    print('large-v3 yükleniyor...',flush=True)
                    model=WhisperModel('large-v3',device='cpu',compute_type='int8',cpu_threads=min(8,os.cpu_count() or 4),download_root=str(ROOT/'preview/asr-models'),local_files_only=True)
                segments,info=model.transcribe(str(path),language='tr',beam_size=5,word_timestamps=True,vad_filter=False,condition_on_previous_text=False)
                rows=[{'start':s.start,'end':s.end,'text':s.text.strip(),'words':[{'start':w.start,'end':w.end,'text':w.word,'probability':w.probability} for w in s.words or []]} for s in segments]
                blocked,issues=assess(rows)
                origin='asr-large-v3'
            (dest/'ham-sonuc.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
            result.update(source=origin,issues=issues,segments=len(rows),status='needs_lyrics' if blocked else 'preview_needs_review')
            if not blocked:
                (dest/'sozler.txt').write_text('\n'.join(r['text'] for r in rows),encoding='utf-8')
                (dest/'sozler.lrc').write_text('\n'.join(f"[{timestamp(r['start'])}]{r['text']}" for r in rows),encoding='utf-8')
                (dest/'sozler.srt').write_text('\n\n'.join(f"{i}\n{timestamp(r['start'],True)} --> {timestamp(r['end'],True)}\n{r['text']}" for i,r in enumerate(rows,1))+'\n',encoding='utf-8')
                # Run from the output folder, avoiding ffmpeg subtitle-path escaping issues.
                vf="subtitles=sozler.srt:force_style='FontName=Georgia,FontSize=22,Italic=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H60000000,BorderStyle=1,Outline=2,Shadow=1,Alignment=5,MarginL=24,MarginR=24'"
                subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path.resolve()),'-vf',vf,'-c:v','libx264','-preset','fast','-crf','20','-c:a','copy','-movflags','+faststart','onizleme.mp4'],cwd=dest,check=True,capture_output=True)
                result['preview']=str((dest/'onizleme.mp4').resolve())
        except Exception as exc:
            result.update(status='error',error=str(exc))
        result['elapsed_seconds']=round(time.perf_counter()-started,2)
        report.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
        (dest/'OKU.txt').write_text('Durum: '+result['status']+'\n'+'\n'.join(result.get('issues',[]))+'\nOtomatik yayın yapılmadı.\n',encoding='utf-8')
        print(f"{path.name}: {result['status']} ({result['elapsed_seconds']} sn)",flush=True)
    return model

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--input',type=Path,default=ROOT/'videolar')
    p.add_argument('--output',type=Path,default=ROOT/'preview/soz-botu')
    p.add_argument('--watch',action='store_true')
    p.add_argument('--force',action='store_true')
    args=p.parse_args()
    args.input=args.input.resolve()
    args.output=args.output.resolve()
    if not args.input.exists():args.input.mkdir(parents=True)
    if args.watch and args.force:p.error('--watch ve --force birlikte kullanılamaz.')
    model=None
    while True:
        model=run(model,args)
        if not args.watch:break
        time.sleep(5)

if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:pass
