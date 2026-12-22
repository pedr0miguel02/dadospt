"""De que se morre em Portugal, por causa, idade e sexo (Eurostat, hlth_cd_aro: certificados de óbito, residentes em Portugal).

As causas são os capítulos da classificação internacional (CID-10), com os maiores abertos (coração, cérebro, pulmões, tumores mais
frequentes). Só contagens publicadas; «Outras causas» é o total menos as que se mostram. Saída: data/temas/causas-morte.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "causas-morte.json"
URL = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/hlth_cd_aro"
PAGINA = "https://ec.europa.eu/eurostat/databrowser/view/hlth_cd_aro/default/table?lang=en"
# Grupos que não se sobrepõem: (id, nome, código do Eurostat)
GRUPOS = [
    ("circulacao", "Coração e circulação", "I"), ("tumores", "Tumores", "C00-D48"), ("respiracao", "Pulmões e respiração", "J"), ("mental", "Demências e doenças mentais", "F"), ("nervoso", "Sistema nervoso", "G_H"),
    ("endocrino", "Diabetes e metabolismo", "E"), ("digestivo", "Aparelho digestivo", "K"), ("renal", "Rins e vias urinárias", "N"), ("infeciosas", "Doenças infeciosas", "A_B"), ("covid", "COVID-19", "U"),
    ("externas", "Acidentes e outras causas externas", "V01-Y89"), ("nascenca", "Parto e malformações", "P+Q"), ("mal-definidas", "Causa mal definida", "R"),
]
# As partes que se abrem dentro de cada grupo
PARTES = {
    "circulacao": [("AVC", "I60-I69"), ("Enfarte e doença das coronárias", "I20-I25"), ("Outras doenças do coração", "I30-I51")],
    "tumores": [("Pulmão e traqueia", "C33_C34"), ("Cólon e reto", "C18-C21"), ("Estômago", "C16"), ("Mama", "C50"), ("Próstata", "C61"), ("Pâncreas", "C25"), ("Fígado", "C22"), ("Leucemias e linfomas", "C81-C86+C91-C95"), ("Cérebro", "C70-C72"), ("Bexiga", "C67")],
    "respiracao": [("Pneumonia", "J12-J18"), ("Bronquite, enfisema e asma", "J40-J47"), ("Gripe", "J09-J11")],
    "mental": [("Demência", "F01_F03")],
    "nervoso": [("Alzheimer", "G30"), ("Parkinson", "G20")],
    "endocrino": [("Diabetes", "E10-E14")],
    "digestivo": [("Doença crónica do fígado", "K70_K73_K74")],
    "externas": [("Acidentes de transporte", "V_Y85"), ("Quedas", "W00-W19"), ("Afogamento", "W65-W74")],
}
IDADES = ["Y_LT1", "Y1-4", "Y5-9", "Y10-14", "Y15-19", "Y20-24", "Y25-29", "Y30-34", "Y35-39", "Y40-44", "Y45-49", "Y50-54", "Y55-59", "Y60-64", "Y65-69", "Y70-74", "Y75-79", "Y80-84", "Y85-89", "Y90-94", "Y_GE95"]
COVID = ["U071", "U072", "U_COV19_OTH"]


def nome_idade(c: str) -> str:
    return {"Y_LT1": "Menos de 1", "Y_GE95": "95 ou mais"}.get(c, c[1:].replace("-", "–"))


def recolher(forcar: bool = False) -> bool:
    codigos = {c for _, _, k in GRUPOS for c in (COVID if k == "U" else k.split("+"))} | {c for l in PARTES.values() for _, k in l for c in k.split("+")} | {"TOTAL"}
    q = [("format", "JSON"), ("lang", "en"), ("geo", "PT"), ("unit", "NR"), ("resid", "TOT_IN")] + [("icd10", c) for c in sorted(codigos)]
    from urllib.parse import urlencode
    j = json.loads(Cliente(tempo_limite=90).obter(URL + "?" + urlencode(q)).texto)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antes.get("atualizacao_fonte") == j.get("updated"):
        print("Causas de morte: sem dados novos.")
        return False
    ids, tam, v = j["id"], j["size"], j["value"]
    peso, p = {}, 1
    for d, t in zip(reversed(ids), reversed(tam)):
        peso[d] = p; p *= t
    idx = {d: j["dimension"][d]["category"]["index"] for d in ids}

    def ler(cod: str, idade: str, sexo: str, ano: str) -> int:
        s = 0
        for c in (COVID if cod == "U" else cod.split("+")):
            if c in idx["icd10"]:
                s += v.get(str(idx["icd10"][c] * peso["icd10"] + idx["age"][idade] * peso["age"] + idx["sex"][sexo] * peso["sex"] + idx["time"][ano] * peso["time"])) or 0
        return round(s)

    anos = [a for a in sorted(idx["time"]) if ler("TOTAL", "TOTAL", "T", a) > 50_000]
    if not anos:
        raise ValueError("sem anos com óbitos")
    ult = anos[-1]

    def serie(cod: str, sexo: str) -> list[int]:
        return [ler(cod, i, sexo, ult) for i in IDADES]

    grupos = []
    for ident, nome, cod in GRUPOS:
        grupos.append({"id": ident, "n": nome, "anos": [ler(cod, "TOTAL", "T", a) for a in anos], "M": serie(cod, "M"), "F": serie(cod, "F"), "partes": [{"n": n, "M": serie(c, "M"), "F": serie(c, "F"), "anos": [ler(c, "TOTAL", "T", a) for a in anos]} for n, c in PARTES.get(ident, [])]})
    tot = {"anos": [ler("TOTAL", "TOTAL", "T", a) for a in anos], "M": serie("TOTAL", "M"), "F": serie("TOTAL", "F")}
    outras = {"id": "outras", "n": "Outras causas", "partes": [], **{k: [max(t - sum(g[k][i] for g in grupos), 0) for i, t in enumerate(tot[k])] for k in ("anos", "M", "F")}}
    if sum(outras["M"]) + sum(outras["F"]) > 0.08 * tot["anos"][-1]:
        raise ValueError("«Outras causas» grande demais: mudaram os códigos?")
    grupos.append(outras)
    SAIDA.write_text(json.dumps({"anos": anos, "idades": [nome_idade(i) for i in IDADES], "grupos": grupos, "total": tot, "fonte": "Eurostat", "url": PAGINA, "atualizacao_fonte": j.get("updated"),
                                 "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Causas de morte: {anos[0]} a {ult}, {tot['anos'][-1]} óbitos em {ult}.")
    return True
