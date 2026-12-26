"""As empresas que se criam e as que encerram (página /empresas).

- INE, com os registos do Ministério da Justiça (DGPJ): sociedades e outras pessoas coletivas constituídas (0012244) e dissolvidas (0012245) em cada mês
  desde janeiro de 2023, no país por atividade e em cada concelho; insolvências decretadas de pessoas coletivas em cada trimestre (0012772).
  Os anos de 2008 a 2022 vêm das séries nacionais que o site já recolhe (pt.empresas.*).
- Eurostat, demografia das empresas (bd_size): a parte das empresas criadas num ano que continua ativa 1 a 5 anos depois, por atividade e por país.
  Aqui contam também os empresários em nome individual e os trabalhadores independentes, que não entram nos registos da Justiça.
Saída: data/temas/empresas.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, municipio, numero
from .lixo import ler_eurostat
from .rede import Cliente
from .turismo import mes

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "empresas.json"
SERIES = RAIZ / "data" / "series"
CONSTITUIDAS, DISSOLVIDAS, INSOLVENCIAS = "0012244", "0012245", "0012772"
# As secções da CAE, com nomes curtos
SECCOES = {
    "A": "Agricultura, floresta e pesca", "B": "Indústrias extrativas", "C": "Indústria", "D": "Eletricidade e gás", "E": "Água, saneamento e resíduos", "F": "Construção", "G": "Comércio e reparação de veículos",
    "H": "Transportes e armazenagem", "I": "Alojamento e restauração", "J": "Informação e comunicação", "K": "Atividades financeiras e seguros", "L": "Atividades imobiliárias",
    "M": "Consultoria, ciência e atividades técnicas", "N": "Serviços administrativos e de apoio", "O": "Administração pública", "P": "Educação", "Q": "Saúde e apoio social", "R": "Artes, desporto e recreio", "S": "Outros serviços",
}
TOTAL_UE = "B-S_X_O_S94"
UE = ("EU27_2020", "BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE")
IDADES = ("Y1", "Y2", "Y3", "Y4", "Y5")


def _n(r: dict) -> int | None:
    v = numero(r)
    return None if v is None else int(v)


def trimestre(p: str) -> str:
    """«3.º Trimestre de 2026» → «2026-T3»."""
    return f"{p[-4:]}-T{p[0]}"


def historico(serie: str, ate: str) -> dict[str, int]:
    """Os meses anteriores a `ate`, das séries nacionais que o site já tem."""
    d = json.loads((SERIES / f"{serie}.json").read_text(encoding="utf-8"))
    return {o["periodo"]: int(o["valor"]) for o in d["observacoes"] if o["valor"] is not None and o["periodo"] < ate}


def _ler_mes(ine: INE, periodo: str) -> dict[str, tuple[list[dict], list[dict]]]:
    """As linhas de um mês, das constituições e das dissoluções: os concelhos (todas as atividades) e o país por atividade."""
    return {nome: (next(iter(ine.ler(c, dims={"Dim1": periodo, "Dim3": "TOT"}).values())), next(iter(ine.ler(c, dims={"Dim1": periodo, "Dim2": "PT"}).values()))) for nome, c in (("constituidas", CONSTITUIDAS), ("dissolvidas", DISSOLVIDAS))}


def registos(ine: INE, antes: dict, falhas: list[str] | None = None) -> dict:
    """Os meses que faltam leem-se um a um (o quadro inteiro é grande demais para o INE responder); os últimos quatro leem-se sempre, por poderem ser revistos.
    Se o INE não responder num mês já guardado, ficam os valores guardados; num mês novo, os dados param no mês anterior e tenta-se na recolha seguinte."""
    falhas = [] if falhas is None else falhas
    periodos = {mes(n): c for c, n in ine.periodos(CONSTITUIDAS).items()}
    meses = sorted(periodos)
    guardados = {m: i for i, m in enumerate(antes.get("mesesConcelhos", []))}
    lidos: dict[str, dict] = {}
    for m in list(meses):
        if m in guardados and m not in meses[-4:]:
            continue
        try:
            lidos[m] = _ler_mes(ine, periodos[m])
        except Exception as e:  # noqa: BLE001 (qualquer falha do INE tem o mesmo tratamento)
            if not guardados:
                raise
            falhas.append(f"{m}: {e}")
            if m not in guardados:
                meses = meses[: meses.index(m)]
                break
    velhos = {s["id"]: s for s in antes.get("setores", [])}
    nacional: dict[str, dict[str, int]] = {}
    terras: dict[str, list[list[int]]] = {}
    areas: dict[str, dict[str, list[int]]] = {}
    for i, (nome, serie) in enumerate((("constituidas", "pt.empresas.constituicoes.nuts2013"), ("dissolvidas", "pt.empresas.dissolucoes.nuts2013"))):
        nacional[nome] = historico(serie, meses[0])
        for j, m in enumerate(meses):
            if m in lidos:
                total, pais = lidos[m][nome]
                nacional[nome][m] = next(_n(r) or 0 for r in total if r["geocod"] == "PT")
                por = {municipio(r): _n(r) or 0 for r in total if municipio(r)}
                setor = {r["dim_3"]: _n(r) or 0 for r in pais if r["dim_3"] in SECCOES}
            else:
                g = guardados[m]
                nacional[nome][m] = antes[nome][antes["meses"].index(m)]
                por = {c: x[i][g] for c, x in antes["concelhos"].items()}
                setor = {k: x[nome][g] for k, x in velhos.items()}
            for c, v in por.items():
                terras.setdefault(c, [[0] * len(meses), [0] * len(meses)])[i][j] = v
            for k, v in setor.items():
                areas.setdefault(k, {"constituidas": [0] * len(meses), "dissolvidas": [0] * len(meses)})[nome][j] = v
    todos = sorted(set(nacional["constituidas"]) & set(nacional["dissolvidas"]))
    return {
        "meses": todos, "constituidas": [nacional["constituidas"][m] for m in todos], "dissolvidas": [nacional["dissolvidas"][m] for m in todos], "mesesConcelhos": meses,
        "concelhos": dict(sorted(terras.items())), "setores": [{"id": k, "nome": SECCOES[k], **areas[k]} for k in SECCOES if k in areas],
    }


def insolvencias(ine: INE) -> dict:
    d = {trimestre(p): l for p, l in ine.ler(INSOLVENCIAS).items()}
    ts = sorted(d)
    antigos = historico("pt.empresas.insolvencias.nuts2013", ts[0].replace("T", "Q"))
    novos = {t: next(_n(r) for r in d[t] if r["geocod"] == "PT" and r["dim_3"] in ("T", "TOT")) for t in ts}
    tudo = {**{k.replace("Q", "T"): v for k, v in antigos.items()}, **novos}
    por = {k: sum(_n(r) or 0 for t in ts[-4:] for r in d[t] if r["geocod"] == "PT" and r["dim_3"] == k) for k in SECCOES}
    return {"trimestres": sorted(tudo), "numero": [tudo[t] for t in sorted(tudo)], "setores": {k: v for k, v in por.items() if v}}


def sobrevivencia(http: Cliente) -> dict:
    """De cada 100 empresas criadas num ano, quantas estavam ativas 1, 2, 3… anos depois. Segue-se a mesma geração, do ano em que nasceu ao último publicado."""
    q = {"indic_sbs": "ENT_SRVLR_BRTH_PC", "sizeclas": "TOTAL", "age": list(IDADES)}
    pt, o = ler_eurostat(http, "bd_size", geo="PT", nace_r2=[TOTAL_UE, *[s for s in SECCOES if s not in "AOS"], "C10-C12", "G47", "I55", "I56", "J62", "M69", "Q86", "S96"], **q)
    ix = {k: i for i, k in enumerate(("freq", "age", "sizeclas", "indic_sbs", "nace_r2", "geo", "unit", "time")) if k in o}
    pos = {k: i for i, k in enumerate(o)}
    ultimo = max(int(k[pos["time"]]) for k in pt)

    def geracao(v: dict, ano: int, **onde: str) -> list[float | None]:
        """A geração nascida em `ano`: idade 1 no ano seguinte, e assim por diante."""
        saida = []
        for i, idade in enumerate(IDADES):
            if ano + i + 1 > ultimo:
                break
            saida.append(next((x for k, x in v.items() if k[pos["age"]] == idade and k[pos["time"]] == str(ano + i + 1) and all(k[pos[a]] == b for a, b in onde.items())), None))
        return saida

    assert ix
    # A geração mais antiga com todas as idades publicadas até hoje, no máximo cinco anos
    ano = next(a for a in range(ultimo - 5, ultimo) if all(x is not None for x in geracao(pt, a, nace_r2=TOTAL_UE)))
    por = {s: geracao(pt, ano, nace_r2=s) for s in o["nace_r2"]}
    ue, ou = ler_eurostat(http, "bd_size", geo=list(UE), nace_r2=TOTAL_UE, **q)
    pos_ue = {k: i for i, k in enumerate(ou)}
    paises = {}
    for g in ou["geo"]:
        idade = ultimo - ano
        x = next((v for k, v in ue.items() if k[pos_ue["geo"]] == g and k[pos_ue["age"]] == f"Y{idade}" and k[pos_ue["time"]] == str(ultimo)), None)
        if x is not None:
            paises[g] = x
    n, on = ler_eurostat(http, "bd_size", geo="PT", nace_r2=TOTAL_UE, sizeclas="TOTAL", age="TOTAL", indic_sbs=["ENT_NR", "ENT_BRTH_NR", "ENT_DTH_NR"])
    pn = {k: i for i, k in enumerate(on)}
    contas = {i: {k[pn["time"]]: int(v) for k, v in n.items() if k[pn["indic_sbs"]] == i} for i in ("ENT_NR", "ENT_BRTH_NR", "ENT_DTH_NR")}
    return {"nascidas": ano, "ultimo": ultimo, "setores": {s: v for s, v in por.items() if all(x is not None for x in v)}, "paises": paises, "ativas": contas["ENT_NR"], "criadas": contas["ENT_BRTH_NR"], "encerradas": contas["ENT_DTH_NR"]}


def conferir(d: dict) -> None:
    r = d["registos"]
    if len(r["concelhos"]) != 308 or len(r["meses"]) < 200 or not 1000 < r["constituidas"][-1] < 12000:
        raise ValueError(f"Empresas: {len(r['concelhos'])} concelhos, {len(r['meses'])} meses")
    # Os concelhos somam o país (há registos sem concelho atribuído: até 2 %)
    ultimos = r["mesesConcelhos"][-12:]
    for i, k in enumerate(("constituidas", "dissolvidas")):
        soma, pais = sum(sum(c[i][-12:]) for c in r["concelhos"].values()), sum(v for m, v in zip(r["meses"], r[k], strict=True) if m in ultimos)
        if abs(soma - pais) > pais * 0.02:
            raise ValueError(f"Empresas: os concelhos não somam o país ({k}: {soma} e {pais})")
    s = d["sobrevivencia"]
    if not 20 < s["setores"][TOTAL_UE][-1] < 100 or len(s["paises"]) < 20:
        raise ValueError("Empresas: sobrevivência fora do normal")


def recolher(forcar: bool = False, http: Cliente | None = None, ine: INE | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00")) < timedelta(days=7):
        return False
    # `forcar` vale para o descanso de sete dias; os meses antigos nunca se releem todos (seriam quase duzentos pedidos ao INE)
    http = http or Cliente(tempo_limite=180)
    ine = ine or INE(http)
    falhas: list[str] = []

    def ou_guardado(parte: str, ler) -> dict:
        """Uma parte que a fonte não dê agora fica com os valores guardados, e volta a pedir-se na recolha seguinte."""
        try:
            return ler()
        except Exception as e:  # noqa: BLE001
            if parte not in antes:
                raise
            falhas.append(f"{parte}: {e}")
            return antes[parte]

    d = {"atualizado": "", "fonte": "INE, com dados da DGPJ, e Eurostat", "registos": ou_guardado("registos", lambda: registos(ine, antes.get("registos", {}), falhas)), "insolvencias": ou_guardado("insolvencias", lambda: insolvencias(ine)), "sobrevivencia": ou_guardado("sobrevivencia", lambda: sobrevivencia(http))}
    # Com falhas, a data não avança: assim a recolha seguinte tenta de novo, em vez de esperar uma semana
    d["atualizado"] = antes["atualizado"] if falhas else agora.strftime("%Y-%m-%dT%H:%MZ")
    conferir(d)
    mudou = {k: v for k, v in d.items() if k != "atualizado"} != {k: v for k, v in antes.items() if k != "atualizado"}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    if falhas and agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00")) > timedelta(days=30):
        raise ValueError(f"Empresas: há mais de um mês sem uma leitura completa ({'; '.join(falhas)[:300]})")
    return mudou
