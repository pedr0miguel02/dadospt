"""Indicadores de outras fontes sem página própria no site: BCE, Comissão Europeia, SNS, OCDE e
Banco Mundial. Cópias guardadas dos valores.

A lista está em catalogo/fontes-indicadores.json, escolhida à mão: cada indicador diz o adaptador
do pipeline que o lê (os mesmos das páginas do site), os parâmetros do pedido, o seletor que
isola a série e a escala. Indicadores parecidos formam grupos (ex.: o câmbio do euro face a
outras moedas), que o site mostra como um só, com uma escolha na página.

    python -m pipeline fontes                   # lê todas as fontes e grava as cópias que mudaram
    python -m pipeline fontes --minutos 5

As cópias ficam em data/fontes/<id>.json, no mesmo formato das do Banco de Portugal (períodos no
formato do site, sinais "p" provisório e "b" quebra de série). Os pedidos iguais fazem-se uma só
vez. Só se grava um ficheiro quando os valores mudam. Os valores que a fonte marca como estimativa
ficam de fora (regra do projeto, ver adapters.selecionar).
"""

from __future__ import annotations

import json
import os
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

from . import periodos
from .adapters import Contexto, RespostaInesperada, chave_pedido, obter_adaptador, selecionar
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

CATALOGO = Path("catalogo") / "fontes-indicadores.json"
PASTA = Path("data") / "fontes"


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


def atualizar(raiz: Path, minutos: float = 5, cliente_fabrica=Cliente) -> dict:
    """Lê cada pedido uma vez e grava as cópias dos indicadores cujos valores mudaram."""
    fim = time.monotonic() + minutos * 60
    catalogo = ler_catalogo(raiz)
    contas = {"indicadores": len(catalogo), "gravados": 0, "iguais": 0, "sem_valores": 0, "sem_resposta": 0, "retirados": 0}
    pasta = raiz / PASTA
    for f in pasta.glob("*.json") if pasta.exists() else []:
        if f.stem not in catalogo:
            f.unlink()
            contas["retirados"] += 1
    contexto = Contexto(pasta_catalogo=raiz / "catalogo")
    tabelas: dict[str, object] = {}
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with cliente_fabrica() as cliente:
        for codigo, ind in catalogo.items():
            if time.monotonic() > fim:
                break
            chave = chave_pedido(ind["adaptador"], ind.get("parametros") or {})
            if chave not in tabelas:
                try:
                    tabelas[chave] = obter_adaptador(ind["adaptador"])(cliente, ind.get("parametros") or {}, contexto)
                except (FonteIndisponivel, PedidoInvalido, RespostaInesperada, ValueError) as e:
                    tabelas[chave] = e
            tabela = tabelas[chave]
            if isinstance(tabela, Exception):
                contas["sem_resposta"] += 1
                continue
            try:
                obs = selecionar(tabela, ind.get("seletor") or {}, ind["freq"], float(ind.get("escala") or 1.0))
            except RespostaInesperada:
                contas["sem_valores"] += 1
                continue
            obs = sorted((o for o in obs if o.valor is not None), key=lambda o: periodos.chave(o.periodo, ind["freq"]))
            pontos = [[o.periodo, o.valor, ("p" if o.provisorio else "") + ("b" if o.quebra else "")] for o in obs]
            if not pontos:
                contas["sem_valores"] += 1
                continue
            atual = _ler(pasta / f"{codigo}.json")
            if atual and atual.get("pontos") == pontos:
                contas["iguais"] += 1
                continue
            _gravar(pasta / f"{codigo}.json", {
                "serie": codigo,
                "titulo": ind.get("serie_fonte", ""),
                "freq": ind["freq"],
                "unidade": ind.get("unidade", ""),
                "entidade": ind.get("entidade", ""),
                "url": ind.get("url_publica", ""),
                "atualizado": agora,
                "lido": agora,
                "pontos": pontos,
            })
            contas["gravados"] += 1
    return contas
