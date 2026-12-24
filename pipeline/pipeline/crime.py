"""O crime registado pelas polícias, por concelho e por categoria, e o que se segue: suspeitos, vítimas, julgados, condenados e reclusos.

Tudo do INE, com dados da Direção-Geral da Política de Justiça e da Direção-Geral de Reinserção e Serviços Prisionais. Valores tal como
publicados. Cada recolha lê os dois últimos anos por concelho e as séries nacionais; os anos fechados ficam guardados.

Saída: data/temas/crime.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .ine_dados import INE, municipio, numero

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "crime.json"
# Crimes registados e taxa por mil habitantes: a versão das regiões em vigor (desde 2021) e a anterior (desde 2011)
CRIMES, CRIMES_ANTES = "0012261", "0008073"
TAXA, TAXA_ANTES = "0012260", "0008074"
PRIMEIRO, MUDA = 2011, 2021
CATEGORIAS = {
    "Total": "total", "Crimes contra as pessoas": "pessoas", "Crimes contra o património": "patrimonio", "Crimes contra a vida em sociedade": "sociedade", "Crimes contra o Estado": "estado",
    "Crimes previstos em legislação avulsa": "avulsa", "Crimes contra animais de companhia": "animais", "Crimes contra a identidade cultural e integridade pessoal": "identidade",
    "Crimes contra a integridade física": "integridade", "Ofensa à integridade física voluntária simples": "ofensa", "Violência doméstica contra cônjuge ou análogos": "domestica", "Crimes de homicídio voluntário consumado": "homicidio",
    "Roubo por esticão e na via pública": "esticao", "Furto/roubo por esticão e na via pública": "esticao", "Furto de veículo e em veículo motorizado": "veiculo",
    "Condução de veículo com taxa de álcool igual ou superior a 1,2 g/l": "alcool", "Condução de veículo com taxa de álcool igual ou superior a 1,2g/l": "alcool", "Condução sem habilitação legal": "sem-carta",
}
ORDEM = ["total", "pessoas", "patrimonio", "sociedade", "estado", "avulsa", "animais", "identidade", "integridade", "ofensa", "domestica", "homicidio", "esticao", "veiculo", "alcool", "sem-carta"]
COM_TAXA = ["total", "patrimonio", "integridade", "esticao", "veiculo", "alcool", "sem-carta"]
GRANDES = ["pessoas", "patrimonio", "sociedade", "estado", "avulsa", "animais", "identidade"]


def inteiro(v: float | None) -> int | None:
    return None if v is None else int(round(v))


def ler_ano(ine, ano: int) -> dict:
    """Um ano: os crimes e as taxas de cada categoria, no país e em cada concelho."""
    out: dict = {"pais": {}, "concelhos": {}, "taxas": {}, "taxaPais": {}}
    for cod, antes, alvo, pais, conv in ((CRIMES, CRIMES_ANTES, "concelhos", "pais", inteiro), (TAXA, TAXA_ANTES, "taxas", "taxaPais", lambda v: v)):
        for r in next(iter(ine.ler(cod if ano >= MUDA else antes, ano).values())):
            c, v = CATEGORIAS[r["dim_3_t"]], conv(numero(r))
            if r["geocod"] == "PT":
                out[pais][c] = v
            elif (m := municipio(r)) and v is not None:
                out[alvo].setdefault(m, {})[c] = v
    # Por concelho, listas pela ordem de ORDEM e de COM_TAXA, para o ficheiro não repetir os nomes 308 vezes
    out["concelhos"] = {m: [x.get(c) for c in ORDEM] for m, x in sorted(out["concelhos"].items())}
    out["taxas"] = {m: [x.get(c) for c in COM_TAXA] for m, x in sorted(out["taxas"].items())}
    return out


def serie(dados: dict[str, list[dict]], *dims: str, territorio: str = "PT") -> tuple[list[int], dict]:
    """Os anos e, por categoria (ou por sexo e categoria), a lista de valores."""
    anos = sorted(int(a) for a in dados)
    out: dict = {}
    for i, a in enumerate(anos):
        for r in dados[str(a)]:
            if r["geocod"] == territorio:
                out.setdefault("|".join(r[d + "_t"] for d in dims), [None] * len(anos))[i] = inteiro(numero(r))
    return anos, out


def nacionais(ine) -> dict:
    d: dict = {}
    for k, cod, dims in (("lesados", "0001683", ("dim_3", "dim_4")), ("suspeitos", "0001682", ("dim_3", "dim_4")), ("condenados", "0007757", ("dim_3", "dim_4")), ("naoCondenados", "0000860", ("dim_3",)),
                         ("vdLesados", "0008156", ("dim_3",)), ("vdSuspeitos", "0008154", ("dim_3",)), ("reclusosSituacao", "0007346", ("dim_3",)), ("reclusosCrime", "0000852", ("dim_3",)),
                         ("reclusosSexo", "0000858", ("dim_3", "dim_4")), ("reclusosInstrucao", "0007339", ("dim_3", "dim_4"))):
        anos, v = serie(ine.ler(cod), *dims)
        if k == "reclusosSexo":
            v = {s.split("|")[0]: l for s, l in v.items() if s.endswith("31 de Dezembro")}
        if k == "reclusosInstrucao":
            v = {s.split("|")[1]: l for s, l in v.items() if s.startswith("HM|")}
        d[k] = {"anos": anos, "v": v}
    dados = ine.ler("0000847")
    anos = sorted(int(a) for a in dados)
    d["arguidos"] = {"anos": anos, "v": [inteiro(numero(dados[str(a)][0])) for a in anos]}
    nac = ine.ler("0007338")
    a = max(nac, key=int)
    d["reclusosPaises"] = {"ano": int(a), "v": {r["dim_4_t"]: inteiro(numero(r)) for r in nac[a] if r["dim_3_t"] == "Total"}, "idades": {r["dim_3_t"]: inteiro(numero(r)) for r in nac[a] if r["dim_4_t"] == "Total"},
                           "serie": {x: {r["dim_4_t"]: inteiro(numero(r)) for r in nac[x] if r["dim_3_t"] == "Total" and r["dim_4_t"] in ("Portuguesa", "Estrangeira", "Total")} for x in sorted(nac, key=int)}}
    return d


def conferir(d: dict) -> None:
    anos = sorted(d["porAno"])
    if len(anos) < 14 or int(anos[-1]) - int(anos[0]) != len(anos) - 1:
        raise ValueError(f"anos em falta: {anos}")
    for a in anos:
        x = d["porAno"][a]
        if len(x["concelhos"]) != 308 or len(x["taxas"]) != 308:
            raise ValueError(f"{a}: {len(x['concelhos'])} concelhos com crimes e {len(x['taxas'])} com taxa")
        if not 250_000 < x["pais"]["total"] < 500_000:
            raise ValueError(f"{a}: {x['pais']['total']} crimes")
        # O INE arredonda ou esconde poucos valores: as grandes categorias têm de somar quase o total
        if abs(sum(x["pais"].get(g) or 0 for g in GRANDES) - x["pais"]["total"]) > x["pais"]["total"] * 0.01:
            raise ValueError(f"{a}: as categorias não somam o total")
    if d["nacionais"]["reclusosSituacao"]["v"]["Total"][-1] < 5000:
        raise ValueError("reclusos a menos")


def montar(ine, antes: dict, ultimo: int) -> dict:
    por = dict(antes.get("porAno", {}))
    for a in range(PRIMEIRO, ultimo + 1):
        if str(a) not in por or a >= ultimo - 1:
            por[str(a)] = ler_ano(ine, a)
    return {"ordem": ORDEM, "comTaxa": COM_TAXA, "porAno": dict(sorted(por.items())), "nacionais": nacionais(ine)}


def recolher(forcar: bool = False, ine=None) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() and not forcar else {}
    # Os dados mudam uma ou duas vezes por ano: uma leitura por semana chega
    if antes and (datetime.now(timezone.utc) - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00"))).days < 7:
        print("Crime: lido há menos de uma semana.")
        return False
    ine = ine or INE()
    ultimo = max(int(a) for a in ine.ler("0001682"))
    dados = montar(ine, antes, ultimo)
    conferir(dados)
    dados = {"fonte": "INE, com dados da Direção-Geral da Política de Justiça", "url": f"https://www.ine.pt/xurl/ind/{CRIMES}", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **dados}
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Crime: {PRIMEIRO} a {ultimo}, 308 concelhos.")
    return True
