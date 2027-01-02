"""Download model weights only, never media."""
from pathlib import Path
from huggingface_hub import snapshot_download

root=Path(__file__).resolve().parents[1]
snapshot_download('Systran/faster-whisper-large-v3',cache_dir=str(root/'preview/asr-models'),allow_patterns=['model.bin','config.json','tokenizer.json','vocabulary.json','preprocessor_config.json'])
from faster_whisper.utils import download_model
download_model('large-v3',cache_dir=str(root/'preview/asr-models'),local_files_only=True)
print('large-v3 model cache ready')
