"""Peças comuns da recolha dos resultados eleitorais: pastas, nomes sem acentos e o código de cada
concelho a partir do nome (os sítios de resultados usam códigos antigos nas ilhas e às vezes só o nome).
"""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
PASTA_SAIDA = RAIZ / "data" / "eleicoes"
PASTA_BRUTOS = RAIZ / "data" / "brutos" / "eleicoes"

def sem_acentos(t: str) -> str:
    return unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower()


# Nomes de concelho escritos de outra maneira em ficheiros antigos
_SINONIMOS = {
    "viladapraiadavitoria": "praiadavitoria",
    "feira": "santamariadafeira",
    "vilaporto": "viladoporto",
    "vilanovadeourem": "ourem",
}


def _chave_nome(nome: str) -> str:
    n = sem_acentos(str(nome))
    n = re.sub(r"\(.*?\)", "", n).strip()  # "Calheta (R.A.A.)"
    n = re.sub(r"\bsta\.? ", "santa ", n)
    n = re.sub(r"\bsto\.? ", "santo ", n)
    n = re.sub(r"^s\.? ", "sao ", n)
    k = re.sub(r"[^a-z0-9]", "", n)
    return _SINONIMOS.get(k, k)


_REF: dict[str, str] | None = None


def concelhos_referencia() -> dict[str, str]:
    """Código DTMN (4 algarismos) -> nome, para os 308 concelhos (do mapa do site, CAOP 2025)."""
    global _REF
    if _REF is None:
        texto = (RAIZ / "web" / "lib" / "mapaConcelhos.ts").read_text(encoding="utf-8")
        _REF = dict(re.findall(r'codigo: "(\d{4})", nome: "([^"]+)"', texto))
        assert len(_REF) == 308, len(_REF)
    return _REF


# Até 2009 a CNE usava os antigos distritos das ilhas (19 Angra do Heroísmo, 20 Horta, 21 Ponta Delgada,
# 22 Funchal); os códigos atuais vão por ilha.
_ILHAS_ANTIGAS = {"19": ("43", "44", "45"), "20": ("46", "47", "48", "49"), "21": ("41", "42"), "22": ("31", "32")}


def resolver_concelho(cod6: str | None, nome: str) -> str | None:
    """O código de 6 algarismos de um concelho, conferido pelo nome.

    Algumas linhas dos mapas da CNE trazem o código errado (2009: códigos de Leiria trocados; 2017:
    códigos de distrito preenchidos em série) e até 2009 as ilhas tinham outros códigos. Quando o
    nome não bate com o código, vale o nome (dentro do distrito, ou da região autónoma).
    """
    ref = concelhos_referencia()
    k = _chave_nome(nome)
    if cod6 and cod6[:4] in ref and _chave_nome(ref[cod6[:4]]) == k:
        return cod6
    if k and cod6 and cod6[:4] in ref and _chave_nome(ref[cod6[:4]]).startswith(k):
        return cod6  # "Calheta" com o código da Calheta de São Jorge
    if cod6 and cod6[:2] in _ILHAS_ANTIGAS:
        ilhas = _ILHAS_ANTIGAS[cod6[:2]]
        cands = [c for c, n in ref.items() if c[:2] in ilhas and _chave_nome(n) == k]
        if not cands:  # "Calheta" é a Calheta de São Jorge
            cands = [c for c, n in ref.items() if c[:2] in ilhas and _chave_nome(n).startswith(k)]
    else:
        cands = [c for c, n in ref.items() if _chave_nome(n) == k]
        if len(cands) > 1 and cod6:
            cands = [c for c in cands if c[:2] == cod6[:2]]
    if len(cands) == 1:
        return cands[0] + "00"
    if not cands and cod6 and cod6[:4] in ref:
        from difflib import SequenceMatcher

        if SequenceMatcher(None, _chave_nome(ref[cod6[:4]]), k).ratio() >= 0.75:
            return cod6  # o mesmo concelho com o nome escrito de outra maneira
    return None
