"""As taxas fixadas na lei que os simuladores usam, lidas do Portal das Finanças em todas as recolhas.

- IMT: o artigo 17.º do Código do IMT (os escalões e as taxas da habitação própria e permanente, da
  habitação própria e permanente de jovens, da outra habitação, dos prédios rústicos e dos outros
  prédios urbanos, e a taxa dos não residentes).
- Imposto do selo: as verbas 1.1 (compra de imóveis), 17.1 (crédito), 17.2 (crédito aos
  consumidores) e 17.3 (juros e comissões) da Tabela Geral do Imposto do Selo.

Assim, quando um Orçamento do Estado muda os escalões, o site muda com ele, sem nada à mão. Se a
página mudar de forma e a leitura deixar de bater certo com as verificações, a recolha falha e fica
a versão anterior.

Fonte: Autoridade Tributária e Aduaneira, Portal das Finanças (os códigos tributários). O Portal das
Finanças permite reproduzir a informação citando a fonte, para fins não comerciais.

Saída: data/imi/taxas-legais.json.
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "imi" / "taxas-legais.json"
URL_CIMT = "https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/CIMT/Pages/cimt17.aspx"
URL_TGIS = "https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/selo/pages/ccod-selo-tabgiselo.aspx"

NUM = r"\d{1,3}(?:[  .]\d{3})+|\d+"


def texto(pagina: str) -> str:
    """O texto da página, sem etiquetas nem espaços repetidos."""
    sem_scripts = re.sub(r"<(script|style)\b.*?</\1>", " ", pagina, flags=re.S | re.I)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", sem_scripts))).strip()


def _valor(s: str) -> int:
    return int(re.sub(r"[^\d]", "", s))


def _taxa(s: str) -> float:
    return float(s.replace(",", "."))


def escaloes(trecho: str) -> list[dict]:
    """[{ate: limite superior ou None, taxa: %, unica: bool}] de uma tabela do artigo 17.º."""
    out = []
    padrao = re.compile(
        rf"(?:Até\s+(?P<ate>{NUM})|De mais de\s+(?:{NUM})\s+e até\s+(?P<ate2>{NUM})|Superior a\s+(?P<sup>{NUM}))"
        r"\s*(?:\([a-z]\)\s*)?(?P<taxa>\d+(?:,\d+)?)\s*(?P<unica>\(taxa única\))?"
    )
    for m in padrao.finditer(trecho):
        ate = m.group("ate") or m.group("ate2")
        out.append({"ate": _valor(ate) if ate else None, "taxa": _taxa(m.group("taxa")), "unica": bool(m.group("unica"))})
    return out


def ler_cimt(t: str) -> dict:
    """As tabelas e as taxas do artigo 17.º do Código do IMT."""
    i = t.find("Artigo 17")
    if i < 0:
        raise ValueError("CIMT: artigo 17.º não encontrado")
    t = t[i:]
    ia, ib, ic = t.find("a) Aquisição"), t.find("b) Aquisição"), t.find("c) Aquisição")
    id_ = t.find("d) ", ic)
    if min(ia, ib, ic, id_) < 0:
        raise ValueError("CIMT: alíneas a) a d) não encontradas")
    tabelas = {"hpp": escaloes(t[ia:ib]), "hpp_jovem": escaloes(t[ib:ic]), "habitacao": escaloes(t[ic:id_])}
    m_rust = re.search(r"d\)\s*Aquisição de prédios rústicos\s*[-–:]?\s*(\d+(?:,\d+)?)\s*%", t)
    m_outros = re.search(r"e\)\s*Aquisição de outros prédios urbanos e outras aquisições onerosas\s*[-–:]?\s*(\d+(?:,\d+)?)\s*%", t)
    m_nr = re.search(r"sempre de\s*(\d+(?:,\d+)?)\s*%\s*na aquisição de prédio urbano[^.]{0,400}?não residente", t)
    if not (m_rust and m_outros):
        raise ValueError("CIMT: taxas dos prédios rústicos e dos outros urbanos não encontradas")
    out = {**tabelas, "rusticos": _taxa(m_rust.group(1)), "outros_urbanos": _taxa(m_outros.group(1))}
    if m_nr:
        out["nao_residentes"] = _taxa(m_nr.group(1))
    verificar_imt(out)
    return out


def verificar_imt(d: dict) -> None:
    """A leitura tem de fazer sentido: escalões a subir, taxas plausíveis, a tabela dos jovens a começar no 4.º escalão."""
    for nome in ("hpp", "hpp_jovem", "habitacao"):
        e = d[nome]
        if len(e) < 3 or e[-1]["ate"] is not None or any(x["ate"] is None for x in e[:-1]):
            raise ValueError(f"CIMT: tabela {nome} incompleta ({e})")
        limites = [x["ate"] for x in e[:-1]]
        if limites != sorted(limites) or not all(0 <= x["taxa"] <= 15 for x in e):
            raise ValueError(f"CIMT: tabela {nome} com valores estranhos ({e})")
    if len(d["hpp"]) != 7 or len(d["habitacao"]) != 7:
        raise ValueError("CIMT: as tabelas da habitação deviam ter sete escalões")
    if d["hpp_jovem"][0]["ate"] != d["hpp"][3]["ate"] or d["hpp_jovem"][0]["taxa"] != 0:
        raise ValueError("CIMT: a tabela dos jovens devia acabar a isenção no 4.º escalão")
    if not (0 < d["rusticos"] < 15 and 0 < d["outros_urbanos"] < 15):
        raise ValueError("CIMT: taxas dos rústicos ou dos outros urbanos estranhas")


def ler_tgis(t: str) -> dict:
    """As verbas da Tabela Geral do Imposto do Selo que os simuladores usam (em %)."""
    def verba(codigo: str, depois: str = "") -> float:
        m = re.search(rf"(?<![\d.]){re.escape(codigo)}\s+{depois}[^%]{{0,700}}?(\d+(?:[,.]\d+)?)\s*%", t)
        if not m:
            raise ValueError(f"TGIS: verba {codigo} não encontrada")
        return _taxa(m.group(1))
    out = {
        "aquisicao_imoveis": verba("1.1", "Aquisição onerosa"),
        "credito": {"mes": verba("17.1.1"), "ano": verba("17.1.2"), "cinco_anos": verba("17.1.3")},
        "credito_consumo": {"mes": verba("17.2.1"), "ano": verba("17.2.2"), "cinco_anos": verba("17.2.3")},
        "juros": verba("17.3.1"),
        "comissoes": verba("17.3.4"),
    }
    plausivel = [
        0 < out["aquisicao_imoveis"] < 5,
        0 < out["credito"]["mes"] < 1 and 0 < out["credito"]["ano"] < 5 and 0 < out["credito"]["cinco_anos"] < 5,
        0 < out["credito_consumo"]["mes"] < 1 and 0 < out["credito_consumo"]["ano"] < 10,
        0 < out["juros"] < 20 and 0 < out["comissoes"] < 20,
    ]
    if not all(plausivel):
        raise ValueError(f"TGIS: taxas estranhas ({out})")
    return out


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=60)
    imt = ler_cimt(texto(cliente.obter(URL_CIMT).texto))
    selo = ler_tgis(texto(cliente.obter(URL_TGIS).texto))
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    mudou = antigo.get("imt") != imt or antigo.get("selo") != selo
    _gravar(SAIDA, {
        "imt": imt,
        "selo": selo,
        "fontes": {"imt": URL_CIMT, "selo": URL_TGIS},
        "fonte": "Autoridade Tributária e Aduaneira, Portal das Finanças",
        "atualizado": agora if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "lido": agora,
    })
    print(f"Taxas legais: IMT ({len(imt['hpp'])} escalões) e imposto do selo{' (mudaram)' if mudou else ''}.")
    return mudou
