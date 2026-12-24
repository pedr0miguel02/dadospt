"""As taxas de juro diretoras do BCE já decididas mas ainda não em vigor, para a página Taxa de juro do BCE.

O BCE decide as taxas numa reunião e elas só mudam uns dias depois (normalmente na quarta-feira seguinte). A série
diária do BCE (FM.D…DFR) só tem o valor novo a partir do dia em que entra em vigor; até lá, o quadro oficial das
taxas diretoras já mostra a linha nova, «with effect from» essa data. A recolha lê esse quadro e guarda as linhas
com data de entrada em vigor depois de hoje (em Lisboa), com a data e a ligação do comunicado «Monetary policy
decisions» que as anunciou, lida no canal RSS de comunicados do BCE (se já não estiver no canal, fica a que foi
guardada antes, ou nenhuma).

Se o quadro não tiver a forma esperada, a recolha falha e fica o ficheiro anterior. O site só mostra uma linha
enquanto a data de entrada em vigor for depois do último dia da série diária: quando o BCE publica o valor novo
na série, a nota desaparece sozinha.

Fonte: Banco Central Europeu (reutilização livre, com indicação da fonte). Saída: data/bce/taxas-anunciadas.json.
"""

from __future__ import annotations

import html
import json
import re
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta
from email.utils import parsedate_to_datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "bce" / "taxas-anunciadas.json"
URL_TAXAS = "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html"
URL_RSS = "https://www.ecb.europa.eu/rss/press.html"
LISBOA = ZoneInfo("Europe/Lisbon")
MESES = {"jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6, "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12}
# Um comunicado só conta para uma linha se a entrada em vigor for até 21 dias depois dele
DIAS_MAX = 21


def _texto(celula: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", celula))).strip()


def _taxa(t: str) -> float | None:
    t = t.replace("\u2212", "-").strip()
    if t in {"", "-", "–"}:
        return None
    v = float(t)
    if not -2 <= v <= 20:
        raise ValueError(f"taxa fora do intervalo: {t}")
    return v


def tabela(pagina: str) -> list[dict]:
    """As linhas do quadro das taxas diretoras: [{efeito, deposito, refinanciamento, cedencia}], da mais recente."""
    corpo = re.search(r"<tbody>(.*?)</tbody>", pagina, re.S)
    if not corpo:
        raise ValueError("quadro das taxas sem <tbody>")
    linhas = []
    ano_anterior = ""
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", corpo.group(1), re.S):
        tds = [_texto(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(tds) != 6:
            continue
        ano, dia_mes, dep, fixa, minima, ced = tds
        # O ano só vem na primeira linha de cada ano; a data pode ter o número de uma nota («18 Sep. 5»)
        ano = ano or ano_anterior
        ano_anterior = ano
        m = re.fullmatch(r"(\d{1,2}) ([A-Za-z]{3})\.?(?: \d{1,2})?", dia_mes)
        if not (re.fullmatch(r"\d{4}", ano) and m and m.group(2).lower() in MESES):
            raise ValueError(f"linha inesperada no quadro: {tds}")
        refin = _taxa(fixa)
        linhas.append({
            "efeito": date(int(ano), MESES[m.group(2).lower()], int(m.group(1))).isoformat(),
            "deposito": _taxa(dep),
            "refinanciamento": refin if refin is not None else _taxa(minima),
            "cedencia": _taxa(ced),
        })
    if len(linhas) < 20 or any(a["efeito"] < b["efeito"] for a, b in zip(linhas, linhas[1:])):
        raise ValueError(f"quadro das taxas com {len(linhas)} linhas ou fora de ordem")
    return linhas


def decisoes(xml: str) -> list[tuple[str, str]]:
    """Os comunicados «Monetary policy decisions» do canal RSS: [(dia em Lisboa, ligação)]."""
    out = []
    for item in ET.fromstring(xml).iter("item"):
        if (item.findtext("title") or "").strip().lower() != "monetary policy decisions":
            continue
        quando = parsedate_to_datetime(item.findtext("pubDate") or "").astimezone(LISBOA).date().isoformat()
        ligacao = re.sub(r"(?<!:)//+", "/", (item.findtext("link") or "").strip())
        out.append((quando, ligacao))
    return out


def anunciadas(linhas: list[dict], comunicados: list[tuple[str, str]], hoje: str, antes: list[dict]) -> list[dict]:
    """As linhas que ainda não estão em vigor, cada uma com o comunicado que a anunciou (se se souber)."""
    guardadas = {a["efeito"]: a for a in antes}
    out = []
    for linha in sorted((x for x in linhas if x["efeito"] > hoje), key=lambda x: x["efeito"]):
        efeito = date.fromisoformat(linha["efeito"])
        candidatos = [c for c in comunicados if efeito - timedelta(days=DIAS_MAX) <= date.fromisoformat(c[0]) < efeito]
        if candidatos:
            decisao, comunicado = max(candidatos)
        else:
            g = guardadas.get(linha["efeito"], {})
            decisao, comunicado = g.get("decisao"), g.get("comunicado")
        out.append({**linha, "decisao": decisao, "comunicado": comunicado})
    return out


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    """Atualiza data/bce/taxas-anunciadas.json. Devolve True se o ficheiro mudou."""
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=60)
    hoje = (agora or datetime.now(LISBOA)).astimezone(LISBOA).date().isoformat()
    linhas = tabela(cliente.obter(URL_TAXAS).texto)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {"anunciadas": []}
    comunicados: list[tuple[str, str]] = []
    if any(x["efeito"] > hoje for x in linhas):
        try:
            comunicados = decisoes(cliente.obter(URL_RSS).texto)
        except Exception as e:  # noqa: BLE001 — sem o canal, fica a data guardada (ou nenhuma)
            print(f"::warning::Taxas do BCE: o canal de comunicados não respondeu ({str(e)[:120]}).")
    dados = {"fonte": URL_TAXAS, "anunciadas": anunciadas(linhas, comunicados, hoje, antes.get("anunciadas", []))}
    mudou = dados != antes
    if mudou:
        _gravar(SAIDA, dados)
    a = dados["anunciadas"]
    print(f"Taxas do BCE: {'; '.join(f'{x['deposito']} % a partir de {x['efeito']} (decisão de {x['decisao']})' for x in a) if a else 'nenhuma mudança anunciada por entrar em vigor'}.")
    return mudou
