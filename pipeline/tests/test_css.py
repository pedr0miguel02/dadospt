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


# Peças partilhadas de propósito: a folha define-as uma vez e outras páginas ajustam-nas
PARTILHADAS = {"an", "azj", "c3d", "crr", "csu", "dco", "eme", "fl", "ge", "hemiciclo", "mm", "pmp", "resultado", "termo", "urg"}


def test_nomes_curtos_nao_mexem_noutras_paginas():
    """Ao navegar no site, as folhas das páginas já vistas continuam carregadas: um nome curto solto numa folha (.pais) mexe em
    quem use o mesmo nome dentro de outra peça (.fum-paises .pais). Esses nomes levam prefixo ou ficam presos à sua página."""
    soltas, dentro = defaultdict(set), defaultdict(set)
    for f in [*WEB.glob("app/**/*.css"), *WEB.glob("components/**/*.css")]:
        nome = str(f.relative_to(WEB))
        texto = re.sub(r"/\*.*?\*/", "", f.read_text(encoding="utf-8"), flags=re.S)
        for seletor in re.findall(r"([^{}]+)\{", texto):
            if seletor.strip().startswith("@"):
                continue
            for parte in re.sub(r"\([^()]*(?:\([^()]*\)[^()]*)*\)", "", seletor).split(","):
                m = re.match(r"\s*\.([a-zA-Z0-9]+)(?![\w-])", parte)
                # Com uma peça de nome comprido lá dentro (.ue .jn-porta) já não mexe em mais nada
                if m and nome != "app/globals.css" and not re.search(r"\.[a-zA-Z0-9]+-", parte):
                    soltas[m[1]].add(nome)
            for c in re.findall(r"(?<=[\s>+~(])\.([a-zA-Z0-9]+)(?![\w-])", seletor.strip()):
                dentro[c].add(nome)
    fugas = {c: (sorted(fs), sorted(dentro[c] - fs)) for c, fs in soltas.items() if dentro[c] - fs and c not in PARTILHADAS}
    assert not fugas, fugas
