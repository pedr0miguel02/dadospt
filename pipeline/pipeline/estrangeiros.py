"""Os estrangeiros com autorização de residência em cada concelho, pela nacionalidade, desde 2014 (INE, com os registos da AIMA).

O INE separa dez nacionalidades por concelho e junta as restantes em «Outros países». O total de cada ano é o que se publicou nesse ano: a
AIMA reviu depois os de 2022 e de 2023 para cima, sem os repartir por concelho.

Lê-se tudo uma vez; depois procura-se só o ano seguinte, de mês a mês.

Saída: data/temas/estrangeiros.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .ine_dados import INE, municipio, numero

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "estrangeiros.json"
ATE_2023, DEPOIS = "0010247", "0013219"                      # As regiões de 2013 e as de 2024; os concelhos são os mesmos
NACIONALIDADES = {
    "Brasil": "BR", "Angola": "AO", "Cabo Verde": "CV", "Reino Unido da Grã-Bretanha e Irlanda do Norte": "GB", "Guiné Bissau": "GW", "China": "CN",
    "São Tomé e Príncipe": "ST", "Ucrânia": "UA", "Roménia": "RO", "Moldávia (República da)": "MD",
}
ORDEM = [*NACIONALIDADES.values(), "OUTROS"]


def ler_ano(ine: INE, ano: int) -> dict[str, list[int]]:
    """Concelho (ou 'PT') → o número de cada nacionalidade, pela ORDEM."""
    t: dict[str, list[int]] = {}
    total: dict[str, int] = {}
    for x in ine.ler(ATE_2023 if ano <= 2023 else DEPOIS, ano).get(str(ano), []):
        k = "PT" if x.get("geocod") == "PT" else municipio(x)
        if not k:
            continue
        v, n = int(numero(x) or 0), x["dim_3_t"].strip()
        if n in ("Total", "HM"):
            total[k] = v
        else:
            t.setdefault(k, [0] * len(ORDEM))[ORDEM.index(NACIONALIDADES.get(n, "OUTROS"))] += v
    if len(total) != 309:
        raise ValueError(f"{ano}: {len(total)} lugares")
    for k, v in total.items():
        if abs(sum(t.get(k, [])) - v) > max(5, v * 0.01):
            raise ValueError(f"{ano}, {k}: as nacionalidades somam {sum(t.get(k, []))}, o total é {v}")
    return t


def recolher(forcar: bool = False, ine: INE | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    ine = ine or INE()
    d = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() and not forcar else None
    if d and agora - datetime.strptime(d["atualizado"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) < timedelta(days=30):
        return False
    if d:
        ano = d["anos"][-1] + 1
        try:
            novo = ler_ano(ine, ano)
        except ValueError:
            novo = None                                      # O ano ainda não saiu
        if novo:
            d["anos"].append(ano)
            for k, v in novo.items():
                d["lugares"][k].append(v)
    else:
        anos = list(range(2014, 2024))
        lidos = [ler_ano(ine, a) for a in anos]
        d = {"fonte": "INE, População estrangeira com estatuto legal de residente, com os registos da AIMA", "url": "https://www.ine.pt/xurl/indx/0013219/PT", "atualizado": "", "anos": anos, "nacionalidades": ORDEM,
             "lugares": {k: [x[k] for x in lidos] for k in sorted(lidos[0])}}
    d["atualizado"] = agora.strftime("%Y-%m-%dT%H:%MZ")
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return True
