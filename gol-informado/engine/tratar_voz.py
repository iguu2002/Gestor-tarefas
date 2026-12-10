"""Trata a voz gravada no celular e tira as frases erradas (recomeços).
Uso: python3 tratar_voz.py <projeto> <arquivo_bruto> [--sem-retakes] [--remover a-b,c-d]

1. Tratamento: corta grave de manuseio (passa-alta 80 Hz), reduz chiado/ruído de fundo
   (perfil aprendido no trecho mais silencioso), tira o "embolado" do celular (250 Hz),
   dá presença (3,5 kHz), controla "s" estridente, comprime e normaliza.
2. Recomeços: transcreve com tempo por palavra e, quando uma sequência de 3+ palavras
   se repete logo adiante (a frase foi recomeçada), remove a tentativa anterior e fica a última.
   Também remove trechos manuais (--remover 12.3-14.8, em segundos do arquivo bruto).
Saída: <projeto>/media/narracao.wav (pronta pro transcrever.py / cortar_silencios.py)
       <projeto>/.cache/retakes.txt (relatório do que foi cortado, pra conferir)"""
import sys, os, re, json, subprocess, argparse, unicodedata
import numpy as np

ap = argparse.ArgumentParser(); ap.add_argument('proj'); ap.add_argument('bruto')
ap.add_argument('--sem-retakes', action='store_true'); ap.add_argument('--remover', default='')
ap.add_argument('--janela', type=int, default=30, help='quantas palavras à frente procurar o recomeço')
a = ap.parse_args(); P = a.proj
os.makedirs(os.path.join(P, '.cache'), exist_ok=True); os.makedirs(os.path.join(P, 'media'), exist_ok=True)
SR = 48000

def run(*c): return subprocess.run(c, capture_output=True, text=True, check=True)

# ---------- 1. tratamento ----------
# acha o trecho mais silencioso (0,4 s) pra servir de amostra de ruído
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.bruto, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32); win = int(0.4 * SR); hop = win // 2
rms = [np.sqrt(np.mean(x[i:i + win] ** 2) + 1e-12) for i in range(0, max(1, len(x) - win), hop)]
i0 = int(np.argmin(rms)) * hop / SR
nf = max(-80, min(-25, 20 * np.log10(min(rms)) + 3))
chain = ','.join([
    'highpass=f=80',
    f"asendcmd=c='{i0:.2f} afftdn sn start\\; {i0 + 0.35:.2f} afftdn sn stop'",
    f'afftdn=nf={nf:.0f}:nr=14:tn=1',                    # redução de ruído (perfil do trecho silencioso)
    'equalizer=f=250:t=q:w=1.2:g=-3',                    # tira o "embolado"
    'equalizer=f=3500:t=q:w=1.5:g=3',                    # presença
    'equalizer=f=9000:t=q:w=1:g=1.5',                    # ar
    'deesser=i=0.4',
    'acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=2',
    'loudnorm=I=-16:TP=-1.5:LRA=9',
])
tratado = os.path.join(P, '.cache', 'voz_tratada.wav')
run('ffmpeg', '-y', '-v', 'error', '-i', a.bruto, '-ac', '1', '-ar', str(SR), '-af', chain, tratado)
print(f'tratamento ok (amostra de ruído em {i0:.2f}s, piso {nf:.0f} dB)')

# ---------- 2. recomeços ----------
cortes = []
for r in filter(None, a.remover.split(',')):
    s, e = r.split('-'); cortes.append((float(s), float(e), 'manual'))
if not a.sem_retakes:
    from faster_whisper import WhisperModel
    import difflib
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', tratado, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
                         capture_output=True, check=True).stdout
    m = WhisperModel('medium', device='cpu', compute_type='int8')
    # transcreve cada trecho de fala separado (entre pausas) sem contexto: senão o Whisper
    # "engole" a frase repetida e o recomeço some da transcrição
    A = np.frombuffer(pcm, np.float32)
    lg = run('ffmpeg', '-hide_banner', '-i', tratado, '-af', 'silencedetect=noise=-38dB:d=0.3', '-f', 'null', '-').stderr
    ss = [float(v) for v in re.findall(r'silence_start: ([\d.]+)', lg)]; se = [float(v) for v in re.findall(r'silence_end: ([\d.]+)', lg)]
    fala, t = [], 0.0
    for x0, x1 in zip(ss, se + [len(A) / 16000]):
        if x0 - t > 0.15: fala.append((max(0, t - 0.1), x0 + 0.1))
        t = x1
    if len(A) / 16000 - t > 0.15: fala.append((max(0, t - 0.1), len(A) / 16000))
    W = []
    for f0, f1 in fala:
        sg, _ = m.transcribe(A[int(f0 * 16000):int(f1 * 16000)], language='pt', word_timestamps=True,
                             condition_on_previous_text=False)
        W += [{'w': w.word.strip(), 's': w.start + f0, 'e': w.end + f0} for x in sg for w in x.words]
    json.dump(W, open(os.path.join(P, '.cache', 'words_bruto.json'), 'w'), ensure_ascii=False)
    def norm(t):
        t = unicodedata.normalize('NFD', t.lower()); t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
        return re.sub(r'[^a-z0-9]', '', t)
    N = [norm(w['w']) for w in W]
    # texto oficial: seção "Texto corrido" do roteiro.md
    rot = open(os.path.join(P, 'roteiro.md')).read() if os.path.exists(os.path.join(P, 'roteiro.md')) else ''
    mt = re.search(r'## Texto corrido[^\n]*\n(.*?)(\n## |\Z)', rot, re.S)
    R = [norm(t) for t in (mt.group(1) if mt else '').split()]; R = [r for r in R if r]
    def sim(x, y): return difflib.SequenceMatcher(None, x, y).ratio()
    if R:
        # recomeço = 3 palavras que se repetem logo adiante. Só corta se tirar a tentativa
        # anterior deixar a fala MAIS parecida com o roteiro (repetições do próprio texto ficam)
        def eq(x, y): return x == y or (len(x) > 3 and difflib.SequenceMatcher(None, x, y).ratio() >= 0.75)
        def score(keep): return difflib.SequenceMatcher(None, [N[k] for k in keep], R, autojunk=False).ratio()
        keep = list(range(len(N))); base = score(keep); i = 0
        while i < len(keep) - 3:
            melhor = None
            for jj in range(i + 1, min(len(keep) - 2, i + a.janela)):
                if all(eq(N[keep[i + d]], N[keep[jj + d]]) for d in range(3)):
                    nk = keep[:i] + keep[jj:]; sc = score(nk)
                    if sc > base + 0.002 and (melhor is None or sc > melhor[0]): melhor = (sc, jj, nk)
            if melhor:
                sc, jj, nk = melhor
                s0, s1 = W[keep[i]]['s'], W[keep[jj]]['s']
                cortes.append((s0, s1, ' '.join(W[k]['w'] for k in keep[i:jj])))
                keep, base = nk, sc
            else:
                i += 1
        # trechos que continuam fora do roteiro: só aviso, não corto (pode ser erro do Whisper)
        sm = difflib.SequenceMatcher(None, [N[k] for k in keep], R, autojunk=False)
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op in ('insert', 'replace') and (i2 - i1) - (j2 - j1) >= 2:
                print('  conferir:', ' '.join(W[keep[k]]['w'] for k in range(i1, i2)))
    else:
        print('  sem roteiro: recomeços não verificados')
# junta cortes sobrepostos e aplica com micro-fades
cortes.sort(); m2 = []
for s, e, t in cortes:
    if m2 and s <= m2[-1][1]: m2[-1] = (m2[-1][0], max(e, m2[-1][1]), m2[-1][2] + ' | ' + t)
    else: m2.append((s, e, t))
dur = float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tratado).stdout)
manter, t0 = [], 0.0
for s, e, _ in m2:
    if s - t0 > 0.02: manter.append((t0, s))
    t0 = e
if dur - t0 > 0.02: manter.append((t0, dur))
parts = ''.join(f"[0:a]atrim={s:.3f}:{e:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={max(0, e - s - 0.015):.3f}:d=0.015[p{k}];"
                for k, (s, e) in enumerate(manter))
fc = parts + ''.join(f'[p{k}]' for k in range(len(manter))) + f'concat=n={len(manter)}:v=0:a=1[out]'
saida = os.path.join(P, 'media', 'narracao.wav')
run('ffmpeg', '-y', '-v', 'error', '-i', tratado, '-filter_complex', fc, '-map', '[out]', saida)
with open(os.path.join(P, '.cache', 'retakes.txt'), 'w') as f:
    for s, e, t in m2: f.write(f'{s:7.2f}-{e:7.2f}  {t}\n')
print(f'{len(m2)} trecho(s) removido(s):'); [print(f'  {s:6.2f}-{e:6.2f}  {t}') for s, e, t in m2]
print('saída:', saida)
