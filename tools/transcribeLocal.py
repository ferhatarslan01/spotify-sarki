"""Transcribe a local audio/video file; no music is fetched from the internet."""
import argparse
import json
import os
from pathlib import Path
from time import perf_counter

def timestamp(seconds, srt=False):
    ms = round(seconds * 1000)
    hours, ms = divmod(ms, 3600000)
    minutes, ms = divmod(ms, 60000)
    secs, ms = divmod(ms, 1000)
    if srt:
        return f'{hours:02}:{minutes:02}:{secs:02},{ms:03}'
    return f'{hours * 60 + minutes:02}:{secs:02}.{ms // 10:02}'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input', type=Path)
    parser.add_argument('--output', type=Path, default=Path('preview/asr-deneme'))
    parser.add_argument('--language', default='tr')
    parser.add_argument('--device', choices=['cpu','cuda'], default='cpu')
    args = parser.parse_args()
    if not args.input.is_file():
        parser.error('Local input file does not exist')
    from faster_whisper import WhisperModel
    args.output.mkdir(parents=True, exist_ok=True)
    started = perf_counter()
    print('Loading large-v3 (first run downloads model weights only)...', flush=True)
    model = WhisperModel('large-v3', device=args.device,
                         compute_type='int8' if args.device=='cpu' else 'float16',
                         cpu_threads=min(8, os.cpu_count() or 4),
                         download_root=str(Path(__file__).resolve().parents[1]/'preview/asr-models'))
    print('Model ready. Transcribing local file...', flush=True)
    segments, info = model.transcribe(str(args.input), language=args.language,
        beam_size=5, word_timestamps=True, vad_filter=False,
        condition_on_previous_text=False)
    rows=[]
    for segment in segments:
        rows.append({'start':segment.start,'end':segment.end,'text':segment.text.strip(),
                     'avg_logprob':segment.avg_logprob,
                     'words':[{'start':w.start,'end':w.end,'text':w.word,'probability':w.probability} for w in segment.words or []]})
        print(f'Segment {len(rows)}: {segment.start:.2f}-{segment.end:.2f}', flush=True)
    result={'input':str(args.input.resolve()),'model':'large-v3','device':args.device,
            'language':info.language,'audio_seconds':info.duration,
            'elapsed_seconds':round(perf_counter()-started,2),'segments':rows}
    (args.output/'sonuc.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    (args.output/'sonuc.txt').write_text('\n'.join(r['text'] for r in rows),encoding='utf-8')
    (args.output/'sonuc.lrc').write_text('\n'.join(f"[{timestamp(r['start'])}]{r['text']}" for r in rows),encoding='utf-8')
    (args.output/'sonuc.srt').write_text('\n\n'.join(f"{i}\n{timestamp(r['start'],True)} --> {timestamp(r['end'],True)}\n{r['text']}" for i,r in enumerate(rows,1))+'\n',encoding='utf-8')
    print(f'Done: {len(rows)} segments, {result["elapsed_seconds"]} seconds. Output: {args.output}',flush=True)

if __name__=='__main__':
    main()
