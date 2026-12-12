"""Indicadores do Eurostat sem página própria no site: cópias guardadas dos valores.

A lista está em catalogo/eurostat-indicadores.json, escolhida à mão, com o nome, o tema e o assunto
em português (o Eurostat só publica em inglês, francês e alemão). Cada indicador é:

- uma "tabela principal" do Eurostat (ex.: sdg_01_10), com um valor por país e por ano; ou
- uma consulta a uma base de dados (ex.: ei_bssi_m_r2 com indic=BS-ESI-I), para as séries mensais e
  trimestrais, que nas tabelas principais só têm os últimos 12 períodos.

    python -m pipeline eurostat                 # atualiza as cópias que o Eurostat mudou
    python -m pipeline eurostat --minutos 10    # no máximo 10 minutos

As cópias ficam em data/eurostat/<código>.json, com os valores dos 27 países, da União Europeia e
da área do euro, tal como o Eurostat os publica (JSON-stat compactado). A data de atualização de
cada tabela ou base de dados vem do índice do Eurostat
(https://ec.europa.eu/eurostat/api/dissemination/catalogue/toc/txt); só se pede outra vez o que o
Eurostat atualizou desde a última leitura (ou cuja consulta mudou no catálogo). O site mostra a
cópia logo que a página abre e confirma no Eurostat se já há valores mais recentes.

Fonte: Eurostat. Reutilização autorizada com indicação da fonte (Decisão 2011/833/UE da Comissão).
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import re
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente, FonteIndisponivel, PedidoInvalido

URL_INDICE = "https://ec.europa.eu/eurostat/api/dissemination/catalogue/toc/txt"
URL_DADOS = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{codigo}"
CATALOGO = Path("catalogo") / "eurostat-indicadores.json"
PASTA = Path("data") / "eurostat"

# Os 27 países da União Europeia, a União e a área do euro (o resto fica de fora das cópias)
PAISES_UE = ["BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU",
             "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE"]
AGREGADOS = ["EU27_2020", "EA21", "EA20", "EA"]
# Sinais que o site usa: quebra de série (b), provisório (p), estimado (e), previsão (f) e valor
# imputado pelo Eurostat (i). Os outros ("definição diferente", "pouco fiável"…) não se guardam.
SINAIS = set("bpefi")
# Abaixo desta proporção de células com valor, os valores guardam-se por posição ({"12": 3.4});
# acima, numa lista com null onde não há valor (mais pequena).
DENSIDADE_LISTA = 0.3


def datas_do_indice(texto: str) -> dict[str, str]:
    """Data da última atualização de cada tabela e base de dados do índice do Eurostat."""
    datas: dict[str, str] = {}
    for linha in list(csv.reader(io.StringIO(texto), delimiter="\t"))[1:]:
        if len(linha) >= 4 and linha[2].strip() in ("table", "dataset"):
            datas.setdefault(linha[1].strip().lower(), linha[3].strip())
    return datas


def fonte_de(ind: dict) -> str:
    return (ind.get("tabela") or ind["dataset"]).lower()


def pedido_de(ind: dict) -> tuple[str, list[tuple[str, str]]]:
    """Endereço e parâmetros do pedido ao Eurostat (só os países da UE e os agregados)."""
    params: list[tuple[str, str]] = [("lang", "EN")]
    if ind.get("tabela"):
        return URL_DADOS.format(codigo=ind["tabela"]), params
    for k, v in (ind.get("filtros") or {}).items():
        for x in v if isinstance(v, list) else [v]:
            params.append((k, x))
    for g in PAISES_UE + AGREGADOS:
        params.append(("geo", g))
    if ind.get("desde"):
        params.append(("sinceTimePeriod", ind["desde"]))
    return URL_DADOS.format(codigo=ind["dataset"]), params


def assinatura(ind: dict) -> str:
    """Muda quando muda a consulta no catálogo (a cópia tem de ser pedida outra vez)."""
    url, params = pedido_de(ind)
    return hashlib.sha1(json.dumps([url, params]).encode()).hexdigest()[:12]


def compactar(doc: dict) -> dict | None:
    """Só os países da UE, a União e a área do euro; None se não houver Portugal."""
    ids = doc["id"]
    tamanhos = doc["size"]
    dims = {k: doc["dimension"][k] for k in ids}
    if "geo" not in dims or "time" not in dims:
        return None
    geo_idx = dims["geo"]["category"]["index"]
    if "PT" not in geo_idx:
        return None
    manter = [g for g in PAISES_UE + AGREGADOS if g in geo_idx]
    # Índices antigos → novos, dimensão a dimensão (só a geo muda)
    antigos = {k: sorted(dims[k]["category"]["index"].items(), key=lambda x: x[1]) for k in ids}
    novos_geo = {g: i for i, g in enumerate(manter)}
    novos_tamanhos = [len(manter) if k == "geo" else tamanhos[j] for j, k in enumerate(ids)]
    valores: dict[int, float] = {}
    estados: dict[str, str] = {}
    pos_geo = ids.index("geo")

    def novo_indice(antigo: int) -> int | None:
        coords = []
        resto = antigo
        for t in reversed(tamanhos):
            coords.append(resto % t)
            resto //= t
        coords.reverse()
        geo_cod = antigos["geo"][coords[pos_geo]][0]
        if geo_cod not in novos_geo:
            return None
        coords[pos_geo] = novos_geo[geo_cod]
        n = 0
        for c, t in zip(coords, novos_tamanhos):
            n = n * t + c
        return n

    brutos = doc.get("value") or {}
    if isinstance(brutos, list):
        brutos = {str(i): v for i, v in enumerate(brutos) if v is not None}
    for k, v in brutos.items():
        n = novo_indice(int(k))
        if n is not None and v is not None:
            valores[n] = v
    for k, v in (doc.get("status") or {}).items():
        n = novo_indice(int(k))
        sinais = "".join(c for c in str(v).split("|")[0] if c in SINAIS)
        if n is not None and sinais:
            estados[str(n)] = sinais
    total = 1
    for t in novos_tamanhos:
        total *= t
    if total and len(valores) / total >= DENSIDADE_LISTA:
        lista: list[float | None] = [None] * total
        for n, v in valores.items():
            lista[n] = v
        valores_saida: list[float | None] | dict[str, float] = lista
    else:
        valores_saida = {str(n): v for n, v in sorted(valores.items())}
    dimensoes = []
    for k in ids:
        cat = dims[k]["category"]
        codigos = manter if k == "geo" else [c for c, _ in antigos[k]]
        dimensoes.append({"id": k, "nome": dims[k].get("label", k), "categorias": [[c, cat.get("label", {}).get(c, c)] for c in codigos]})
    return {
        "titulo": doc.get("label", ""),
        "atualizado": doc.get("updated", ""),
        "dimensoes": dimensoes,
        "valores": valores_saida,
        "estados": estados,
    }


def _gravar(caminho: Path, dados: dict) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=caminho.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
    os.chmod(tmp, 0o644)
    os.replace(tmp, caminho)


def _ler(caminho: Path) -> dict | None:
    try:
        return json.loads(caminho.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def ler_catalogo(raiz: Path) -> dict[str, dict]:
    return json.loads((raiz / CATALOGO).read_text(encoding="utf-8"))["indicadores"]


def atualizar(raiz: Path, minutos: float = 15, cliente_fabrica=Cliente) -> dict:
    """Atualiza as cópias dos indicadores que o Eurostat atualizou desde a última leitura."""
    fim = time.monotonic() + minutos * 60
    catalogo = ler_catalogo(raiz)
    contas = {"indicadores": len(catalogo), "gravados": 0, "iguais": 0, "sem_portugal": 0, "sem_resposta": 0, "retirados": 0}
    pasta = raiz / PASTA
    for f in pasta.glob("*.json") if pasta.exists() else []:
        if f.stem not in catalogo:
            f.unlink()
            contas["retirados"] += 1
    with cliente_fabrica() as cliente:
        datas = datas_do_indice(cliente.obter(URL_INDICE, params={"lang": "en"}).texto)
        if len(datas) < 1000:
            raise FonteIndisponivel(f"índice do Eurostat com só {len(datas)} tabelas e bases de dados")
        for codigo, ind in catalogo.items():
            if time.monotonic() > fim:
                break
            data = datas.get(fonte_de(ind), "")
            pedido = assinatura(ind)
            atual = _ler(pasta / f"{codigo}.json")
            if atual and data and atual.get("indice_atualizado") == data and atual.get("pedido") == pedido:
                contas["iguais"] += 1
                continue
            url, params = pedido_de(ind)
            try:
                doc = json.loads(cliente.obter(url, params=params).texto)
            except (FonteIndisponivel, PedidoInvalido, ValueError):
                contas["sem_resposta"] += 1
                continue
            dados = compactar(doc) if "dimension" in doc else None
            if dados is None:
                contas["sem_portugal"] += 1
                continue
            dados.update({
                "codigo": codigo,
                "fonte": fonte_de(ind),
                "indice_atualizado": data,
                "pedido": pedido,
                "lido": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            })
            _gravar(pasta / f"{codigo}.json", dados)
            contas["gravados"] += 1
    return contas
