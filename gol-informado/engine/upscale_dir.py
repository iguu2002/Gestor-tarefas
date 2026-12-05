"""Upscale 4x (Real-ESRGAN) de todos os quadros de uma pasta. Uso: python3 upscale_dir.py <entrada> <saida>
Usado pelo build.js nos clipes com "hd": true (vídeo de baixa resolução, ex. baixado do TikTok)."""
import sys, os, numpy as np, onnxruntime as ort
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count()
sess = ort.InferenceSession(os.path.join(os.path.dirname(__file__), 'models', 'realesr-general-x4v3.onnx'), so)
fs = sorted(f for f in os.listdir(src) if f.endswith('.png'))
for i, f in enumerate(fs):
    o = os.path.join(dst, f[:-4] + '.jpg')
    if os.path.exists(o): continue
    im = np.asarray(Image.open(os.path.join(src, f)).convert('RGB')).astype(np.float32).transpose(2, 0, 1)[None] / 255.0
    r = sess.run(None, {'input': im})[0][0].transpose(1, 2, 0)
    Image.fromarray((np.clip(r, 0, 1) * 255).round().astype(np.uint8)).resize((1080, 1920), Image.LANCZOS).save(o, quality=92)
    if i % 30 == 0: print(f'\rhd {i}/{len(fs)}', end='', flush=True)
print(f'\rhd {len(fs)}/{len(fs)}')
