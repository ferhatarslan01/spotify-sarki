"""ASR for an existing local render audio asset; output is never posted here."""
import json
import os
import sys
from pathlib import Path
from faster_whisper import WhisperModel
from localLyricsBot import assess

root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1])
output=Path(sys.argv[2])
model=WhisperModel('large-v3',device='cpu',compute_type='int8',cpu_threads=min(8,os.cpu_count() or 4),download_root=str(root/'preview/asr-models'),local_files_only=True)
segments,info=model.transcribe(str(source),language='tr',beam_size=5,word_timestamps=True,vad_filter=False,condition_on_previous_text=False)
rows=[{'start':s.start,'end':s.end,'text':s.text.strip(),'words':[{'text':w.word,'probability':w.probability} for w in s.words or []]} for s in segments]
blocked,issues=assess(rows)
words=[w for r in rows for w in r['words']]
if words and sum(w['probability']<0.65 for w in words)/len(words)>0.25:
    blocked=True
    issues.append('Düşük güvenli kelime oranı yüksek.')
output.parent.mkdir(parents=True,exist_ok=True)
output.write_text(json.dumps({'blocked':blocked,'issues':issues,'duration':info.duration,'lines':[] if blocked else [{'t':r['start'],'end':r['end'],'text':r['text']} for r in rows]},ensure_ascii=False,indent=2),encoding='utf-8')
print('ASR skipped' if blocked else f'ASR ready: {len(rows)} lines')
