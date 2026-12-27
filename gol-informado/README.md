# Gol Informado: identidade visual e gerador de vídeos

Gera Shorts/Reels verticais (1080×1920, 30fps) com a identidade do canal, sem editor de vídeo.
Tudo é renderizado em código: HTML/CSS animado no Chromium (Playwright), quadro a quadro, e montado com ffmpeg.

## Identidade visual

| Item | Definição |
|---|---|
| Paleta | **Dourado Troféu**: destaque `#FFC845`, fundo das cenas gráficas azul-marinho (`#070B18` → `#18234A`) com textura de linhas, vitória `#3DFF8B`, derrota `#FF3D57` |
| Legenda | **Padrão atual: sem legenda no vídeo** (`"noCaptions": true`); o canal coloca as legendas no CapCut. A marca d'água fica fixa embaixo. |
| Legenda (opcional, motor) | **Uma palavra por vez (single word)**, centralizada (um pouco abaixo do meio, desviando de rosto e escudo), Baloo 2 ExtraBold 128px, branca com contorno preto. Pop com rastro pequeno. Destaques alternam entre a cor do canal e a cor alternativa do vídeo (`altColor`); **dinheiro sempre em verde**. Gerada por `legendas.py`. |
| Títulos | Cor e peso variam com a cena: usar a cor do clube/foto (`"color": "vermelho"`, azul, grena, celeste...) e `"font": "black"` (Archivo Black, mais grossa) quando pedir mais impacto. Sempre cor sólida + glow da mesma cor. |
| Títulos (v3, atual) | **Barlow Condensed ExtraBold**, sem caps lock ("Estratégia", "Do nada"), cor viva sólida, **clean: sem glow** (só contorno fino escuro + sombra suave). **Número/estatística nunca vira título: usa o card de estatística** (`"type":"number"`). **Sempre no topo da tela** (embaixo ficam os ícones das redes). |
| Cards (v2) | **Estatística:** quadradinhos compactos lado a lado (valor + rótulo), o destaque na cor da cena, rodapé opcional ("em 18 jogos") — `{"type":"number","items":[{"v":"5","l":"Gols"},{"v":"10","l":"Assistências","hi":true}],"sub":"em 18 jogos"}`. **Dinheiro:** pílula verde clean com ícone da moeda e brilho leve (automático quando tem €/R$/milhões). Pequenos, sem tampar a tela. |
| Títulos (atual) | **Montserrat ExtraBold**, cor sólida da cena + glow da mesma cor. **Uma palavra só** por título; se precisar de frase, não usar título. Evitar tela só com fundo + texto: preferir foto/vídeo. |
| Títulos (base) | Anton, dourado **sólido** com glow suave da mesma cor (nunca branco com brilho colorido). Entram com impacto (escala 1.35 → 1) |
| Marca d'água | `GOL INFORMADO`, Archivo Black, branca com 26% de opacidade, abaixo da legenda |
| Figurinha | Bandeira/imagem em cartão branco arredondado, borda dourada, pop com overshoot e leve flutuação |
| Círculo | **Só para chamar atenção**: na primeira menção do jogador (rosto) ou num detalhe citado (ex.: escudo do time novo). **Anel redondo (nunca oval), grosso, em cor sólida e viva** (dourado, roxo, azul, verde, vermelho, laranja, ciano, rosa; varia de vídeo para vídeo com `"ringColor"` no spec ou `"color"` no efeito), com brilho discreto só de charme. Aparece em "relógio" a partir das 12h em 0,75s, **começando lento e terminando rápido** (tipo time remapping), fica ~1,6s, some |
| Pixelado | Único efeito permitido sobre o rosto: esconder o jogador até a revelação |
| Câmera | Zoom lento em toda cena + "punch" de zoom com desfoque na troca de cena |
| Sons | Whoosh nas transições, pop nas figurinhas, batida no placar e no título |

**Regras do canal (aprendidas nos vídeos):**
- **Círculo só em foto**, nunca em vídeo (em vídeo o rosto se mexe e o círculo fica "bugado").
- **Não repetir o mesmo trecho de vídeo** no mesmo Short. Cada clipe aparece uma vez; se faltar material, pedir mais vídeos ao canal.
- **Não repetir a mesma foto** em cenas seguidas; no máximo 2 vezes no vídeo, com enquadramento diferente.
- **Sem tela dividida.**
- **Círculo alterna de cor** pelas cores dos clubes do vídeo (`"ringColors": ["azul","vermelho"]`), não uma cor só.
- **Círculo aparece inteiro:** entra, segura e sai antes da troca de cena (o motor ajusta sozinho; se a cena for curta demais, não tem círculo). Nunca cortar a cena no meio da animação.
- **Lance de gol: usar `"end"` no clipe = segundo logo depois da bola entrar** (o motor encurta o começo ou acelera até 1.6x, nunca corta o gol). Conferir quadro a quadro que a bola na rede aparece **dentro do enquadramento** (cuidado com zoom/zoomAt).
- **Chute ao gol (pênalti, finalização, falta) sempre mostrado até o fim: corrida, batida e a bola entrando.** Só lance de drible/condução pode ser cortado no meio.
- **Lance de gol sempre até a bola na rede** antes de trocar de cena (conferir o trecho exato no vídeo).
- **Lance de vídeo precisa fazer sentido sozinho**: nunca 1–2s de jogada cortando do nada pra foto. Cena de lance com no mínimo ~3s e com começo e fim (drible completo, gol até a bola entrar, comemoração inteira). Se o trecho não fecha a jogada, a cena fica só com foto.
- **1ª cena = a pessoa/assunto** (vídeo ou foto), nunca só escudo. Se o gancho esconde o nome: pixelado até revelar.
- **Abertura aprovada pelo canal:** a 1ª cena entra com zoom + desfoque que vai revelando a imagem nas primeiras palavras. Manter; variar entre zoom-in (`"kb": "in"`) e zoom-out (`"kb": "out"`) de vídeo para vídeo.
- **Foto sempre preenche 100% da tela** (recorte + upscale). Foto pequena: `python3 engine/upscale.py foto.jpg saida.jpg` (Real-ESRGAN 4x, modelo em `engine/models/`). Nada de faixa desfocada em cima/embaixo nem card pequeno.
- **Vídeo de baixa resolução (TikTok, 576px):** usar `"hd": true` no clipe — o motor recorta o 9:16 na resolução original e passa Real-ESRGAN 4x em cada quadro (lento, ~3s por quadro, fica em cache em `.cache/hd/`). Melhor ainda: pedir a fonte em 1080p.
- **Nenhuma foto repetida no mesmo vídeo.** Se faltar imagem, pedir mais ao canal antes de montar.
- **Pessoa pouco conhecida** (dirigente, presidente): preferir vídeo de entrevista/lance em vez de foto parada.
- **Cards/gráficos ficam na tela até o fim da fala correspondente** (não cortar no meio para uma foto rápida).
- **SFX discretos**, bem abaixo da narração; whoosh só curto/suave (motion), nunca longo tipo onda.

**Regra de ouro:** nenhum elemento cobre o rosto do jogador. O gerador detecta rostos (face-api)
em cada foto e vídeo e posiciona título, figurinha, legenda e círculo nos espaços livres.

Guia de roteiro (estrutura, ganchos, marcações de cena): veja [`ROTEIRO.md`](ROTEIRO.md).

## Sons e transições do canal

- `engine/sfx/`: **marker** (lápis, sempre junto do círculo), **riser_metallic** (troca de cena logo depois do gancho; `"riser": true` na cena seguinte), whoosh1-3, pop1-2. Recortados dos packs enviados pelo canal.
- `engine/transicoes/`: film burn / light leak (laranja, azul, vermelho, amarelo), aplicados em modo *screen* no começo da cena com `"trans": "laranja"`. Usar em umas 6–7 trocas por vídeo (dá estilo), não em todas; alternar com o punch-in. **Cada film burn toca o próprio som** (`sfx/burn_*.wav`), nunca whoosh por cima.
- **Todo valor em dinheiro falado leva card de número + caixa registradora**, inclusive no gancho.
- **Zoom-out de abertura começa MUITO perto** (1º frame bem fechado) e abre rápido (~0,45s) até a tela normal.
- **Final volta a aproximar** nos últimos 0,6s, para emendar com a abertura e o loop não parar do nada.
- **Zoom sem rebote:** cada cena segue um sentido só. Zoom-out = impacto de perto e continua abrindo devagar; zoom-in = impacto de aproximação e continua fechando devagar. Nunca abrir e depois voltar a fechar na mesma cena (exceto o fim do vídeo, que aproxima para o loop).
- **Títulos travados no lugar** (não seguem o rosto quadro a quadro), entrada pop-in no próprio lugar, frase curta em uma linha só, nunca sobre o rosto.
- **Placar entra com pops** (`sfx/pop3-5.wav`, pack do canal) em cada escudo e placar.
- **Abertura sempre com o zoom desfocado + som de zoom (whoosh)** — automático na 1ª cena (`"kb": "in"` ou `"out"` alterna o sentido).
- **Dinheiro/salário → som de caixa registradora** (`sfx/cash.wav` e `sfx/cash2.wav`, enviados pelo canal, alternando): toca sozinho em cards de número com €, R$, milhões, salário, euros.
- **Whoosh só em parte das trocas** (nem toda troca tem som). Efeitos sempre discretos, abaixo da narração.

## Trilha e efeitos extras

- `engine/musica/`: trilhas hip hop enviadas pelo canal (talk, alias, where_the_trap_is). Alternar entre vídeos com `"music": "talk"` no spec. Fica baixa (`musicVolume`, padrão 0.10) e abaixa sozinha quando a narração fala (ducking).
- `sfx/vineboom.wav`: Vine Boom, só em momento de impacto (`{"type":"sfx","k":"vineboom","t":...}`), volume bem baixo. Opcional, charme.

## Como produzir um vídeo

1. Criar `projetos/<nome-do-video>/` com `media/` (fotos e vídeos) e um `spec.json`.
2. Rodar:

```bash
cd engine
npm install          # primeira vez (Playwright e ffmpeg precisam estar instalados no sistema)
node build.js ../projetos/<nome-do-video>
```

O vídeo sai em `projetos/<nome-do-video>/video.mp4`.


### Narração e legenda

```bash
python3 transcrever.py ../projetos/<video>            # tempo de cada palavra
python3 cortar_silencios.py ../projetos/<video>       # opcional: corta pausas longas e reajusta tudo
python3 legendas.py ../projetos/<video>               # legenda palavra por palavra (destaques em legenda.json)
node build.js ../projetos/<video>
```

## Formato do `spec.json`

Veja `projetos/exemplo/spec.json`. Cada cena tem:

- `dur`: duração em segundos.
- `bg`: fundo da cena.
  - `{ "type": "photo", "src": "media/x.jpg", "kb": "in" | "out" }`
  - `{ "type": "clip", "src": "media/x.mp4", "start": 12.5 }`
  - `{ "type": "board", "tag": "LIGA DAS NAÇÕES", "home": {"name","flag","score"}, "away": {...} }` (placar animado; `flag` = código do país, ex. `br`, `no`)
- `caps`: legendas `{ "t": segundos, "text": "texto com *destaque*" }`. Cada uma fica até a próxima.
- `fx`: efeitos.
  - `{ "type": "sticker", "t": 1.3, "flag": "no", "label": "NORUEGA" }`
  - `{ "type": "circle", "t": 1.3, "target": "face" }`
  - `{ "type": "title", "t": 1.6, "text": "FRIEZA" }`
  - `{ "type": "pixelate", "until": 1.25 }`

Mídia de terceiros (fotos e lances) não vai para o repositório (`.gitignore`).

### Ritmo e material (regras do Yuri Alberto)
- **Lance de gol em velocidade normal**, sempre até a bola entrar. Câmera lenta só em comemoração curta, nunca no chute.
- **Foto não segura cena longa** (máx. ~3,5s). Se faltar material para não repetir nem esticar foto, **pedir mais fotos/vídeos antes de montar**.
- Cena de clipe não pode cair em trecho morto (gente na área sem lance): conferir o trecho que sobra depois do corte de silêncios.
- **Círculo pega o rosto inteiro**: nunca encolhe para caber na tela (o motor agora garante raio mínimo do tamanho do rosto). Para o círculo, escolher foto com o rosto longe da borda.
- **Decupagem apertada**: cortar as pausas da narração (`cortar_silencios.py --min 0.2 --manter 0.15 --db -32`) e cenas de ~1,5–3s. Ritmo vale mais que bater 60s.
- **Gol: mostrar o jogador chutando e a bola entrando.** Se a câmera principal não mostra o jogador, usar o replay/ângulo que mostra; conferir o `cropX` quadro a quadro no momento do chute e da rede.

### Escudos (v2, atual)
- **Sem quadrado branco.** Escudo solto, grande (~380px; 330px quando são dois juntos, lado a lado), **embaixo da área da legenda** (centro em y≈1470), com **pop-in suave** (cresce de 55% com leve overshoot), **flutuando em onda** (sobe/desce e balança bem devagar), **contorno branco fino + sombra** atrás para não ficar seco.
- **Escudo grande** (520px sozinho, 420px em dupla). **Clique de mouse** (`"click": true` no spec): metade das trocas de cena sem film burn e os cards de número sem valor tocam `sfx/click.wav`.
- **Escudo sempre PNG transparente** (sem quadrado de fundo). O motor para com erro se o escudo for um quadrado opaco.
- Spec: `{ "type": "sticker", "t": 1.0, "src": "media/escudo_x.png", "hold": 1.6 }` (opcional `"y"`, `"size"`). O quadrado antigo só com `"boxed": true` ou quando tem `label`.
- Escudos que aparecem ao mesmo tempo se alinham sozinhos lado a lado.

## Abertura e efeitos (padrão)
- Todo vídeo abre com o zoom de sempre + flash branco suave (solid color com fade out ~0,55s). Desligar com `"noFlash": true`. O flash vem com efeito sonoro junto, bem audível (volume `flashSfxVol`, padrão 2.8): padrão `awkward` (troque com `flashSfx: "idea"` ou desligue com `flashSfx: false`).
- Vídeo com borda preta (faixas em cima/embaixo ou nos lados) é recortado automaticamente e ganha zoom pra preencher a tela. Para desligar numa cena: `"noAutoCrop": true` no `bg`.
- SFX extras em `engine/sfx`: `idea` (momento "deu a dica"/ideia) e `awkward` (momento constrangedor/ironia). Uso: fx `{"type":"sfx","k":"idea","t":...}`.
- Gol/pênalti só entra se o trecho mostrar a bola entrando; se o clipe corta antes, não usar o chute.
- Logo de emissora (DAZN etc.) em entrevista: tirar com `crop` (zoom), não deixar aparecer.
- Conferir fim dos clipes com `blackdetect` (edições do TikTok costumam terminar em preto).

- **Títulos com tremidinha + RGB (padrão):** entrada com tremida forte que acalma em ~0,4s, micro-tremor contínuo, RGB discreto (vermelho/ciano) que aumenta na entrada e na saída, saída em glitch. Desligue com `"titleFx": false` no spec.
- **Círculo com box manual:** nunca chutar a posição do rosto. Antes do render, recorte a foto com grade (linhas a cada 100px) e marque o box da testa ao queixo, de orelha a orelha; depois confira 1 quadro do vídeo no momento do círculo.

- **Som da abertura alternado:** não repetir o mesmo som em vídeos seguidos. Revezar entre `awkward`, `idea` e `flash_cam` (flash de câmera) com `"flashSfx": "..."` no spec.

- **Meme (fx `meme`):** imagem solta, sem preencher a tela, com zoom out rápido no começo e desacelerando, mais o "vine boom". Ex.: `{type:"meme",src:"media/x.jpg",t:3.0,hold:0.85,w:760,y:900}`.

- **Lances com zoom (padrão):** o usuário prefere o vídeo preenchendo a tela, com zoom. O modo `bg.fit` (vídeo menor sobre fundo desfocado) ficou feio: não usar. Pra não cortar o jogador, usar `cropX`.

- **Duração:** narração de 65 a 75s depois do corte de silêncios. Abaixo de 1 minuto não monetiza no TikTok.

- **Roteiro pra voz própria (padrão desde dez/2026):** o usuário grava com a própria voz, então o texto tem que soar falado, não lido. Frases curtas, uma ideia por frase. Vocabulário de conversa ("cara", "olha só", "pô", "pois é", "né", "tá?"), contrações ("tá", "pra", "tô"), perguntas pro público ("sabe qual foi a explicação?"), repetição pra ênfase ("Cento e catorze!"), reações ("Pois é."). Nada de construção de jornal ("e o pior: os craques já estão olhando pra porta de saída", "segundo apuração"). Fonte vira "lá na Alemanha já tão falando". Quebrar em parágrafos curtos pra ele respirar. Seção chama "Texto corrido (sua voz)".

- **Variar a estrutura dos roteiros (dez/2026):** não repetir a mesma fórmula em todo vídeo (ex.: "Cara, ..." + repetir o número "80! Oitenta!", "Olha só", "E aí, fala pra mim... Comenta aí"). Alternar o tipo de gancho: pergunta-desafio ao espectador ("quem é...? se pensou em X, errou"), contagem/ranking, frase de impacto seca, cena descrita ("quarta à noite, Catar..."), contradição ("todo mundo achou X, era Y"). Alternar também os conectivos e o fecho (pergunta de opinião, enquete A ou B, provocação).
- **Gancho direto, sem esconder o jogador:** vídeo curto não aguenta suspense de identidade. O nome do jogador e o fato aparecem na primeira frase, junto com algo que gere indignação, curiosidade ou briga nos comentários (ex.: "O Marquinhos tá a dois títulos de passar o Messi. Sim, aquele zagueiro que a torcida vive xingando.").
- **Círculo no rosto = PNG estático (dez/2026):** usar o PNG do usuário (`{"type":"track","src":"circulo_fino","t":..,"target":"box"}`) parado no rosto, só com pop-in; cena com `kb:"none"` pra não encolher. Não usar o círculo animado antigo.
- **Escudos em alta (dez/2026):** baixar o SVG oficial da Wikipedia renderizado em PNG (`https://en.wikipedia.org/wiki/Special:FilePath/<Arquivo>.svg?width=1000`), nunca o PNG pequeno do api-sports ampliado (fica borrado).

- **Estilo infográfico (dez/2026, prévia):** bg `grid` (fundo escuro quadriculado); fx `cutout` (PNG do jogador sem fundo, via rembg `isnet-general-use`), `bigtext` (palavra gigante atrás do recorte), `news` (card de notícia inclinado com marca-texto em `hl` = índices das palavras), `transfer` (escudos em círculo branco + seta curva + selo de valor), `stat` (card com números contando), `tag` (adesivo inclinado). Foto com `blurBg:true` vira fundo desfocado. Títulos com palavra-chave só em 3–4 momentos.
- **Nada de repetir foto (reforço dez/2026):** cada foto entra UMA vez no vídeo (recorte, fundo, card de notícia ou avatar contam como uso). Faltou imagem → usar outro trecho de vídeo ou cena só de gráfico. Recorte só quando a foto tem o jogador sozinho (sem trave/objeto grudado); senão usar a foto inteira.
- **Rodapé livre:** nada de card, adesivo, escudo ou texto abaixo de ~y=1450 (ícones das redes). Só o corpo do jogador recortado pode encostar embaixo.

- **Meio livre (legenda automática):** nada de tag, card ou título entre y≈850 e y≈1300 — o usuário põe legenda automática no meio. Elementos vão no topo (até ~y 700) ou embaixo (1330–1450).
- **Mistura de estilos:** a base é clipe/foto com gráficos em motion (cards de número, seta de transferência, stat, tags). Estilo "infográfico" (bigtext atrás, recorte, print de notícia) só pontual. Transições **film burn** (`"trans": "azul"|"vermelho"|...`) nas trocas de bloco, alternando cores.

- **Mostrar pessoas, não letras:** o canal não mostra o rosto do narrador, então toda cena com nome de jogador mostra o jogador (foto ou lance). Gancho que cita nomes → pedir 2 fotos de cada desde o início. Grid só com texto apenas em cenas curtas de regra/número.
- **Palavras em destaque (title):** poucas, UMA palavra ou uma linha (`oneLineTitles: true`). O resto vira tag pequena no topo/embaixo.
- **Variar animação do título:** `anim: "glitch"` (tremidinha RGB), `"type"` (máquina de escrever, com clique) ou `"soft"` (blur suave subindo, com whoosh). Alternar ao longo do vídeo.
- **Nada de faixa com blur em foto:** não usar `lift`/`blurBg` em foto. Se a foto não preencher a tela, dar zoom; se o zoom cortar a cabeça, avisar o usuário e pedir outra foto.
- **Círculo no rosto = anel animado tipo relógio** (`{"type":"circle","target":"box","hold":...}`), não o PNG com pop-in. Antes de renderizar, conferir o box com grade sobre a foto (testa ao queixo).
- **Gráfico de transferência:** y ≥ 520 para não cortar o valor no topo.
- **Foto com círculo nunca parada:** usar `zoom:[1.0,1.3,dur]` (o anel acompanha o zoom) ou `slide:[-0.05,0.05]` (arrasta na horizontal). Também dá pra usar `slide` em outras fotos estáticas.
- **Fotos pelo Pinterest:** `node engine/pinterest.js "<busca>" <pasta> 12` baixa as fotos da busca. Escolher pelo contact sheet, depois upscale. O usuário manda só narração e vídeos.
