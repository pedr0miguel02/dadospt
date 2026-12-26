"""Os alertas alimentares que envolvem Portugal (página /alertas-alimentares).

Comissão Europeia, RASFF Window: o portal público do Sistema de Alerta Rápido para os Géneros Alimentícios e Alimentos para Animais. Cada
notificação tem a data, o produto (texto livre, em inglês), a categoria, a classificação, o risco, o país que a fez e os países de origem. O perigo e os
países a que o produto chegou só se podem ler pelos filtros da pesquisa: pede-se a lista de cada um.
Guardam-se as notificações de produtos distribuídos em Portugal, com origem em Portugal ou feitas por Portugal, e, para toda a União, o número de
cada mês. Os contactos das autoridades não se leem nem se guardam.
Saída: data/temas/alertas-alimentares.json.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "alertas-alimentares.json"
API = "https://webgate.ec.europa.eu/rasff-window/backend/public/"
PESQUISA = API + "notification/search/consolidated/"
PT_PAIS, PT_ORGANIZACAO = 5029, 27
# Os três papéis de Portugal: 1 distribuído em Portugal, 2 com origem em Portugal, 4 notificado por Portugal
PAPEIS = {1: {"distributionCountry": [PT_PAIS]}, 2: {"originCountry": [PT_PAIS]}, 4: {"notifyingCountry": [PT_ORGANIZACAO]}}
INICIO = date(2020, 1, 1)
# As classificações e os riscos da fonte
CLASSES = {306: "alerta", 303: "seguimento", 304: "atencao", 305: "fronteira", 302: "noticia", 301: "incumprimento"}
RISCOS = {18761: "grave", 20060: "potencialmente grave", 20042: "potencial", 18762: "nao grave", 18763: "nenhum"}
JANELA = 120  # dias que se voltam a ler: uma notificação pode ganhar países de distribuição semanas depois


def pedir(http: Cliente, pagina: int = 1, por: int = 100, **filtros) -> dict:
    corpo = {"parameters": {"pageNumber": pagina, "itemsPerPage": por}, "notificationReference": None, "subject": None, **filtros}
    return json.loads(http.obter(PESQUISA, corpo_json=corpo, tamanho_maximo=10_000_000).texto)


def todas(http: Cliente, desde: date, **filtros) -> list[dict]:
    lista, pagina = [], 1
    while True:
        r = pedir(http, pagina, ecValidDateFrom=desde.strftime("%d-%m-%Y 00:00:00"), **filtros)
        lista += r["notifications"]
        if pagina >= r["totalPages"] or not r["notifications"]:
            return lista
        pagina += 1


def linha(n: dict) -> dict:
    """Só o que a página mostra."""
    d = datetime.strptime(n["ecValidationDate"][:10], "%d-%m-%Y").date().isoformat()
    return {
        "id": n["notifId"], "ref": n["reference"], "d": d, "s": " ".join((n.get("subject") or "").split()), "cat": (n.get("productCategory") or {}).get("id"),
        "tipo": (n.get("productType") or {}).get("id"), "cl": CLASSES.get((n.get("notificationClassification") or {}).get("id"), "outra"), "r": RISCOS.get((n.get("riskDecision") or {}).get("id"), ""),
        "de": [o["isoCode"] for o in n.get("originCountries") or [] if o.get("isoCode")], "por": (n.get("notifyingCountry") or {}).get("isoCode") or "",
    }


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(hours=5):
        return False
    http = http or Cliente(tempo_limite=60)
    hoje = agora.date()
    desde = INICIO if forcar or not antes else hoje - timedelta(days=JANELA)
    tudo: dict[int, dict] = {n["id"]: n for n in antes.get("notificacoes", []) if n["d"] < desde.isoformat()}

    perigos = {x["id"]: x["description"] for x in json.loads(http.obter(API + "analyticalFinding/list/").texto)["analyticalFindings"]}
    outros = {x["id"]: x["description"] for x in json.loads(http.obter(API + "nonAnalyticalFinding/list/").texto)["nonAnalyticalFindings"]}
    for papel, filtro in PAPEIS.items():
        for n in todas(http, desde, **filtro):
            x = tudo.setdefault(n["notifId"], linha(n))
            x["pt"] = x.get("pt", 0) | papel
        for campo, lista in (("analyticalFinding", perigos), ("nonAnalyticalFinding", outros)):
            for codigo in lista:
                for n in todas(http, desde, **filtro, **{campo: [codigo]}):
                    x = tudo.get(n["notifId"])
                    if x and codigo not in x.setdefault("p", []):
                        x["p"].append(codigo)
    pt = sorted(tudo.values(), key=lambda x: (x["d"], x["ref"]), reverse=True)

    # Toda a União: quantas em cada mês
    meses = dict(zip(antes.get("ue", {}).get("meses", []), antes.get("ue", {}).get("numero", []), strict=True))
    a, m = INICIO.year, INICIO.month
    while (a, m) <= (hoje.year, hoje.month):
        k, seguinte = f"{a}-{m:02d}", date(a + m // 12, m % 12 + 1, 1)
        if k not in meses or seguinte > hoje - timedelta(days=JANELA):
            r = pedir(http, 1, 1, ecValidDateFrom=f"01-{m:02d}-{a} 00:00:00", ecValidDateTo=(seguinte - timedelta(days=1)).strftime("%d-%m-%Y 23:59:59"))
            meses[k] = r["totalElements"]
        a, m = seguinte.year, seguinte.month

    d = {
        "lido": agora.strftime("%Y-%m-%dT%H:%MZ"), "fonte": "Comissão Europeia, RASFF Window", "url": "https://webgate.ec.europa.eu/rasff-window/screen/search",
        "ue": {"meses": sorted(meses), "numero": [meses[k] for k in sorted(meses)]}, "notificacoes": pt,
    }
    if len(pt) < 1200 or sum(1 for x in pt if x["pt"] & 1) < 1000 or min(d["ue"]["numero"][:-1]) < 100:
        raise ValueError(f"RASFF: só {len(pt)} notificações que envolvem Portugal")
    mudou = {k: v for k, v in d.items() if k != "lido"} != {k: v for k, v in antes.items() if k != "lido"}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return mudou
