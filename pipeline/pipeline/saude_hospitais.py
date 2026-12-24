"""Os hospitais e as unidades locais de saúde do SNS, com os indicadores de acesso de cada um.

Do Portal da Transparência do SNS (os mesmos conjuntos de dados que o site já usa noutras páginas),
o mês mais recente de cada indicador publicado por instituição, com a localização da instituição:

- primeiras consultas de especialidade feitas dentro do tempo máximo de resposta garantido (%);
- doentes inscritos para cirurgia dentro do tempo máximo de resposta garantido (%);
- demora média antes da cirurgia programada (dias);
- cirurgias feitas em ambulatório, entre os procedimentos que o permitem (%);
- taxa de ocupação do internamento (%).

Os valores entram como o SNS os publica (não se calculam percentagens a partir das contagens).
Lê-se no máximo uma vez por dia.

Saída: data/autarquias/saude-hospitais.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "saude-hospitais.json"
API = "https://transparencia.sns.gov.pt/api/records/1.0/search/"
PAGINA = "https://transparencia.sns.gov.pt/explore/dataset/{}/"
HORAS = 2

# id, conjunto, campo, nome, unidade, casas, polaridade, descrição
INDICADORES = [
    ("consultas", "consultas-em-tempo-real", "1as_consultas_realizadas_em_tempo_adequado",
     "Primeiras consultas a tempo", "%", 1, "mais_melhor",
     "As primeiras consultas de especialidade feitas dentro do tempo máximo de resposta garantido, em percentagem das primeiras consultas."),
    ("cirurgia_tmrg", "inscritos-em-lic-dentro-do-tmrg-180-dias", "de_inscritos_em_lic_dentro_do_tmrg",
     "Espera por cirurgia dentro do prazo", "%", 1, "mais_melhor",
     "Os doentes inscritos para cirurgia que ainda estão dentro do tempo máximo de resposta garantido, em percentagem dos inscritos."),
    ("demora_cirurgia", "demora-media-antes-da-cirurgia", "demora_media_antes_da_cirurgia",
     "Dias de internamento antes da cirurgia", "dias", 2, "menos_melhor",
     "Os dias que, em média, um doente internado para uma cirurgia programada espera no hospital até ser operado."),
    ("ambulatorio", "cirurgias-em-ambulatorio", "cir_ambulatorio_gdh_para_procedimentos_ambulatorizaveis",
     "Cirurgias em ambulatório", "%", 1, "mais_melhor",
     "As cirurgias feitas sem internamento (o doente vai para casa no mesmo dia), entre os procedimentos que o permitem."),
    ("ocupacao", "ocupacao-do-internamento", "taxa_anual_de_ocupacao_em_internamento",
     "Ocupação do internamento", "%", 1, "neutra",
     "As camas de internamento ocupadas, em percentagem das camas disponíveis, nos últimos doze meses."),
]


def _coordenadas(v) -> tuple[float, float] | None:
    if isinstance(v, list) and len(v) == 2:
        return float(v[0]), float(v[1])
    if isinstance(v, dict) and "lat" in v and "lon" in v:
        return float(v["lat"]), float(v["lon"])
    return None


def limpar_nome(nome: str) -> str:
    """"Unidade Local de Saúde da Guarda, EPE" → "Unidade Local de Saúde da Guarda"; espaços repetidos fora."""
    n = re.sub(r"\s+", " ", nome or "").strip().rstrip(",")
    return re.sub(r",\s*(EPE|E\.P\.E\.|PPP|SA|S\.A\.)$", "", n).strip()


def ler(registos: list[dict], campo: str) -> dict[str, dict]:
    """{instituição: {r, lat, lon, v}} dos registos de um mês."""
    out: dict[str, dict] = {}
    for r in registos:
        f = r.get("fields") or r
        v = f.get(campo)
        nome = limpar_nome(f.get("instituicao") or "")
        xy = _coordenadas(f.get("localizacao_geografica"))
        if v is None or not nome or not xy:
            continue
        out[nome] = {"r": (f.get("regiao") or "").replace("Região de Saúde do ", "").replace("Região de Saúde ", "").strip(), "lat": round(xy[0], 5), "lon": round(xy[1], 5), "v": float(v)}
    return out


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    agora = datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("atualizado"):
        lido = datetime.strptime(antigo["atualizado"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        if agora - lido < timedelta(hours=HORAS):
            print(f"Hospitais do SNS: lidos há menos de {HORAS} horas.")
            return False
    cliente = cliente or Cliente(tempo_limite=90)
    instituicoes: dict[str, dict] = {}
    indicadores = []
    for ident, conjunto, campo, nome, unidade, casas, polaridade, descricao in INDICADORES:
        ultimo = json.loads(cliente.obter(API, params={"dataset": conjunto, "rows": 1, "sort": "tempo"}).texto)
        recs = ultimo.get("records") or []
        if not recs:
            print(f"  {conjunto}: sem registos")
            continue
        periodo = (recs[0].get("fields") or {}).get("tempo")
        mes = json.loads(cliente.obter(API, params={"dataset": conjunto, "rows": 500, "refine.tempo": periodo}).texto)
        valores = ler(mes.get("records") or [], campo)
        if len(valores) < 20:
            print(f"  {conjunto}: só {len(valores)} instituições em {periodo}")
            continue
        for n, x in valores.items():
            i = instituicoes.setdefault(n, {"n": n, "r": x["r"], "lat": x["lat"], "lon": x["lon"], "v": {}})
            i["v"][ident] = x["v"]
        indicadores.append({"id": ident, "nome": nome, "unidade": unidade, "casas": casas, "polaridade": polaridade,
                            "descricao": descricao, "periodo": periodo, "url": PAGINA.format(conjunto)})
    if len(indicadores) < 3:
        raise ValueError(f"Hospitais do SNS: só {len(indicadores)} indicadores")
    _gravar(SAIDA, {
        "indicadores": indicadores,
        "instituicoes": sorted(instituicoes.values(), key=lambda x: x["n"]),
        "fonte": "Portal da Transparência do SNS",
        "url": "https://transparencia.sns.gov.pt/",
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Hospitais do SNS: {len(instituicoes)} instituições, {len(indicadores)} indicadores.")
    return True
