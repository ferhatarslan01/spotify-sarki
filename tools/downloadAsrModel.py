"""Download model weights only, never media."""
from pathlib import Path
from huggingface_hub import snapshot_download

root=Path(__file__).resolve().parents[1]
snapshot_download('Systran/faster-whisper-large-v3',cache_dir=str(root/'preview/asr-models'),allow_patterns=['model.bin','config.json','tokenizer.json','vocabulary.json'])
print('large-v3 model cache ready')
