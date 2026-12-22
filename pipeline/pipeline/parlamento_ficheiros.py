"""Onde estão os ficheiros de dados abertos da Assembleia da República.

A página que lista os ficheiros (www.parlamento.pt) recusa, desde 17 de dezembro de 2026, os pedidos feitos por programas (403), e
isso não se contorna. Os ficheiros em si estão noutro servidor (app.parlamento.pt), que responde. Por isso guarda-se o endereço de
cada um em data/parlamento/enderecos.json: quando a página responde, atualiza-se; quando recusa, usa-se o que lá está.

Um endereço em falta copia-se à mão, da página dos dados abertos, para esse ficheiro: {"PeticoesXVII_json.txt": "https://app.parlamento.pt/…"}.
"""

from __future__ import annotations

import html
import json
import re
from pathlib import Path

from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
GUARDADOS = RAIZ / "data" / "parlamento" / "enderecos.json"
SERVIDOR = "https://app.parlamento.pt/"


def guardados() -> dict[str, str]:
    return json.loads(GUARDADOS.read_text(encoding="utf-8")) if GUARDADOS.exists() else {}


def _guardar(novos: dict[str, str]) -> None:
    from .parlamento import _gravar

    antes = guardados()
    depois = dict(sorted({**antes, **novos}.items()))
    if depois != antes:
        _gravar(GUARDADOS, depois)


def _sigla(nome: str, padrao: str) -> str:
    m = re.fullmatch(padrao, nome)
    return (m.groupdict().get("leg") or "") if m else ""


def ficheiros(cliente: Cliente, pagina: str, padrao: str) -> tuple[str | None, dict[str, str]]:
    """A sigla da legislatura mais recente e {nome do ficheiro: endereço} dos que têm um nome como `padrao`.

    `padrao` é uma expressão regular; `(?P<leg>…)` marca a sigla da legislatura, quando o nome a tem."""
    from .parlamento import pasta_mais_recente, romano

    try:
        sigla, pasta = pasta_mais_recente(cliente.obter(pagina).texto)
        res = {}
        for href in re.findall(r'href="([^"]+)"', cliente.obter(pasta).texto):
            h = html.unescape(href)
            m = re.search(r"[?&]fich=([^&]+)", h)
            if m and re.fullmatch(padrao, m[1]) and _sigla(m[1], padrao) in ("", sigla):
                if not h.startswith(SERVIDOR):
                    raise ValueError(f"endereço inesperado para {m[1]}: {h[:120]}")
                res[m[1]] = h
        if not res:
            raise ValueError(f"página sem os ficheiros {padrao}")
        _guardar(res)
        return sigla, res
    except (PedidoInvalido, FonteIndisponivel):
        res = {n: u for n, u in guardados().items() if re.fullmatch(padrao, n) and u.startswith(SERVIDOR)}
        if not res:
            raise
        siglas = {s for n in res if (s := _sigla(n, padrao))}
        if not siglas:
            return None, res
        ultima = max(siglas, key=romano)
        return ultima, {n: u for n, u in res.items() if _sigla(n, padrao) == ultima}


def ficheiro(cliente: Cliente, pagina: str, prefixo: str, com_sigla: bool = True) -> tuple[str | None, str]:
    """A sigla e o endereço do ficheiro JSON «prefixo + sigla + _json.txt» (ou «prefixo_json.txt»)."""
    sigla, res = ficheiros(cliente, pagina, re.escape(prefixo) + (r"(?P<leg>[IVXLC]+)" if com_sigla else "") + r"_json\.txt")
    return sigla, next(iter(res.values()))
