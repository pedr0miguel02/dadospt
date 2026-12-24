"""Gera public/lua.webp: a face visível da Lua, cheia e sem sombras, para o site a iluminar conforme a fase.

Parte do mapa de cor da Lua do «CGI Moon Kit» do Scientific Visualization Studio da NASA (svs.gsfc.nasa.gov/4720),
feito com as imagens da câmara LROC da sonda Lunar Reconnaissance Orbiter (NASA/GSFC/Arizona State University).
Os materiais do SVS são do domínio público, pedindo-se a indicação da fonte.

O mapa (equirretangular, centrado na longitude 0°) é projetado em vista ortográfica a partir de longe da Terra,
com o norte para cima: a Lua tal como se vê de Portugal, mas toda iluminada de frente (o brilho de cada ponto é o
do próprio solo, sem sombras). A luz da fase é aplicada no navegador.

Uso (uma vez, com o mapa já descarregado):
    python3 scripts/lua-textura.py /caminho/para/lroc_color_2k.jpg
"""

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

LADO = 600  # píxeis do ficheiro final (o disco ocupa a imagem toda)
SOBRE = 2   # sobreamostragem, para os contornos ficarem suaves

mapa = cv2.imread(sys.argv[1], cv2.IMREAD_COLOR)
if mapa is None:
    raise SystemExit(f"não foi possível ler {sys.argv[1]}")
mapa = cv2.cvtColor(mapa, cv2.COLOR_BGR2RGB).astype(np.float32)
altura, largura = mapa.shape[:2]

n = LADO * SOBRE
y, x = np.mgrid[0:n, 0:n].astype(np.float32)
x = (x + 0.5) / n * 2 - 1
y = 1 - (y + 0.5) / n * 2  # para cima
r2 = x * x + y * y
z = np.sqrt(np.clip(1 - r2, 0, 1))
lat = np.degrees(np.arcsin(np.clip(y, -1, 1)))
lon = np.degrees(np.arctan2(x, z))
u = ((lon + 180) / 360 * largura - 0.5).astype(np.float32)
v = ((90 - lat) / 180 * altura - 0.5).astype(np.float32)
cor = cv2.remap(mapa, u, v, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
# Cor mais neutra (o mapa realça a cor dos mares) e um pouco mais de contraste, como a Lua vista a olho nu
lum = cor @ np.array([0.299, 0.587, 0.114], np.float32)
cor = lum[..., None] + 0.22 * (cor - lum[..., None])
cor = 255 * np.clip(cor / 255, 0, 1) ** 1.35 * 1.06
cor[r2 >= 1] = 0
cor = cv2.resize(cor, (LADO, LADO), interpolation=cv2.INTER_AREA)
destino = Path(__file__).resolve().parents[1] / "public" / "lua.webp"
Image.fromarray(np.clip(cor, 0, 255).astype(np.uint8), "RGB").save(destino, "WEBP", quality=86, method=6)
print(destino, destino.stat().st_size)
