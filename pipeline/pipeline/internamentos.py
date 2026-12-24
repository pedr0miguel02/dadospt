"""Porque se vai parar ao hospital: internamentos, dias de internamento, óbitos e episódios de ambulatório, por motivo, idade e sexo.

Portal da Transparência do SNS, «Morbilidade e Mortalidade Hospitalar»: episódios dos 43 hospitais e unidades locais de saúde do
Continente, pelo capítulo do diagnóstico principal (ICD-10-CM). O portal avisa que a codificação de alguns hospitais chega atrasada, o
que baixa os meses mais recentes: só se guardam os anos civis fechados há 18 meses ou mais. Somas tal como o portal as faz.

Saída: data/temas/internamentos.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from . import sns
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "internamentos.json"
BASE = "morbilidade_mortalidade_hospit"
IDADES = ["[0-1[", "[1-5[", "[5-15[", "[15-25[", "[25-45[", "[45-65[", "[65-120["]
CAMPOS = ["internamentos", "dias_internamentos", "obitos", "ambulatorios"]
FOLGA = 18  # meses entre o fim do ano e o último mês publicado


def anos_fechados(primeiro: str, ultimo: str) -> list[str]:
    a, m = int(ultimo[:4]), int(ultimo[5:7])
    return [str(x) for x in range(int(primeiro), a + 1) if (a - x) * 12 + m - 12 >= FOLGA]


def montar(por_idade: dict[str, list[dict]], por_hospital: dict[str, list[dict]]) -> dict:
    anos = sorted(por_idade)
    nomes = {r["cod_capitulo"]: r["desc_capitulo"] for l in por_hospital.values() for r in l}
    caps = sorted(nomes)
    k = {c: i for i, c in enumerate(caps)}
    vazio = lambda: [[[0] * len(CAMPOS) for _ in caps] for _ in IDADES]  # noqa: E731
    cubo: dict[str, dict[str, list]] = {}
    meses: list[list[int]] = [[0] * (12 * len(anos)) for _ in caps]
    for j, a in enumerate(anos):
        cubo[a] = {}
        for r in por_idade[a]:
            linha = cubo[a].setdefault(r["sexo"], vazio())[IDADES.index(r["faixa_etaria"])][k[r["cod_capitulo"]]]
            for i, c in enumerate(CAMPOS):
                linha[i] += int(r[c] or 0)
            meses[k[r["cod_capitulo"]]][12 * j + int(str(r["periodo"])[5:7]) - 1] += int(r["internamentos"] or 0)
    # Sem sexo indicado são umas dezenas de episódios em centenas de milhares: contam nos totais, não nos homens nem nas mulheres
    hosp = sorted({(r["instituicao"], r["regiao"]) for r in por_hospital[anos[-1]]})
    onde = {h[0]: i for i, h in enumerate(hosp)}
    por: dict[str, list] = {}
    for a in anos:
        por[a] = [[[0, 0] for _ in caps] for _ in hosp]
        for r in por_hospital[a]:
            if r["instituicao"] in onde:
                por[a][onde[r["instituicao"]]][k[r["cod_capitulo"]]] = [int(r["internamentos"] or 0), int(r["ambulatorios"] or 0)]
    return {"anos": anos, "capitulos": [[c, nomes[c]] for c in caps], "idades": IDADES, "cubo": cubo, "meses": meses, "hospitais": [list(h) for h in hosp], "porHospital": por}


def conferir(d: dict) -> None:
    if len(d["capitulos"]) < 20 or len(d["hospitais"]) < 38:
        raise ValueError(f"{len(d['capitulos'])} motivos e {len(d['hospitais'])} hospitais")
    for j, a in enumerate(d["anos"]):
        t = sum(c[0] for s in d["cubo"][a].values() for i in s for c in i)
        if not 600_000 < t < 1_100_000:
            raise ValueError(f"{a}: {t} internamentos")
        if t != sum(m[12 * j + i] for m in d["meses"] for i in range(12)):
            raise ValueError(f"{a}: os meses não somam o ano")
        if a == d["anos"][-1] and t != sum(c[0] for h in d["porHospital"][a] for c in h):
            raise ValueError(f"{a}: os hospitais não somam o total")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=180)
    marca = sns.alterada(http, BASE)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes.get("alterada") == marca and not forcar:
        print("Internamentos: sem dados novos.")
        return False
    ultimo = sns.ultimo_periodo(http, BASE)
    por_idade, por_hospital = {}, {}
    for a in anos_fechados("2021", ultimo):
        quando = f"periodo>=date'{a}-01' and periodo<=date'{a}-12'"
        por_idade[a] = sns.somar(http, BASE, CAMPOS, ["periodo", "cod_capitulo", "faixa_etaria", "sexo"], quando)
        por_hospital[a] = sns.somar(http, BASE, CAMPOS, ["instituicao", "regiao", "cod_capitulo", "desc_capitulo"], quando)
    dados = montar(por_idade, por_hospital)
    conferir(dados)
    dados = {"alterada": marca, "ultimoMes": ultimo[:7], "fonte": "Portal da Transparência do SNS", "url": sns.PAGINA.format(BASE), "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **dados}
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Internamentos: {dados['anos'][0]} a {dados['anos'][-1]}, {len(dados['capitulos'])} motivos, {len(dados['hospitais'])} hospitais.")
    return True
