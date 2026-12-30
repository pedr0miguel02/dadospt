"""Voos por dia no espaço aéreo sob responsabilidade portuguesa (página /espaco-aereo): EUROCONTROL.

O EUROCONTROL (Performance Review Unit) publica todos os meses, desde 2013, o número de voos que passaram em cada região de
informação de voo (FIR), dia a dia. Portugal tem duas: Lisboa, com o continente e a Madeira, e Santa Maria, com os Açores e uma
grande parte do Atlântico Norte. O ficheiro tem todos os países e quase duzentos megabytes por comprimir: lê-se em corrente.
Saída: data/transportes/espaco-aereo.json, com uma lista de voos por dia a partir de «inicio», sem falhas de dias.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Iterable

from .folhas import Livro
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "transportes" / "espaco-aereo.json"
FICHEIRO = "https://www.eurocontrol.int/performance/data/download/xls/En-Route_ATFM_Delay_FIR.xlsx"
INTERVALO = timedelta(days=6)
FIR = {"Portugal Continental": "lisboa", "Portugal Santa Maria": "santaMaria"}
MAXIMO = 80 * 1024 * 1024


def _dia(valor: object) -> date:
    """O Excel guarda as datas como número de dias desde 30 de dezembro de 1899."""
    if isinstance(valor, float):
        return date(1899, 12, 30) + timedelta(days=int(valor))
    return date.fromisoformat(str(valor)[:10])


def montar(linhas: Iterable[list]) -> dict:
    cab: list[str] | None = None
    voos: dict[str, dict[date, int]] = {v: {} for v in FIR.values()}
    for r in linhas:
        if cab is None:
            if "FLT_DATE" in r:
                cab = [str(x) for x in r]
                i_dia, i_nome, i_tipo, i_voos = (cab.index(c) for c in ("FLT_DATE", "ENTITY_NAME", "ENTITY_TYPE", "FLT_ERT_1"))
            continue
        if len(r) <= i_voos or r[i_nome] not in FIR or r[i_tipo] != "COUNTRY (FIR)" or r[i_voos] is None:
            continue
        d, n = _dia(r[i_dia]), float(r[i_voos])
        s = voos[FIR[r[i_nome]]]
        if n != int(n) or n < 0 or d in s:
            raise ValueError(f"Espaço aéreo: valor inesperado em {r[i_nome]}, {d}: {r[i_voos]}")
        s[d] = int(n)
    if cab is None or not all(voos.values()):
        raise ValueError("Espaço aéreo: o ficheiro do EUROCONTROL mudou de forma")
    inicio, fim = min(min(s) for s in voos.values()), max(max(s) for s in voos.values())
    dias = [inicio + timedelta(days=i) for i in range((fim - inicio).days + 1)]
    for nome, s in voos.items():
        faltam = [d for d in dias if d not in s]
        if faltam:
            raise ValueError(f"Espaço aéreo: faltam {len(faltam)} dias em {nome}, o primeiro é {faltam[0]}")
    return {"inicio": inicio.isoformat(), "fim": fim.isoformat(), **{n: [s[d] for d in dias] for n, s in voos.items()}}


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    from .parlamento import _gravar

    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("verificado"):
        visto = datetime.fromisoformat(antigo["verificado"].replace("Z", "+00:00"))
        # Sai uma vez por mês, com os dados até ao fim do mês anterior: quem já o tem espera pelo mês seguinte
        em_dia = date.fromisoformat(antigo["fim"]) >= agora.date().replace(day=1) - timedelta(days=1)
        if em_dia or agora - visto < INTERVALO:
            print("Espaço aéreo: sem dados novos à espera; nada a fazer.")
            return False
    r = (cliente or Cliente(tempo_limite=300)).obter(FICHEIRO, tamanho_maximo=MAXIMO)
    dados = montar(Livro(r.conteudo).linhas("DATA"))
    if antigo.get("fim", "") > dados["fim"]:
        raise ValueError(f"Espaço aéreo: o ficheiro novo acaba em {dados['fim']}, antes do que já existe")
    mudou = {k: antigo.get(k) for k in dados} != dados
    tempo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    _gravar(SAIDA, {**dados, "fonte": "EUROCONTROL, Performance Review Unit", "atualizado": tempo if mudou or not antigo.get("atualizado") else antigo["atualizado"], "verificado": tempo})
    print(f"Espaço aéreo: voos por dia de {dados['inicio']} a {dados['fim']}{' (mudou)' if mudou else ''}.")
    return mudou
