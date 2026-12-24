"""Descarrega os resultados eleitorais do MAI e grava-os em data/eleicoes/.

    python -m pipeline eleicoes          # usa o que já está em data/brutos/eleicoes/mai e .../sgmai
    python -m pipeline eleicoes --rede   # volta a descarregar tudo

Uma só fonte, o Ministério da Administração Interna, e a página "Resultados eleitorais" da sua
Secretaria-Geral (SGMAI), que tem todas as eleições desde 1975: para as que têm sítio de resultados
(legislativas e europeias desde 1999 e 2004, presidenciais desde 2001, autárquicas desde 2001,
regionais da Madeira desde 2007 e dos Açores em 2024), os números vêm desse sítio; para as mais
antigas, das folhas de cálculo e ficheiros de texto que a página publica (sgmai.py). As regionais
anteriores não estão na página. Os resultados são os do escrutínio provisório.

Saída (um ficheiro por tipo): data/eleicoes/legislativas.json, presidenciais.json, europeias.json,
regionais.json e autarquicas.json. As percentagens não se gravam: o site calcula-as sobre os votos nas candidaturas.
"""

from __future__ import annotations

import json
import re
from datetime import date

from . import mai, sgmai
from .comum import PASTA_SAIDA, sem_acentos

PORTAL = sgmai.PAGINA

# Eleições sem sítio de resultados: (id, data, ficheiro(s) na página da SGMAI)
_AR, _PR, _PE = "AssembleiaRepublica/Documents", "PresidenciaRepublica/Documents", "ParlamentoEuropeu/Documents"
SGMAI_LEGISLATIVAS = [
    ("1975", "1975-04-25", f"{_AR}/AC1975.xls"),
    ("1976", "1976-04-25", f"{_AR}/AR1976.xls"),
    ("1979", "1979-12-02", f"{_AR}/AR1979.xls"),
    ("1980", "1980-10-05", f"{_AR}/AR1980.xls"),
    ("1983", "1983-04-25", f"{_AR}/AR1983.xls"),
    ("1985", "1985-10-06", f"{_AR}/AR1985.xls"),
    ("1987", "1987-07-19", f"{_AR}/AR1987.xls"),
    ("1991", "1991-10-06", f"{_AR}/AR1991.xls"),
    ("1995", "1995-10-01", f"{_AR}/AR1995.xls"),
]
SGMAI_PRESIDENCIAIS = [
    ("1976", "1976-06-27", f"{_PR}/PR_1976%20.xlsx"),
    ("1980", "1980-12-07", f"{_PR}/PR_1980.xlsx"),
    ("1986-1", "1986-01-26", f"{_PR}/PR_1986_1.xlsx"),
    ("1986-2", "1986-02-16", f"{_PR}/PR_1986_2.xlsx"),
    ("1991", "1991-01-13", f"{_PR}/PR_1991.xlsx"),
    ("1996", "1996-01-14", f"{_PR}/PR_1996.xlsx"),
]
SGMAI_EUROPEIAS = [
    ("1987", "1987-07-19", f"{_PE}/PE87.zip"),
    ("1989", "1989-06-18", f"{_PE}/PE89.zip"),
    ("1994", "1994-06-12", f"{_PE}/PE94.zip"),
    ("1999", "1999-06-13", f"{_PE}/PE99.zip"),
]
_AL = "AutarquiasLocais/Documents/AL-1976%20a%202009/resultados_eleicoes_{org}_"
SGMAI_AUTARQUICAS = [(a, d, _AL + a + ".xlsx") for a, d in (
    ("1976", "1976-12-12"), ("1979", "1979-12-16"), ("1982", "1982-12-12"), ("1985", "1985-12-15"),
    ("1989", "1989-12-17"), ("1993", "1993-12-12"), ("1997", "1997-12-14"))]
# Os sítios de resultados de 1999 a 2006 não têm as freguesias: vêm das folhas de cálculo da mesma página
SGMAI_SO_FREGUESIAS = [
    ("legislativas", "1999", f"{_AR}/AR1999.xls"),
    ("legislativas", "2002", f"{_AR}/AR2002.xls"),
    ("legislativas", "2005", f"{_AR}/AR2005_Nacional.xls"),
    ("presidenciais", "2001", f"{_PR}/PR_2001.xlsx"),
    ("presidenciais", "2006", f"{_PR}/PR_2006.xlsx"),
    ("europeias", "2004", f"{_PE}/PE2004_RPais.xls"),
    ("autarquicas", "2001", _AL + "2001.xlsx"),
    ("autarquicas", "2005", _AL + "2005.xlsx"),
]

# (id, data, sítio, formato, eleição/sufixo)
LEGISLATIVAS = [
    ("1999", "1999-10-10", "legislativas1999", "html99", "AR"),
    ("2002", "2002-03-17", "legislativas2002", "html99", "IS"),
    ("2005", "2005-02-20", "legislativas2005", "html05", "IS"),
    ("2009", "2009-09-27", "legislativas2009", "tangivel", "AR"),
    ("2011", "2011-06-05", "legislativas2011", "tangivel", "AR"),
    ("2015", "2015-10-04", "legislativas2015", "tangivel", "AR"),
    ("2019", "2019-10-06", "legislativas2019", "tangivel", "AR"),
    ("2022", "2022-01-30", "legislativas2022", "angular", "AR"),
    ("2024", "2024-03-10", "legislativas2024", "angular", "AR"),
    ("2025", "2025-05-18", "legislativas2025", "angular", "AR"),
]
PRESIDENCIAIS = [
    ("2001", "2001-01-14", "presidenciais2001", "html99", "PR"),
    ("2006", "2006-01-22", "Presidenciais2006", "html06", "IS"),
    ("2011", "2011-01-23", "presidenciais2011", "tangivel", "PR"),
    ("2016", "2016-01-24", "presidenciais2016", "tangivel", "PR"),
    ("2021", "2021-01-24", "presidenciais2021", "angular", "PR"),
    ("2026-1", "2026-01-18", "presidenciais2026_1S", "novo", 51),
    ("2026-2", "2026-02-08", "presidenciais2026_2S", "novo", 61),
]
EUROPEIAS = [
    ("2004", "2004-06-13", "europeias2004", "html05", "IS"),
    ("2009", "2009-06-07", "europeias2009", "tangivel09", "EUR"),
    ("2014", "2014-05-25", "europeias2014", "tangivel", "EUR"),
    ("2019", "2019-05-26", "europeias2019", "tangivel", "EUR"),
    ("2024", "2024-06-09", "europeias2024", "angular", "PE"),
]
# Regionais: (região, ano, data, sítio, formato, eleição)
REGIONAIS = [
    ("madeira", "2007", "2007-05-06", "regionais2007", "html07", None),
    ("madeira", "2011", "2011-10-09", "regionais2011", "tangivel", "MD"),
    ("madeira", "2015", "2015-03-29", "regionais2015", "tangivel", "MD"),
    ("madeira", "2019", "2019-09-22", "regionais2019", "tangivel", "RM"),
    ("madeira", "2023", "2023-09-24", "regionais2023", "angular", "RM"),
    ("madeira", "2024", "2024-05-26", "regionais-madeira2024", "angular", "RM"),
    ("madeira", "2025", "2025-03-23", "regionais2025", "angular", "RM"),
    ("acores", "2024", "2024-02-04", "regionais2024", "angular", "RA"),
]

AUTARQUICAS = [
    ("2001", "2001-12-16", "autarquicas2001", "html99", None),
    ("2005", "2005-10-09", "Autarquicas2005", "html05", None),
    ("2009", "2009-10-11", "autarquicas2009", "tangivel", None),
    ("2013", "2013-09-29", "autarquicas2013", "tangivel", None),
    ("2017", "2017-10-01", "autarquicas2017", "tangivel", None),
    ("2021", "2021-09-26", "autarquicas2021", "angular", None),
    ("2025", "2025-10-12", "autarquicas2025", "novo", 1),
]


def _sigla(s: str) -> str:
    """Siglas escritas de maneiras diferentes de ano para ano: "PCP - PEV" -> "PCP-PEV", «X» -> X."""
    s = re.sub(r"\s+", " ", s.strip().strip("«»\"").strip())
    return re.sub(r"\s*-\s*", "-", s) if re.fullmatch(r"[A-Z0-9./ -]+", s) else s


def _renomear(r: dict, f) -> None:
    for campo in ("votos", "mandatos", "tipos"):
        if campo in r:
            novo: dict = {}
            for k, v in r[campo].items():
                k2 = f(k)
                novo[k2] = novo.get(k2, 0) + v if campo != "tipos" else v
            r[campo] = novo


def _limpo(r: dict | None) -> dict | None:
    if r is None:
        return None
    _renomear(r, _sigla)
    if r.get("sem_votacao"):
        return {"nome": r.get("nome"), "sem_votacao": True} if r.get("nome") else {"sem_votacao": True}
    r = {k: v for k, v in r.items() if v not in (None, {}, [])}
    if "votos" in r:
        r["votos"] = dict(sorted(r["votos"].items(), key=lambda x: -x[1]))
    return r


def _limpar(x):
    if isinstance(x, dict) and ("votos" in x or "sem_votacao" in x):
        return _limpo(x)
    if isinstance(x, dict):
        return {k: _limpar(v) for k, v in x.items() if v is not None}
    return x


def _nomes_candidatos(r: dict | None) -> dict | None:
    if not r:
        return r
    r["votos"] = {mai.nome_proprio(k): v for k, v in r["votos"].items()}
    r["mandatos"] = {mai.nome_proprio(k): v for k, v in r.get("mandatos", {}).items()}
    return r


def _nacional(tipo: str, ident: str, data: str, sitio: str, formato: str, eleicao, rede: bool) -> dict:
    if formato in ("html99", "html05", "html06"):
        s = mai.SitioHTML(sitio, formato, eleicao, rede)
        res = s.resultados(s.arvore())
    elif formato == "novo":
        s = mai.SitioNovo(sitio, eleicao, rede)
        arv = s.arvore()
        res = s.resultados(arv, s.orgao(tipo))
        res["paises"] = mai.paises_novo(s, arv, s.orgao(tipo))
    else:
        s = mai.SitioJSON(sitio, formato, rede, circulos_fora=(tipo == "AR"))
        res = s.resultados(s.arvore(), eleicao)
        res["paises"] = mai.paises_json(s, eleicao)
    if tipo == "PR":
        for k in ("total", "territorio_nacional", "estrangeiro"):
            _nomes_candidatos(res.get(k))
        for grupo in ("distritos", "concelhos", "paises"):
            for x in res.get(grupo, {}).values():
                _nomes_candidatos(x)
    return {"id": ident, "data": data, "pagina": f"{mai.BASE}/{sitio}/", **res}


def _ler_sgmai(relativo: str, rede: bool) -> sgmai.Recolha:
    caminho = sgmai.obter(relativo, rede)
    return sgmai.ler_zip_europeias(caminho) if relativo.endswith(".zip") else sgmai.ler_folhas(caminho)


def _nacional_sgmai(ident: str, data: str, relativo: str, rede: bool) -> dict:
    """Uma eleição antiga (ficheiro da SGMAI): só o território nacional, que é o total do ficheiro."""
    rec = _ler_sgmai(relativo, rede)
    return {"id": ident, "data": data, "pagina": sgmai.url(relativo), "total": rec.total, "territorio_nacional": rec.total,
            "distritos": dict(sorted(rec.distritos.items())), "concelhos": dict(sorted(rec.concelhos.items()))}


def _autarquicas_sgmai(ident: str, data: str, modelo: str, rede: bool) -> dict:
    orgaos = {}
    for org in ("CM", "AM"):
        rec = _ler_sgmai(modelo.format(org=org), rede)
        orgaos[org] = {"total": rec.total, "concelhos": dict(sorted(rec.concelhos.items()))}
    return {"id": ident, "data": data, "pagina": sgmai.url(modelo.format(org="CM")), "orgaos": orgaos}


def _autarquicas(ident: str, data: str, sitio: str, formato: str, eleicao, rede: bool) -> dict:
    orgaos = {}
    if formato in ("html99", "html05"):
        for org in ("CM", "AM"):
            s = mai.SitioHTML(sitio, formato, org, rede)
            res = s.resultados(s.arvore())
            orgaos[org] = {"total": res["total"], "concelhos": res["concelhos"]}
    elif formato == "novo":
        s = mai.SitioNovo(sitio, eleicao, rede)
        arv = s.arvore()
        for org in ("CM", "AM"):
            res = s.resultados(arv, s.orgao(org))
            orgaos[org] = {"total": res["total"], "concelhos": res["concelhos"]}
    else:
        s = mai.SitioJSON(sitio, formato, rede)
        arv = s.arvore()
        for org in ("CM", "AM"):
            res = s.resultados(arv, org)
            orgaos[org] = {"total": res["total"], "concelhos": res["concelhos"]}
    # O sítio de resultados de 2001 já não existe: a ligação vai para a folha de cálculo da mesma eleição na SGMAI
    pagina = sgmai.url(_AL.format(org="CM") + "2001.xlsx") if sitio == "autarquicas2001" else f"{mai.BASE}/{sitio}/"
    return {"id": ident, "data": data, "pagina": pagina, "orgaos": orgaos}


def _siglas_partidos(eleicoes: list[dict]) -> set[str]:
    """As siglas dos partidos que concorreram às legislativas e às europeias, partidas nas peças."""
    siglas: set[str] = set()
    for e in eleicoes:
        for s in (e.get("total") or {}).get("votos", {}):
            siglas.update(_pecas(s))
    siglas.discard("GRUPO")
    return siglas | {"PEV", "BE", "PPV", "CDC", "PND", "MMS", "MEP", "PDA", "PH", "PTP", "NC", "A", "JPP", "RIR",
                     "VOLT", "E", "ADN", "ND", "PLS", "L", "MAS", "PCTP", "MRPP", "PNR", "PPM", "MPT", "CDS", "PP",
                     "PCP", "PS", "PSD", "PPD", "IL", "CH", "PAN", "LIVRE", "UDP", "PSR", "POUS", "PDR", "PURP"}


# Partidos e coligações que só concorreram antes de 1999 (para não passarem por grupos de cidadãos)
_PARTIDOS_ANTIGOS = {"FEPU", "GDUPS", "ML", "ASDI", "UD", "UEDS", "PXXI", "FER", "MDP", "PRD", "PDC", "PSN", "MUT", "AD",
                     "APU", "FRS", "CDU", "PT", "OCMLP", "LST", "PCR", "UDPSR", "AOC", "PRT", "PCPML", "FEC", "PUP", "LCI",
                     "MES", "FSP", "MRPP", "PSR", "PG", "PPR"}

_COMPOSTAS = {"P XXI": "PXXI", "PPD/PSD": "PSD", "CDS-PP": "CDS", "PCTP/MRPP": "PCTP", "B.E.": "BE", "P.N.R.": "PNR", "P.H.": "PH",
              "R.I.R.": "RIR", "MDP/CDE": "MDP", "PPV/CDC": "PPV", "PCP-PEV": "PCP.PEV"}


def _pecas(sigla: str) -> list[str]:
    s = sem_acentos(_sigla(sigla)).upper()
    for k, v in _COMPOSTAS.items():
        s = s.replace(k, v)
    return [p for p in re.split(r"[.\-/ ,]+", s) if p]


def _marcar_grupos(e: dict, partidos: set[str]) -> None:
    """Nas autárquicas: as candidaturas que não são partidos nem coligações de partidos são grupos de
    cidadãos eleitores (os sítios do MAI só o dizem a partir de 2025)."""
    for org in e["orgaos"].values():
        for t in org["concelhos"].values():
            _marcar(t, partidos)


def _marcar(t: dict, partidos: set[str]) -> None:
    tipos = t.setdefault("tipos", {})
    for s in t["votos"]:
        if s in tipos:
            continue
        pecas = _pecas(s)
        if not pecas or any(p not in partidos for p in pecas):
            tipos[s] = "gce"
        elif len(pecas) > 1:
            tipos[s] = "coligacao"
    # Até 2013, os grupos de cidadãos aparecem só com um número romano (I, II, ...)
    romanos = {s for s, tp in tipos.items() if tp == "gce" and re.fullmatch(r"[IVXL]+", s)}
    if romanos:
        _renomear(t, lambda s: f"Grupo de cidadãos {s}" if s in romanos else s)


def _distrito_de(concelho: str) -> str:
    d = concelho[:2]
    return "30" if d in ("31", "32") else "20" if d[0] == "4" else d


def gerar_freguesias(rede: bool = False, so: str | None = None) -> None:
    """Resultados por freguesia (só nos sítios JSON, desde 2009): data/eleicoes/freguesias/<tipo>/<id>/<distrito>.json,
    cada um {concelho: {freguesia: resultado}} (autárquicas: {concelho: {CM|AM|AF: {freguesia: resultado}}})."""
    mai.TRABALHADORES = 10
    base = PASTA_SAIDA / "freguesias"
    leg = json.loads((PASTA_SAIDA / "legislativas.json").read_text(encoding="utf-8"))["eleicoes"]
    eur = json.loads((PASTA_SAIDA / "europeias.json").read_text(encoding="utf-8"))["eleicoes"]
    partidos = _siglas_partidos([e for e in leg + eur if not e["pagina"].startswith(sgmai.BASE)])
    partidos_antigos = _siglas_partidos(leg + eur) | _PARTIDOS_ANTIGOS
    tarefas = [("legislativas", "AR", x) for x in LEGISLATIVAS] + [("presidenciais", "PR", x) for x in PRESIDENCIAIS] + \
              [("europeias", "PE", x) for x in EUROPEIAS] + [("autarquicas", None, x) for x in AUTARQUICAS]
    for nome, tipo, (ident, _data, sitio, formato, eleicao) in tarefas:
        if formato.startswith("html") or (so and so not in (nome, f"{nome}/{ident}")):
            continue
        pasta = base / nome / ident
        if pasta.exists() and not rede and any(pasta.iterdir()):
            continue
        if formato == "novo":
            s = mai.SitioNovo(sitio, eleicao, rede)
            orgaos = {k: s.orgao(k) for k in (("CM", "AM", "AF") if tipo is None else (tipo,))}
            dados = mai.freguesias_novo(s, s.arvore(), orgaos)
        else:
            s = mai.SitioJSON(sitio, formato, rede)
            dados = mai.freguesias_json(s, s.arvore(), ["CM", "AM", "AF"] if tipo is None else [eleicao])
        por_distrito: dict = {}
        n = 0
        for conc, porg in dados.items():
            for org, fregs in porg.items():
                for fn, r in fregs.items():
                    r = _limpo(r)
                    if tipo == "PR":
                        _nomes_candidatos(r)
                    elif tipo is None and r and r.get("votos"):
                        _marcar(r, partidos)
                        if not r["tipos"]:
                            del r["tipos"]
                    fregs[fn] = r
                    n += 1
            alvo = porg if tipo is None else next(iter(porg.values()))
            por_distrito.setdefault(_distrito_de(conc), {})[conc] = alvo
        pasta.mkdir(parents=True, exist_ok=True)
        for d, conteudo in por_distrito.items():
            (pasta / f"{d}.json").write_text(json.dumps(conteudo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"  freguesias {nome} {ident}: {n} resultados, {len(dados)} concelhos", flush=True)
    _freguesias_sgmai(base, partidos, partidos_antigos, rede, so)


def _gravar_freguesias(pasta, dados: dict) -> None:
    por_distrito: dict = {}
    for conc, conteudo in sorted(dados.items()):
        por_distrito.setdefault(_distrito_de(conc), {})[conc] = conteudo
    pasta.mkdir(parents=True, exist_ok=True)
    for d, conteudo in por_distrito.items():
        (pasta / f"{d}.json").write_text(json.dumps(conteudo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def _nomes_do_sitio(nome: str, ident: str, total: dict | None) -> dict[str, str]:
    """Quando a eleição tem sítio de resultados, as listas e os candidatos com o nome que lá têm (a folha de
    cálculo escreve "Ferreira do Amaral", o sítio "Ferreira Amaral"): o mesmo número de votos no país."""
    caminho = PASTA_SAIDA / f"{nome}.json"
    if not total or not caminho.exists():
        return {}
    e = next((x for x in json.loads(caminho.read_text(encoding="utf-8"))["eleicoes"] if x["id"] == ident), None)
    if not e or e["pagina"].startswith(sgmai.BASE):
        return {}
    do_sitio = {v: k for k, v in (e.get("territorio_nacional") or e["total"])["votos"].items()}
    return {k: do_sitio[v] for k, v in total["votos"].items() if v in do_sitio and do_sitio[v] != k}


def _freguesias_sgmai(base, partidos: set[str], partidos_antigos: set[str], rede: bool, so: str | None) -> None:
    """As freguesias das eleições sem sítio de resultados e das de 1999 a 2006 (cujos sítios não as têm),
    das folhas de cálculo e ficheiros da SGMAI."""
    tarefas = [("legislativas", x) for x in SGMAI_LEGISLATIVAS] + [("presidenciais", x) for x in SGMAI_PRESIDENCIAIS] + \
              [("europeias", x) for x in SGMAI_EUROPEIAS] + [("autarquicas", x) for x in SGMAI_AUTARQUICAS] + \
              [(n, (i, None, f)) for n, i, f in SGMAI_SO_FREGUESIAS]
    for nome, (ident, _data, relativo) in tarefas:
        antiga = ident < "2001"
        if so and so not in (nome, f"{nome}/{ident}"):
            continue
        pasta = base / nome / ident
        if pasta.exists() and not rede and any(pasta.iterdir()):
            continue
        dados: dict = {}
        n = 0
        if nome == "autarquicas":
            for org in ("CM", "AM", "AF"):
                for conc, fregs in _ler_sgmai(relativo.format(org=org), rede).freguesias.items():
                    limpos = {}
                    for fn, r in fregs.items():
                        r = _limpo(r)
                        if r.get("votos"):
                            _marcar(r, partidos_antigos if antiga else partidos)
                            if org != "AF" and antiga:  # grupos de cidadãos, antes de 2001, só nas assembleias de freguesia
                                r["tipos"] = {k: v for k, v in r["tipos"].items() if v != "gce"}
                            if not r["tipos"]:
                                del r["tipos"]
                        limpos[fn] = r
                        n += 1
                    dados.setdefault(conc, {})[org] = limpos
        else:
            rec = _ler_sgmai(relativo, rede)
            nomes = _nomes_do_sitio(nome, ident, rec.total)
            for conc, fregs in rec.freguesias.items():
                dados[conc] = {}
                for fn, r in fregs.items():
                    if nomes and r.get("votos"):
                        _renomear(r, lambda k: nomes.get(k, k))
                    dados[conc][fn] = _limpo(r)
                n += len(fregs)
        _gravar_freguesias(pasta, dados)
        print(f"  freguesias {nome} {ident} (SGMAI): {n} resultados, {len(dados)} concelhos", flush=True)


def gerar(rede: bool = False) -> None:
    PASTA_SAIDA.mkdir(parents=True, exist_ok=True)
    fonte = {"entidade": "Ministério da Administração Interna", "pagina": PORTAL}
    todos: dict[str, list] = {}
    for nome, tipo, lista, antigas in (("legislativas", "AR", LEGISLATIVAS, SGMAI_LEGISLATIVAS),
                                       ("presidenciais", "PR", PRESIDENCIAIS, SGMAI_PRESIDENCIAIS),
                                       ("europeias", "PE", EUROPEIAS, SGMAI_EUROPEIAS)):
        eleicoes = []
        for ident, data, relativo in antigas:
            e = _nacional_sgmai(ident, data, relativo, rede)
            t = e["total"]
            if t is None:
                raise ValueError(f"{nome} {ident}: sem total")
            print(f"  {nome} {ident} (SGMAI): {len(e['distritos'])} distritos, {len(e['concelhos'])} concelhos, "
                  f"{sum(t.get('mandatos', {}).values())} mandatos, {len(t['votos'])} candidaturas")
            eleicoes.append(_limpar(e))
        for ident, data, sitio, formato, eleicao in lista:
            e = _nacional(tipo, ident, data, sitio, formato, eleicao, rede)
            t = e["total"]
            if t is None:
                raise ValueError(f"{nome} {ident}: sem total")
            print(f"  {nome} {ident}: {len(e.get('distritos', {}))} distritos, {len(e.get('concelhos', {}))} concelhos, "
                  f"{sum(t.get('mandatos', {}).values())} mandatos, {len(t['votos'])} candidaturas")
            eleicoes.append(_limpar(e))
        todos[nome] = eleicoes
    reg = []
    for regiao, ano, data, sitio, formato, eleicao in REGIONAIS:
        if formato == "html07":
            res = mai.regional_html(sitio, rede)
        else:
            raiz = "LOCAL-300000" if regiao == "madeira" else "LOCAL-400000"
            res = mai.regional_json(mai.SitioJSON(sitio, formato, rede), raiz, eleicao)
        if not res["total"]:
            raise ValueError(f"regionais {regiao} {ano}: sem total")
        print(f"  regionais {regiao} {ano}: {len(res['concelhos'])} concelhos, {len(res['circulos'])} círculos, "
              f"{sum(res['total'].get('mandatos', {}).values())} mandatos")
        reg.append(_limpar({"id": f"{regiao}-{ano}", "regiao": regiao, "data": data, "pagina": f"{mai.BASE}/{sitio}/", **res}))
    todos["regionais"] = reg
    # As siglas de partidos para reconhecer os grupos de cidadãos: as das eleições de cada época (uma
    # sigla antiga, como "PG" em 1995, pode ser hoje a de um grupo de cidadãos)
    partidos = _siglas_partidos([e for e in todos["legislativas"] + todos["europeias"] if not e["pagina"].startswith(sgmai.BASE)])
    partidos_antigos = _siglas_partidos(todos["legislativas"] + todos["europeias"]) | _PARTIDOS_ANTIGOS
    aut = []
    for ident, data, modelo in SGMAI_AUTARQUICAS:
        e = _autarquicas_sgmai(ident, data, modelo, rede)
        # Até 2001 só partidos e coligações concorriam às câmaras e às assembleias municipais (os grupos de
        # cidadãos só às assembleias de freguesia): aqui não há grupos a marcar, só as coligações
        _marcar_grupos(e, partidos_antigos)
        for org in e["orgaos"].values():
            for t in org["concelhos"].values():
                t["tipos"] = {k: v for k, v in t.get("tipos", {}).items() if v != "gce"}
        cm = e["orgaos"]["CM"]["concelhos"]
        print(f"  autarquicas {ident} (SGMAI): {len(cm)} concelhos, {sum(sum(x.get('mandatos', {}).values()) for x in cm.values())} vereadores")
        aut.append(_limpar(e))
    for ident, data, sitio, formato, eleicao in AUTARQUICAS:
        e = _autarquicas(ident, data, sitio, formato, eleicao, rede)
        _marcar_grupos(e, partidos)
        cm = e["orgaos"]["CM"]["concelhos"]
        print(f"  autarquicas {ident}: {len(cm)} concelhos, {sum(sum(x.get('mandatos', {}).values()) for x in cm.values())} vereadores")
        aut.append(_limpar(e))
    todos["autarquicas"] = aut
    for nome, eleicoes in todos.items():
        caminho = PASTA_SAIDA / f"{nome}.json"
        dados = {"fonte": fonte, "gerado": date.today().isoformat(), "eleicoes": eleicoes}
        caminho.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"gravado {caminho.relative_to(PASTA_SAIDA.parents[1])} ({caminho.stat().st_size // 1024} KB)")
