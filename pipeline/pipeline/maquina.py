"""A máquina do tempo: a população por idade e sexo desde 1960 (Eurostat) e séries longas de Portugal do Banco Mundial.

- População a 1 de janeiro, homens e mulheres, em grupos de cinco anos (85 ou mais no último, para todos os anos terem o mesmo): demo_pjan.
- Indicadores do Banco Mundial (World Development Indicators) para Portugal desde 1960, os que recuam mais do que os do resto do site.

Saída: data/temas/maquina.json.
"""

from __future__ import annotations

import json
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "maquina.json"
PJAN = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan?format=JSON&lang=en&geo=PT&sex=M&sex=F"
WB = "https://api.worldbank.org/v2/country/PRT/indicator/"
HORAS = 20

# código: (nome, sufixo, casas, grupo, sentido em que é melhor)
MUNDIAL = {
    "NY.GDP.PCAP.KN": ("PIB por habitante, a preços constantes", "€", 0, "economia", 1),
    "NY.GDP.MKTP.KD.ZG": ("Crescimento da economia", "%", 1, "economia", 1),
    "FP.CPI.TOTL.ZG": ("Inflação", "%", 1, "economia", -1),
    "NE.EXP.GNFS.ZS": ("Exportações", "% do PIB", 1, "economia", 0),
    "NE.IMP.GNFS.ZS": ("Importações", "% do PIB", 1, "economia", 0),
    "NV.AGR.TOTL.ZS": ("Peso da agricultura na economia", "% do PIB", 1, "economia", 0),
    "BX.TRF.PWKR.DT.GD.ZS": ("Remessas dos emigrantes", "% do PIB", 1, "economia", 0),
    "MS.MIL.XPND.GD.ZS": ("Despesa militar", "% do PIB", 1, "estado", 0),
    "SP.URB.TOTL.IN.ZS": ("População em zonas urbanas", "%", 0, "pessoas", 0),
    "SP.DYN.TO65.MA.ZS": ("Homens que chegam aos 65 anos", "%", 0, "pessoas", 1),
    "SP.DYN.TO65.FE.ZS": ("Mulheres que chegam aos 65 anos", "%", 0, "pessoas", 1),
    "SP.DYN.TFRT.IN": ("Filhos por mulher", "", 2, "pessoas", 0),
    "SP.POP.TOTL": ("População", "habitantes", 0, "pessoas", 0),
    "SP.DYN.CDRT.IN": ("Óbitos por mil habitantes", "‰", 1, "pessoas", 0),
    "SP.ADO.TFRT": ("Mães adolescentes, por mil raparigas dos 15 aos 19", "‰", 1, "pessoas", -1),
    "SE.PRM.ENRL.TC.ZS": ("Alunos por professor no 1.º ciclo", "alunos", 1, "escola", 0),
    "SE.SEC.ENRR": ("Inscritos no ensino secundário", "% da idade", 0, "escola", 1),
    "SE.TER.ENRR": ("Inscritos no ensino superior", "% da idade", 0, "escola", 1),
    "SH.IMM.MEAS": ("Crianças vacinadas contra o sarampo", "%", 0, "saude", 1),
    "SH.MED.BEDS.ZS": ("Camas de hospital, por mil habitantes", "‰", 1, "saude", 0),
    "SH.MED.PHYS.ZS": ("Médicos, por mil habitantes", "‰", 1, "saude", 1),
    "IT.MLT.MAIN.P2": ("Telefones fixos, por cem habitantes", "", 1, "casa", 0),
    "IT.CEL.SETS.P2": ("Telemóveis, por cem habitantes", "", 0, "casa", 0),
    "IT.NET.USER.ZS": ("Pessoas que usam a internet", "%", 0, "casa", 1),
    "EG.USE.ELEC.KH.PC": ("Eletricidade gasta por habitante", "kWh", 0, "energia", 0),
    "EG.USE.PCAP.KG.OE": ("Energia gasta por habitante", "kg de petróleo eq.", 0, "energia", 0),
    "EN.GHG.CO2.PC.CE.AR5": ("CO₂ emitido por habitante", "t", 1, "energia", -1),
    "EG.ELC.FOSL.ZS": ("Eletricidade de petróleo, gás e carvão", "%", 0, "energia", -1),
    "EG.ELC.HYRO.ZS": ("Eletricidade das barragens", "%", 0, "energia", 0),
    "AG.LND.FRST.ZS": ("Floresta", "% do território", 1, "energia", 0),
    "AG.LND.ARBL.ZS": ("Terra de cultivo", "% do território", 1, "energia", 0),
    "AG.YLD.CREL.KG": ("Cereais colhidos por hectare", "kg", 0, "energia", 0),
    "IS.AIR.PSGR": ("Passageiros nas companhias aéreas portuguesas", "", 0, "casa", 0),
    "SL.TLF.CACT.FE.ZS": ("Mulheres que trabalham ou procuram trabalho", "% com 15 ou mais anos", 0, "trabalho", 0),
    "SL.AGR.EMPL.ZS": ("Emprego na agricultura", "% do emprego", 1, "trabalho", 0),
    "SL.IND.EMPL.ZS": ("Emprego na indústria", "% do emprego", 1, "trabalho", 0),
    "SL.SRV.EMPL.ZS": ("Emprego nos serviços", "% do emprego", 1, "trabalho", 0),
    "SG.GEN.PARL.ZS": ("Mulheres no Parlamento", "% dos deputados", 0, "estado", 0),
}


def piramides(j: dict) -> dict:
    """{'anos', 'grupos', 'h': [[…] por ano], 'm': …} em grupos de cinco anos, o último aberto aos 85."""
    ids, tam = j["id"], j["size"]
    peso = {}
    p = 1
    for d, t in zip(reversed(ids), reversed(tam)):
        peso[d] = p; p *= t
    idx = {d: j["dimension"][d]["category"]["index"] for d in ids}
    v = j["value"]
    anos = sorted(idx["time"])

    def ler(a: str, s: str, t: str) -> float:
        return v.get(str(idx["age"][a] * peso["age"] + idx["sex"][s] * peso["sex"] + idx["time"][t] * peso["time"])) or 0

    grupos = [f"{g}–{g + 4}" for g in range(0, 85, 5)] + ["85 ou mais"]
    out: dict[str, list] = {"M": [], "F": []}
    bons = []
    for t in anos:
        linhas = {}
        for s in ("M", "F"):
            um = [ler("Y_LT1", s, t)] + [ler(f"Y{a}", s, t) for a in range(1, 100)]
            aberto = ler("Y_OPEN", s, t)
            total = ler("TOTAL", s, t)
            linha = [round(sum(um[g:g + 5])) for g in range(0, 85, 5)]
            linha.append(round(sum(um[85:]) + aberto))
            if not total or abs(sum(linha) - total) > max(total * 0.002, 5):
                raise ValueError(f"população de {t} ({s}): grupos somam {sum(linha)}, total {total}")
            linhas[s] = linha
        bons.append(t)
        for s in ("M", "F"):
            out[s].append(linhas[s])
    return {"anos": [int(t) for t in bons], "grupos": grupos, "h": out["M"], "m": out["F"]}


def recolher(forcar: bool = False) -> bool:
    if not forcar and SAIDA.exists():
        antes = json.loads(SAIDA.read_text(encoding="utf-8"))
        idade = datetime.now(timezone.utc) - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00"))
        if idade.total_seconds() < HORAS * 3600:
            print("Máquina do tempo: lida há pouco.")
            return False
    http = Cliente(tempo_limite=60, dormir=lambda s: time.sleep(min(s, 4)))
    pir = piramides(json.loads(http.obter(PJAN).texto))
    if len(pir["anos"]) < 60:
        raise ValueError(f"só {len(pir['anos'])} anos de população por idade")
    # O servidor do Banco Mundial pode demorar meio minuto numa série que ninguém pediu há pouco: pedem-se seis de cada vez
    def uma(item):
        cod, (nome, suf, casas, grupo, sentido) = item
        try:
            r = json.loads(Cliente(tempo_limite=120, dormir=lambda s: time.sleep(min(s, 4))).obter(WB + cod, params={"format": "json", "per_page": "200"}).texto)
        except Exception as e:  # noqa: BLE001 - uma série que falhe não estraga as outras
            print(f"  {cod}: {e}")
            return cod, None
        obs = {int(x["date"]): round(x["value"], 4) for x in (r[1] or []) if x["value"] is not None} if len(r) > 1 else {}
        return cod, {"n": nome, "s": suf, "c": casas, "g": grupo, "b": sentido, "v": dict(sorted(obs.items()))} if len(obs) >= 10 else None

    with ThreadPoolExecutor(6) as ex:
        series = {c: x for c, x in ex.map(uma, MUNDIAL.items()) if x}
    if len(series) < 25:
        raise ValueError(f"só {len(series)} séries do Banco Mundial")
    SAIDA.write_text(json.dumps({"piramides": pir, "mundial": series, "fonte": "Eurostat (demo_pjan); Banco Mundial (World Development Indicators)",
                                 "urls": {"piramides": "https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table?lang=en", "mundial": "https://data.worldbank.org/country/portugal"},
                                 "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Máquina do tempo: população por idade de {pir['anos'][0]} a {pir['anos'][-1]}, {len(series)} séries do Banco Mundial.")
    return True
