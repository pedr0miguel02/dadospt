"""Leitura de um indicador do INE com todas as suas categorias, para as páginas que precisam do quadro inteiro.

O INE só responde bem a partir do GitHub Actions. Para trabalhar noutro sítio, `Pasta` lê as mesmas respostas guardadas em ficheiro.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

VALORES = "https://www.ine.pt/ine/json_indicador/pindica.jsp"
META = "https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp"


def numero(x: dict) -> float | None:
    """O valor de uma linha; as que o INE marca como confidenciais ou não disponíveis ficam sem valor."""
    v = x.get("valor")
    try:
        return None if v in (None, "") else float(v)
    except ValueError:
        return None


def _periodos(meta: dict) -> dict[str, str]:
    return {v[0]["cat_id"]: v[0]["categ_dsg"] for x in meta["Dimensoes"]["Categoria_Dim"] for v in x.values() if v[0]["dim_num"] == "1"}


class INE:
    def __init__(self, http: Cliente | None = None):
        self._http = http or Cliente(tempo_limite=90)

    def periodos(self, codigo: str) -> dict[str, str]:
        """Os períodos de um indicador: código («S3A202610») → nome («Outubro de 2026»)."""
        d = json.loads(self._http.obter(META, params={"varcd": codigo, "lang": "PT"}, tamanho_maximo=10_000_000).texto)[0]
        return _periodos(d)

    def ler(self, codigo: str, ano: int | None = None, dims: dict[str, str] | None = None) -> dict[str, list[dict]]:
        """Período → linhas. Sem ano, todos os períodos (só para os indicadores pequenos). `dims` escolhe um período ou uma categoria:
        {"Dim1": "S3A202610", "Dim3": "TOT"}."""
        ultimo = ""
        for espera in (0, 5, 20):
            time.sleep(espera)
            r = self._http.obter(VALORES, params={"op": "2", "varcd": codigo, "Dim1": f"S7A{ano}" if ano else "T", "lang": "PT", **(dims or {})}, tamanho_maximo=40_000_000).texto
            if not r.strip():
                ultimo = "resposta vazia"
                continue
            d = json.loads(r)[0]
            if d.get("Dados"):
                return d["Dados"]
            ultimo = str(d.get("Sucesso"))[:160]
        raise ValueError(f"INE, indicador {codigo}{f' de {ano}' if ano else ''}: {ultimo}")


class Pasta:
    """As respostas guardadas como ine-<código>.json, ine-<código>-<ano>.json ou, com `dims`, ine-<código>-Dim3TOT.json."""

    def __init__(self, pasta: str | Path):
        self._pasta = Path(pasta)

    def periodos(self, codigo: str) -> dict[str, str]:
        return _periodos(json.loads((self._pasta / f"meta-{codigo}.json").read_text(encoding="utf-8"))[0])

    def ler(self, codigo: str, ano: int | None = None, dims: dict[str, str] | None = None) -> dict[str, list[dict]]:
        f = self._pasta / f"ine-{codigo}{f'-{ano}' if ano else ''}{''.join(f'-{k}{v}' for k, v in (dims or {}).items())}.json"
        return json.loads(f.read_text(encoding="utf-8"))[0]["Dados"]


def municipio(linha: dict) -> str | None:
    """O código do concelho (DICO) de uma linha, ou nada se for outro território."""
    g = str(linha.get("geocod") or "")
    return g[-4:] if len(g) == 7 and g[-4:].isdigit() else None


def quadro(ine: INE | Pasta, codigo: str, dims: dict[str, str] | None = None) -> dict[str, dict[tuple[str, ...], float | None]]:
    """Período → {(território, categoria da dimensão 3, categoria da 4…): valor}. O território é o código do concelho (DICO) ou, nos outros níveis, o do INE («PT», «11», «1A»)."""
    saida: dict[str, dict[tuple[str, ...], float | None]] = {}
    for p, linhas in ine.ler(codigo, dims=dims).items():
        q = saida.setdefault(p, {})
        for r in linhas:
            q[(municipio(r) or str(r.get("geocod")), *(str(r[k]) for k in ("dim_3", "dim_4", "dim_5") if k in r))] = numero(r)
    return saida


def _inteiros(x):
    """Os números sem casas decimais ficam inteiros (8242.0 → 8242), para o ficheiro ser mais pequeno."""
    if isinstance(x, float) and x.is_integer():
        return int(x)
    if isinstance(x, dict):
        return {k: _inteiros(v) for k, v in x.items()}
    return [_inteiros(v) for v in x] if isinstance(x, list | tuple) else x


def guardar(saida: Path, d: dict, conferir) -> bool:
    """Confere, compara com o que já há (sem contar a data) e escreve. Devolve se os dados mudaram."""
    d = _inteiros(d)
    conferir(d)
    antes = json.loads(saida.read_text(encoding="utf-8")) if saida.exists() else {}
    novo = {"atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), **d}
    saida.write_text(json.dumps(novo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return {k: v for k, v in novo.items() if k != "atualizado"} != {k: v for k, v in antes.items() if k != "atualizado"}


def recente(saida: Path, dias: int) -> dict | None:
    """Os dados guardados, se tiverem menos de `dias` dias; se não, None."""
    if not saida.exists():
        return None
    d = json.loads(saida.read_text(encoding="utf-8"))
    return d if datetime.now(timezone.utc) - datetime.fromisoformat(d["atualizado"].replace("Z", "+00:00")) < timedelta(days=dias) else None
