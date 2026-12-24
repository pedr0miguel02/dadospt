"""O que cada país paga para o orçamento da União Europeia e o que recebe dele, desde 2000.

Fonte: Comissão Europeia, «EU spending and revenue», um ficheiro com uma folha por ano, publicado uma vez por ano (em geral no
verão). De cada folha usam-se as linhas que lá estão: a despesa feita em cada país (total e por área), os recursos próprios que ele
entregou (direitos aduaneiros, IVA, rendimento nacional, plásticos) e o seu rendimento nacional bruto. Desde 2021 o ficheiro traz à
parte o que veio do NextGenerationEU, pago com dívida comum e não com as contribuições: aqui também fica à parte.

Saída: data/paises/orcamento-ue.json, em milhões de euros.
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timedelta, timezone

from .contratos import RAIZ
from .rede import Cliente

SAIDA = RAIZ / "data" / "paises" / "orcamento-ue.json"
PAGINA = "https://commission.europa.eu/strategy-and-policy/eu-budget/long-term-eu-budget/2021-2027/spending-and-revenue_en"
HORAS = 160
UE = ("AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "EL", "ES", "FI", "FR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK")
# As áreas do quadro financeiro de 2021-2027, pelo número da linha no ficheiro
AREAS = {"1.": "mercado", "2.": "coesao", "3.": "natureza", "4.": "migracao", "5.": "defesa", "6.": "mundo", "7.": "administracao", "S": "solidariedade", "O": "fora"}
RECURSOS = (
    ("alfandega", re.compile(r"^(customs duties|traditional own resources)", re.I)),
    ("iva", re.compile(r"^(own resources based on VAT|VAT-based own resource)", re.I)),
    ("rnb", re.compile(r"^(own resources based on GNI|GNI-based own resource)", re.I)),
    ("plastico", re.compile(r"^own resources based on plastic", re.I)),
)


def _num(v) -> float:
    if isinstance(v, (int, float)):
        return float(v)
    t = str(v or "").replace("\xa0", "").replace(" ", "")
    try:
        return float(t)
    except ValueError:
        return 0.0


def ler_folha(linhas: list[list], ano: int) -> dict[str, dict]:
    """{país: {recebe, paga, rnb, areas, recursos, ngeu}} de um ano."""
    cab: dict[int, str] = {}
    paises: dict[str, dict] = {c: {"areas": {}, "recursos": {}} for c in UE}
    parte = "despesa"
    fechada = False
    for linha in linhas:
        codigos = {i: str(v or "").strip(" *").replace("GR", "EL") for i, v in enumerate(linha)}
        if sum(c in UE for c in codigos.values()) >= 10:
            cab = {i: c for i, c in codigos.items() if c in UE}
            texto = " ".join(str(v or "") for v in linha[:4]).upper()
            parte = "ngeu" if "NEXTGENERATION" in texto else "receita" if "REVENUE" in texto else parte
            continue
        if not cab:
            continue
        textos = [str(v).strip() for v in linha[:min(cab)] if isinstance(v, str) and str(v).strip()]
        if not textos:
            continue
        valores = {c: _num(linha[i]) if i < len(linha) else 0.0 for i, c in cab.items()}
        alto = [t.upper() for t in textos]

        def por(chave: str, sub: str | None = None) -> None:
            for c, v in valores.items():  # noqa: B023
                if sub:
                    paises[c][chave][sub] = v
                else:
                    paises[c][chave] = v

        if any(t.startswith("TOTAL EXPENDITURE") for t in alto):
            por("recebe")
            fechada = True
        elif any(t.startswith("TOTAL NGEU") for t in alto):
            por("ngeu")
        elif any(t.startswith("TOTAL OWN RESOURCES") for t in alto):
            por("paga")
        elif any(t.startswith("GROSS NATIONAL INCOME") for t in alto) or (alto[0].startswith("GNI,") or alto[0].startswith("GNI (")):
            por("rnb")
        elif ano >= 2021 and not fechada and parte == "despesa" and textos[0] in AREAS:
            por("areas", AREAS[textos[0]])
        elif ano >= 2021 and fechada:
            for chave, regra in RECURSOS:
                if regra.match(textos[0]):
                    por("recursos", chave)
    return paises


def verificar(ano: int, p: dict[str, dict]) -> dict[str, dict]:
    fora = {}
    for c, v in p.items():
        if v.get("recebe") is None or v.get("paga") is None or not v.get("rnb") or v["paga"] <= 0:
            continue
        r = {"r": round(v["recebe"], 1), "p": round(v["paga"], 1), "y": round(v["rnb"], 1)}
        if ano >= 2021:
            soma = sum(v["areas"].values())
            if abs(soma - v["recebe"]) > max(1.0, 0.002 * v["recebe"]):
                raise ValueError(f"orçamento da UE, {ano}, {c}: as áreas somam {soma:.1f} e o total é {v['recebe']:.1f}")
            r["n"] = round(v.get("ngeu") or 0, 1)
            r["a"] = {k: round(x, 1) for k, x in v["areas"].items() if abs(x) >= 0.05}
            # O que falta para o total são as reduções das contribuições de alguns países (e quem as paga)
            rec = {k: round(x, 1) for k, x in v["recursos"].items()}
            rec["ajustes"] = round(v["paga"] - sum(v["recursos"].values()), 1)
            r["c"] = rec
        fora[c] = r
    # Antes de entrarem, os países não pagam: ficam sem valor
    if len(fora) < (27 if ano >= 2013 else 14):
        raise ValueError(f"orçamento da UE, {ano}: só {len(fora)} países")
    return fora


def ler(conteudo: bytes) -> dict[str, dict]:
    from .desemprego_registado import _xlsx

    folhas = _xlsx(conteudo, lambda n: bool(re.fullmatch(r"\s*20\d\d\s*", n)))
    anos = {}
    for nome, g in folhas.items():
        ano = int(nome.strip())
        linhas = g if isinstance(g, list) else g.linhas
        anos[ano] = verificar(ano, ler_folha(linhas, ano))
    if len(anos) < 20:
        raise ValueError(f"orçamento da UE: só {len(anos)} anos")
    return {str(a): anos[a] for a in sorted(anos)}


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    agora = datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("verificado") and agora - datetime.strptime(antigo["verificado"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc) < timedelta(hours=HORAS):
        print("Orçamento da UE: verificado há menos de uma semana.")
        return False
    cliente = cliente or Cliente(tempo_limite=90)
    pagina = cliente.obter(PAGINA).texto or ""
    ligacoes = [html.unescape(u) for u in re.findall(r'href="([^"]+spending_and_revenue[^"]*\.xlsx)"', pagina, re.I)]
    if not ligacoes:
        raise ValueError("orçamento da UE: a página já não tem o ficheiro")
    url = ligacoes[0] if ligacoes[0].startswith("https://") else f"https://commission.europa.eu{ligacoes[0]}"
    marca = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    if url == antigo.get("ficheiro") and not forcar:
        _gravar(SAIDA, {**antigo, "verificado": marca})
        print("Orçamento da UE: sem ficheiro novo.")
        return False
    anos = ler(cliente.obter(url, tamanho_maximo=32 * 1024 * 1024).conteudo or b"")
    if antigo.get("anos") and len(anos) < len(antigo["anos"]):
        raise ValueError(f"orçamento da UE: {len(anos)} anos, antes eram {len(antigo['anos'])}")
    _gravar(SAIDA, {"fonte": "Comissão Europeia, EU spending and revenue", "url": PAGINA, "ficheiro": url, "atualizado": marca, "verificado": marca, "anos": anos})
    print(f"Orçamento da UE: {len(anos)} anos, até {max(anos)}.")
    return True
