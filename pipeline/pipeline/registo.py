"""Quando é que cada recolha correu bem pela última vez.

Uma recolha que falha deixa ficar os dados anteriores e um aviso no registo da execução, que ninguém lê. E há fontes que passam
meses sem publicar nada, por isso a data dos dados não chega para saber se a recolha está parada. Aqui fica, para cada uma, a hora
do último sucesso (ter perguntado à fonte e não haver nada de novo também conta) e, se estiver a falhar, desde quando e porquê.

O «Resumo das falhas» (.github/workflows/resumo-falhas.yml) lê este ficheiro todas as manhãs e avisa quando uma recolha está há
mais de quatro dias sem correr bem. O site não o usa.

Saída: data/recolhas.json: {recolha: {"descricao", "sucesso", "falha_desde"?, "erro"?}}.
"""

from __future__ import annotations

import json
import tempfile
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

FICHEIRO = Path(__file__).resolve().parents[2] / "data" / "recolhas.json"

# Os passos da recolha diária que não são «extras» (esses registam-se um a um, em extras.py)
PASSOS = {
    "imi": "Taxas de IMI (Portal das Finanças)",
    "parlamento": "Parlamento (dados abertos da Assembleia da República)",
    "parlamento-europeu": "Parlamento Europeu (eurodeputados e votações)",
    "organizacoes": "NATO e ONU",
    "contratos": "Contratos públicos (Portal BASE)",
    "contratos-base": "Contratos dos últimos dias (Portal BASE)",
    "contratos-conferir": "Conferência dos números dos contratos públicos",
    "fundos": "Fundos europeus: PRR e Portugal 2030 (dados.gov.pt)",
    "meteorologia": "Meteorologia (IPMA)",
    "financas-locais": "Finanças das câmaras (DGAL)",
    "paises": "Fichas dos países da União Europeia",
    "eurostat": "Indicadores do Eurostat sem página própria",
    "bportugal": "Indicadores do Banco de Portugal sem página própria",
    "fontes": "Indicadores do BCE, da Comissão Europeia, do SNS, da OCDE e do Banco Mundial",
    "filtros": "Filtros de cada indicador (Eurostat, INE e Banco de Portugal)",
}


def regista(nome: str, descricao: str, erro: str | None = None, ficheiro: Path | None = None, agora: datetime | None = None) -> None:
    ficheiro = ficheiro or FICHEIRO
    with _um_de_cada_vez(ficheiro):
        _regista(nome, descricao, erro, ficheiro, agora)


def a_falhar(nome: str, ficheiro: Path | None = None) -> bool:
    """Se esse passo falhou da última vez que correu."""
    try:
        return "falha_desde" in json.loads((ficheiro or FICHEIRO).read_text(encoding="utf-8")).get(nome, {})
    except (OSError, ValueError):
        return False


@contextmanager
def _um_de_cada_vez(ficheiro: Path):
    """Há passos da recolha que correm ao mesmo tempo (contratos-base): sem isto, um apagava o registo do outro."""
    try:
        import fcntl
    except ImportError:  # no Windows não há; aí os passos correm um de cada vez
        yield
        return
    with open(Path(tempfile.gettempdir()) / f"{ficheiro.name}.tranca", "w") as t:
        fcntl.flock(t, fcntl.LOCK_EX)
        yield


def _regista(nome: str, descricao: str, erro: str | None, ficheiro: Path, agora: datetime | None) -> None:
    hora = (agora or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%MZ")
    try:
        tudo = json.loads(ficheiro.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        tudo = {}
    antes = tudo.get(nome, {})
    if erro is None:
        tudo[nome] = {"descricao": descricao, "sucesso": hora}
    else:
        tudo[nome] = {"descricao": descricao, "sucesso": antes.get("sucesso"), "falha_desde": antes.get("falha_desde") or hora, "erro": " ".join(erro.split())[:200]}
    ficheiro.write_text(json.dumps(dict(sorted(tudo.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
