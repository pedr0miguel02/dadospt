"""O alojamento local no continente, a partir do Registo Nacional de Alojamento Local (RNAL).

O Turismo de Portugal publica em dados abertos (licença CC BY 4.0) todos os estabelecimentos de
alojamento local registados, com a modalidade, a capacidade (utentes), a data do registo e a
freguesia. Daqui guardam-se só contagens e somas: por concelho, por freguesia, por modalidade e
por ano de registo. Nenhum nome, morada ou localização de um estabelecimento entra nos dados do
site (muitos são casas de particulares).

O registo só tem os estabelecimentos ativos: os que fecharam saem dele. Por isso, a contagem por ano
de registo conta os que se registaram nesse ano e continuam abertos, e não todos os que abriram.

O ficheiro tem uns 40 MB: lê-se no máximo uma vez por dia.

Saída: data/autarquias/alojamento-local.json.
"""

from __future__ import annotations

import csv
import io
import json
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "alojamento-local.json"
# O portal de dados abertos do Turismo de Portugal (dadosabertos.turismodeportugal.pt) entrega os
# ficheiros a partir do ArcGIS Hub; pede-se lá diretamente, sem passar pelo redirecionamento.
URL_CSV = "https://hub.arcgis.com/api/v3/datasets/4e62eb1977564991bd01e61d7aa8266f_6/downloads/data?format=csv&spatialRefId=3857&where=1%3D1"
PAGINA = "https://dadosabertos.turismodeportugal.pt/datasets/turismoportugal::estabelecimentos-de-alojamento-local"
HORAS_ENTRE_LEITURAS = 20
MINIMO = 50_000

MODALIDADES = {
    "Apartamento": "Apartamento",
    "Moradia": "Moradia",
    "Quartos": "Quartos",
    "EstabelecimentoHospedagem": "Estabelecimento de hospedagem",
    "EstabelecimentoHospedagemHostel": "Hostel",
}


class RegistoInvalido(ValueError):
    pass


def agregar(texto: str, hoje: datetime | None = None) -> dict:
    hoje = hoje or datetime.now(timezone.utc)
    leitor = csv.DictReader(io.StringIO(texto.lstrip("﻿")))
    precisa = {"DataRegisto", "Modalidade", "NrUtentes", "DTMNFR", "Freguesia", "Concelho"}
    if not leitor.fieldnames or not precisa <= set(leitor.fieldnames):
        raise RegistoInvalido(f"colunas inesperadas: {leitor.fieldnames}")

    total = utentes = 0
    por_modalidade: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    por_concelho: dict[str, dict] = {}
    por_freguesia: dict[str, dict] = {}
    por_ano: Counter[str] = Counter()
    por_mes: Counter[str] = Counter()
    ultimo_registo = ""
    limite_meses = (hoje - timedelta(days=760)).strftime("%Y-%m")
    for r in leitor:
        cod = (r["DTMNFR"] or "").strip()
        if len(cod) != 6 or not cod.isdigit():
            continue
        try:
            u = int((r["NrUtentes"] or "0").strip() or 0)
        except ValueError:
            u = 0
        mod = MODALIDADES.get((r["Modalidade"] or "").strip(), "Outra")
        data = (r["DataRegisto"] or "").strip()[:10].replace("/", "-")
        total += 1
        utentes += u
        por_modalidade[mod][0] += 1
        por_modalidade[mod][1] += u
        c = por_concelho.setdefault(cod[:4], {"nome": r["Concelho"].strip(), "n": 0, "utentes": 0, "mod": Counter()})
        c["n"] += 1
        c["utentes"] += u
        c["mod"][mod] += 1
        f = por_freguesia.setdefault(cod, {"nome": r["Freguesia"].strip(), "concelho": cod[:4], "n": 0, "utentes": 0})
        f["n"] += 1
        f["utentes"] += u
        if len(data) == 10 and data[:4].isdigit():
            ano = data[:4]
            por_ano["antes de 2008" if ano < "2008" else ano] += 1
            if data[:7] >= limite_meses:
                por_mes[data[:7]] += 1
            ultimo_registo = max(ultimo_registo, data)

    if total < MINIMO:
        raise RegistoInvalido(f"só {total} estabelecimentos")
    if len(por_concelho) < 250:
        raise RegistoInvalido(f"só {len(por_concelho)} concelhos")
    anos = sorted(k for k in por_ano if k[0].isdigit())
    return {
        "total": total,
        "utentes": utentes,
        "ultimo_registo": ultimo_registo,
        "modalidades": [{"nome": k, "n": v[0], "utentes": v[1]} for k, v in sorted(por_modalidade.items(), key=lambda kv: -kv[1][0])],
        "concelhos": {
            k: {"nome": v["nome"], "n": v["n"], "utentes": v["utentes"], "mod": dict(v["mod"])}
            for k, v in sorted(por_concelho.items())
        },
        # Só as freguesias com pelo menos 20 estabelecimentos (as outras não entram nas listas do site)
        "freguesias": {k: v for k, v in sorted(por_freguesia.items()) if v["n"] >= 20},
        "freguesias_com_al": len(por_freguesia),
        "por_ano": [{"ano": "antes de 2008", "n": por_ano.get("antes de 2008", 0)}] + [{"ano": a, "n": por_ano[a]} for a in anos],
        "por_mes": [{"mes": m, "n": por_mes[m]} for m in sorted(por_mes)],
    }


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if not forcar and antigo.get("lido"):
        lido = datetime.strptime(antigo["lido"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        if agora - lido < timedelta(hours=HORAS_ENTRE_LEITURAS):
            print("Alojamento local: lido há menos de um dia; fica como está.")
            return False
    cliente = cliente or Cliente(tempo_limite=180)
    novo = agregar(cliente.obter(URL_CSV).texto, agora)
    carimbo = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    mudou = {k: antigo.get(k) for k in novo} != novo
    _gravar(SAIDA, {
        **novo,
        "fonte": "Turismo de Portugal, Registo Nacional de Alojamento Local (dados abertos)",
        "licenca": "CC BY 4.0",
        "pagina": PAGINA,
        "atualizado": carimbo if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "lido": carimbo,
    })
    print(f"Alojamento local: {novo['total']} estabelecimentos, {len(novo['concelhos'])} concelhos{' (mudou)' if mudou else ''}.")
    return mudou
