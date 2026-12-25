"""Creches e lares (página /creches-e-lares): lugares, utentes e taxas de cada concelho do continente.

Carta Social, do Ministério do Trabalho, Solidariedade e Segurança Social (DGCP): o painel público de dados, um relatório do Power BI
aberto a todos. As tabelas leem-se pelo mesmo pedido que o painel faz no navegador. Uma linha por concelho, ano e resposta social:
quantas há, lugares, utentes, taxa de cobertura (lugares por 100 pessoas da idade a que se destina) e taxa de utilização (utentes por
100 lugares). Sai um ano novo por ano, a meio do ano seguinte. Só abrange o continente.
Saída: data/temas/carta-social.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "carta-social.json"
PAINEL = "https://www.cartasocial.pt/dashboard"
# O relatório público que a página da Carta Social mostra e o endereço a que ele próprio pede os dados
CONSULTA = "https://wabi-west-europe-d-primary-api.analysis.windows.net/public/reports/querydata?synchronous=true"
RELATORIO, MODELO = "6b75ab0d-6acd-41ea-9a7f-49ff3f86832b", 3462277
CONCELHO = ["DDCC", "Concelho", "Ano", "Tipologia resposta", "Nº Respostas", "Capacidade", "Nº Utentes", "TX_COBERTURA_CC", "TX_UTILIZACAO_CC"]
REDE = ["Ano", "Tipologia resposta", "REDE", "Nº Respostas", "Capacidade", "Nº Utentes c/ acordo", "Nº Utentes"]
CONTINENTE = ["Ano", "Tipologia resposta", "Taxa de Cobertura média (%)", "Taxa de Utilização média (%)"]
TIPOS = {
    "Creche": "creche", "Educação pré-escolar": "pre", "CATL": "catl",
    "Estrutura Residencial para Pessoas Idosas (ERPI)": "lar", "Centro de Dia": "dia", "Serviço de Apoio Domiciliário (SAD)": "casa", "Centro de Convivío": "convivio", "Centro de Convívio": "convivio", "Centro de Noite": "noite",
}
# Os que têm taxa de cobertura por concelho
COM_TAXA = ("creche", "lar", "dia", "casa")


def pedido(tabela: str, colunas: list[str], maximo: int = 30_000) -> dict:
    escolha = [{"Column": {"Expression": {"SourceRef": {"Source": "t"}}, "Property": c}, "Name": f"t.{c}"} for c in colunas]
    comando = {
        "Query": {"Version": 2, "From": [{"Name": "t", "Entity": tabela, "Type": 0}], "Select": escolha},
        "Binding": {"Primary": {"Groupings": [{"Projections": list(range(len(colunas)))}]}, "DataReduction": {"DataVolume": 6, "Primary": {"Window": {"Count": maximo}}}, "Version": 1},
    }
    return {"version": "1.0.0", "queries": [{"Query": {"Commands": [{"SemanticQueryDataShapeCommand": comando}]}, "QueryId": ""}], "cancelQueries": [], "modelId": MODELO}


def linhas(resposta: dict) -> list[list]:
    """Abre a resposta do Power BI: cada linha só traz o que muda em relação à anterior (R), os vazios (Ø) e índices para listas de textos."""
    dados = resposta["results"][0]["result"]["data"]
    if "DS" not in dados.get("dsr", {}):
        raise ValueError(f"Carta Social: {str(dados)[:200]}")
    ds = dados["dsr"]["DS"][0]
    if not ds.get("IC", False):
        raise ValueError("Carta Social: a tabela veio incompleta")
    textos, saida, antes, forma = ds.get("ValueDicts", {}), [], [], []
    for x in ds["PH"][0]["DM0"]:
        forma = x.get("S", forma)
        novos, repete, vazio, linha = iter(x.get("C", [])), x.get("R", 0), x.get("Ø", 0), []
        for i, s in enumerate(forma):
            if repete >> i & 1:
                linha.append(antes[i])
            elif vazio >> i & 1:
                linha.append(None)
            else:
                v = next(novos)
                linha.append(textos[s["DN"]][v] if "DN" in s and isinstance(v, int) else v)
        antes = linha
        saida.append(linha)
    return saida


def ler(http: Cliente, tabela: str, colunas: list[str]) -> list[list]:
    r = http.obter(CONSULTA, cabecalhos={"X-PowerBI-ResourceKey": RELATORIO}, corpo_json=pedido(tabela, colunas), tamanho_maximo=20_000_000)
    return linhas(json.loads(r.texto))


def taxa(v: object) -> float | None:
    return None if v is None else round(float(v), 1)  # type: ignore[arg-type]


def montar(por_concelho: list[list], redes: list[list], continente: list[list]) -> dict:
    anos = sorted({int(r[2]) for r in por_concelho})
    nomes, valores = {}, {}
    for cod, nome, ano, tipo, n, cap, ut, cob, uso in por_concelho:
        t = TIPOS.get(tipo)
        if not t:
            continue
        c = cod.replace("-", "")
        nomes[c] = nome
        # Fora das quatro principais só interessa o ano mais recente
        if t not in COM_TAXA and int(ano) != anos[-1]:
            continue
        linha = [n or 0, cap or 0, ut or 0, *([taxa(cob) or 0, taxa(uso) or 0] if t in COM_TAXA else [])]
        serie = valores.setdefault(c, {}).setdefault(t, [None] * len(anos) if t in COM_TAXA else [])
        if t in COM_TAXA:
            serie[anos.index(int(ano))] = linha
        else:
            serie.extend(linha)
    rede: dict[str, list] = {}
    for ano, tipo, qual, n, cap, acordo, ut in redes:
        t = TIPOS.get(tipo)
        if t and int(ano) in anos:
            linha = rede.setdefault(t, [None] * len(anos))
            r = linha[anos.index(int(ano))] or {}
            r[{"Total": "total", "Rede privada-lucrativa": "lucrativa", "Rede solidária e pública": "solidaria"}[qual]] = [n or 0, cap or 0, ut or 0, acordo or 0]
            linha[anos.index(int(ano))] = r
    pais: dict[str, list] = {}
    for ano, tipo, cob, uso in continente:
        t = TIPOS.get(tipo)
        if t and int(ano) in anos:
            pais.setdefault(t, [None] * len(anos))[anos.index(int(ano))] = [taxa(cob), taxa(uso)]
    return {"anos": anos, "nomes": nomes, "sem_taxa": taxas_erradas(anos, valores, rede, pais), "concelhos": valores, "redes": rede, "continente": pais}


def taxas_erradas(anos: list[int], valores: dict, rede: dict, pais: dict) -> dict[str, list[int]]:
    """Os anos em que a taxa de cobertura dos concelhos não bate certo com a do continente: saem dos concelhos e ficam anotados.

    De cada taxa tira-se a população que lhe serviu de base (lugares ÷ taxa); a soma dos concelhos tem de dar a do continente. Nos lares, em
    2023, o painel dá quase o dobro da população certa."""
    fora: dict[str, list[int]] = {}
    for t in COM_TAXA:
        for k, ano in enumerate(anos):
            linhas_ano = [c[t][k] for c in valores.values() if c.get(t) and c[t][k]]
            soma = sum(x[1] / x[3] * 100 for x in linhas_ano if x[3])
            certa = rede[t][k]["total"][1] / pais[t][k][0] * 100
            if not 0.9 < soma / certa < 1.1:
                fora.setdefault(t, []).append(ano)
                for x in linhas_ano:
                    x[3] = None
    return fora


def conferir(d: dict) -> None:
    if len(d["concelhos"]) != 278 or d["anos"][0] != 2010 or len(d["anos"]) < 7:
        raise ValueError(f"Carta Social: {len(d['concelhos'])} concelhos, anos {d['anos']}")
    for t in COM_TAXA:
        for k, ano in enumerate(d["anos"]):
            soma = [sum(c[t][k][i] for c in d["concelhos"].values()) for i in range(3)]
            if soma != d["redes"][t][k]["total"][:3]:
                raise ValueError(f"Carta Social: os concelhos não somam o total de {t} em {ano}")
            if not 0 < d["continente"][t][k][0] < 100 or not 30 < d["continente"][t][k][1] <= 110:
                raise ValueError(f"Carta Social: taxa fora do normal em {t}, {ano}")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.strptime(antes["lido"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=15):
        return False
    http = http or Cliente(tempo_limite=120)
    d = montar(
        ler(http, "CRIANÇAS JOVENS_CONCELHO_SÉRIE (2)", CONCELHO) + ler(http, "PESSOAS IDOSAS_CONCELHO_SÉRIE (2)", CONCELHO),
        ler(http, "CRIANÇAS E JOVENS_REDE_SÉRIE (2)", REDE) + ler(http, "PESSOAS IDOSAS_REDE_SÉRIE (2)", REDE),
        ler(http, "TX COBERTURA & UTIL_CONTINENTE (2)", CONTINENTE),
    )
    conferir(d)
    novo = {"lido": agora.strftime("%Y-%m-%dT%H:%MZ"), "fonte": "Carta Social, Ministério do Trabalho, Solidariedade e Segurança Social", "url": PAINEL, **d}
    SAIDA.write_text(json.dumps(novo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return {k: v for k, v in novo.items() if k != "lido"} != {k: v for k, v in antes.items() if k != "lido"}
