"""Catálogo completo dos indicadores do INE, para a base de dados do site (/base-de-dados).

Fonte: https://www.ine.pt/ine/xml_indic.jsp?opc=2&lang=PT — XML com todos os indicadores da base
de dados do INE (cerca de 13 300, incluindo os que deixaram de ser atualizados), com o tema, o
subtema, a descrição, o nível geográfico mais fino, a periodicidade, o último período e a data da
última atualização. É lento (perto de 20 MB): pede-se uma vez por semana (workflow
"Catálogo do INE").

Grava catalogo/ine-indicadores.json, compacto, com as listas repetidas (temas, periodicidades,
níveis geográficos, fontes) guardadas uma só vez e referidas por posição:

    {"fonte": ..., "extraido_em": "2026-12-01T02:03:23",
     "subtemas": [["Ambiente", "Resíduos"], ...], "periodicidades": [...], "niveis": [...],
     "fontes": [...],
     "indicadores": [[código, título, subtema, periodicidade, nível, último período,
                      última atualização (AAAA-MM-DD), fonte, dimensões], ...]}

"dimensões" é a parte da descrição do INE depois do título ("por Sexo e Grupo etário"), sem o
"por": é o que se pode escolher no quadro além do período e do território.

    python -m pipeline catalogo-ine                 # pede ao INE e grava
    python -m pipeline catalogo-ine --xml lista.xml # a partir de um ficheiro já descarregado
"""

from __future__ import annotations

import json
import os
import re
import tempfile
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

URL = "https://www.ine.pt/ine/xml_indic.jsp"
PARAMETROS = {"opc": "2", "lang": "PT"}
FICHEIRO = "ine-indicadores.json"
# Menos do que isto é uma resposta cortada ou avariada: não substitui o catálogo anterior.
MINIMO_INDICADORES = 10_000

_MESES_EN = {m: i for i, m in enumerate(
    ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], 1)}


class CatalogoInvalido(ValueError):
    pass


def _texto(e: ET.Element, caminho: str) -> str:
    x = e.find(caminho)
    return re.sub(r"\s+", " ", x.text).strip() if x is not None and x.text else ""


def _data_iso(ddmmaaaa: str) -> str:
    m = re.fullmatch(r"(\d{2})-(\d{2})-(\d{4})", ddmmaaaa)
    return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else ""


def _extraido_em(texto: str) -> str:
    """'Tuesday, 01 December 2026, 02:03:23.480 AM' → '2026-12-01T02:03:23'."""
    m = re.search(r"(\d{1,2}) (\w+) (\d{4}), (\d{1,2}):(\d{2}):(\d{2})(?:\.\d+)? (AM|PM)", texto)
    if not m or m.group(2) not in _MESES_EN:
        return ""
    hora = int(m.group(4)) % 12 + (12 if m.group(7) == "PM" else 0)
    return datetime(int(m.group(3)), _MESES_EN[m.group(2)], int(m.group(1)), hora, int(m.group(5)), int(m.group(6))).isoformat()


def _dimensoes(titulo: str, descricao: str) -> str:
    """'Taxa (%) por Sexo e Grupo etário; Anual - INE, Inquérito' → 'Sexo e Grupo etário'."""
    if not descricao.startswith(titulo):
        return ""
    resto = descricao[len(titulo):]
    if not resto.startswith(" por "):
        return ""
    return resto[len(" por "):].rsplit("; ", 1)[0].strip()


def ler(xml: str) -> dict:
    """Lê o XML do INE e devolve o catálogo compacto (ver o início do ficheiro)."""
    raiz = ET.fromstring(xml.strip())
    subtemas: dict[tuple[str, str], int] = {}
    periodicidades: dict[str, int] = {}
    niveis: dict[str, int] = {}
    fontes: dict[str, int] = {}

    def indice(tabela: dict, chave) -> int:
        return tabela.setdefault(chave, len(tabela))

    vistos: set[str] = set()
    indicadores = []
    for e in raiz.iter("indicator"):
        codigo = _texto(e, "varcd") or (e.get("id") or "").strip()
        if not re.fullmatch(r"\d{7}", codigo) or codigo in vistos:
            continue
        vistos.add(codigo)
        titulo = _texto(e, "title")
        periodicidade = _texto(e, "periodicity")
        periodicidade = periodicidade[:1].upper() + periodicidade[1:].lower() if periodicidade else ""
        indicadores.append([
            codigo,
            titulo,
            indice(subtemas, (_texto(e, "theme") or "Sem tema", _texto(e, "subtheme"))),
            indice(periodicidades, periodicidade),
            indice(niveis, _texto(e, "geo_lastlevel")),
            _texto(e, "dates/last_period_available"),
            _data_iso(_texto(e, "dates/last_update")),
            indice(fontes, _texto(e, "source")),
            _dimensoes(titulo, _texto(e, "description")),
        ])
    if len(indicadores) < MINIMO_INDICADORES:
        raise CatalogoInvalido(f"o INE devolveu só {len(indicadores)} indicadores (esperados mais de {MINIMO_INDICADORES})")
    indicadores.sort(key=lambda x: x[0])
    return {
        "fonte": f"{URL}?opc=2&lang=PT",
        "extraido_em": _extraido_em(_texto(raiz, "extraction_date")),
        "subtemas": [list(k) for k in subtemas],
        "periodicidades": list(periodicidades),
        "niveis": list(niveis),
        "fontes": list(fontes),
        "indicadores": indicadores,
    }


def como_texto(catalogo: dict) -> str:
    """JSON compacto, mas com um indicador por linha (diferenças legíveis no Git)."""
    cabeca = {k: v for k, v in catalogo.items() if k != "indicadores"}
    linhas = [json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in catalogo["indicadores"]]
    corpo = json.dumps(cabeca, ensure_ascii=False, separators=(",", ":"))[:-1]
    return corpo + ',"indicadores":[\n' + ",\n".join(linhas) + "\n]}\n"


def gravar(pasta_catalogo: Path, catalogo: dict) -> bool:
    """Grava catalogo/ine-indicadores.json se mudou (sem contar a hora da extração)."""
    caminho = pasta_catalogo / FICHEIRO
    texto = como_texto(catalogo)
    if caminho.exists():
        try:
            antes = json.loads(caminho.read_text(encoding="utf-8"))
            if {**antes, "extraido_em": ""} == {**json.loads(texto), "extraido_em": ""}:
                return False
        except json.JSONDecodeError:
            pass
    fd, tmp = tempfile.mkstemp(dir=pasta_catalogo, prefix=".tmp-", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(texto)
        os.chmod(tmp, 0o644)
        os.replace(tmp, caminho)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise
    return True


def atualizar(raiz: Path, xml: str | None = None) -> tuple[bool, int]:
    """Pede o catálogo ao INE (ou usa o XML dado) e grava-o. Devolve (mudou, n.º de indicadores)."""
    if xml is None:
        from .rede import Cliente

        with Cliente(tempo_limite=180.0) as cliente:
            xml = cliente.obter(URL, params=PARAMETROS).texto
    catalogo = ler(xml)
    return gravar(raiz / "catalogo", catalogo), len(catalogo["indicadores"])
