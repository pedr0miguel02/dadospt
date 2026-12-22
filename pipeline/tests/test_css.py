"""As folhas de estilo de cada página vão todas no mesmo ficheiro: uma classe com o mesmo nome em duas páginas estraga uma delas."""
import re
from collections import defaultdict
from pathlib import Path

WEB = Path(__file__).resolve().parents[2] / "web"
# Definidas em dois sítios de propósito (o mesmo desenho, em páginas que só carregam uma das folhas)
CONHECIDAS = {"cm-legenda-divida", "cm-legenda-limite", "cm-pmp-barra", "ele-ganhos-botao", "pr-numeros"}


def test_nenhuma_classe_definida_em_duas_paginas():
    onde = defaultdict(set)
    for f in [*WEB.glob("app/**/*.css"), *WEB.glob("components/**/*.css")]:
        texto = re.sub(r"/\*.*?\*/", "", f.read_text(encoding="utf-8"), flags=re.S)
        for seletor in re.findall(r"([^{}]+)\{", texto):
            if seletor.strip().startswith("@"):
                continue
            for parte in re.sub(r"\([^()]*(?:\([^()]*\)[^()]*)*\)", "", seletor).split(","):
                m = re.fullmatch(r"\s*\.([\w-]+)\s*", parte)
                if m:
                    onde[m[1]].add(str(f.relative_to(WEB)))
    repetidas = {c: sorted(fs) for c, fs in onde.items() if len(fs) > 1 and c not in CONHECIDAS}
    assert not repetidas, repetidas
