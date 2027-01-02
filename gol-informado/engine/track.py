#!/usr/bin/env python3
"""Rastreia um rosto num clipe já montado (quadros .cache/sceneN, 1080x1920) e grava bg.track no spec.
Uso: python3 track.py ../projetos/<p> <cena> x,y,w,h [--every 3]
  x,y,w,h = caixa do rosto no PRIMEIRO quadro da cena (pixels do quadro 1080x1920).
Depois renderize de novo: o fx {"type":"track"} e o zoom seguem o rosto."""
import sys, json, glob, os, cv2
proj, ci, box = sys.argv[1], int(sys.argv[2]), [int(v) for v in sys.argv[3].split(',')]
every = int(sys.argv[sys.argv.index('--every')+1]) if '--every' in sys.argv else 3
spec = json.load(open(os.path.join(proj, 'spec.json'))); fps = spec.get('fps', 30)
fr = sorted(glob.glob(os.path.join(proj, '.cache', f'scene{ci}', '*.jpg')))
assert fr, 'rode o build uma vez antes (quadros da cena não existem)'
im = cv2.imread(fr[0]); tk = cv2.TrackerMIL_create(); tk.init(im, tuple(box))
w0, h0 = box[2], box[3]; out = [[0.0, *box]]; cx, cy = box[0]+w0/2, box[1]+h0/2
for i, f in enumerate(fr[1:], 1):
    ok, b = tk.update(cv2.imread(f))
    if ok:  # suaviza o centro (tamanho fixo: o zoom da cena já faz o círculo crescer)
        cx = 0.6*cx + 0.4*(b[0]+b[2]/2); cy = 0.6*cy + 0.4*(b[1]+b[3]/2)
    if i % every == 0 or i == len(fr)-1:
        out.append([round(i/fps, 3), round(cx-w0/2), round(cy-h0/2), w0, h0])
spec['scenes'][ci]['bg']['track'] = out
json.dump(spec, open(os.path.join(proj, 'spec.json'), 'w'), indent=1, ensure_ascii=False)
print(f'cena {ci}: {len(out)} pontos, de ({out[0][1]},{out[0][2]}) até ({out[-1][1]},{out[-1][2]})')
