"""As listas de dados que perderam muitos registos de uma recolha para a outra.

Uma fonte pode passar a publicar só uma parte do ficheiro sem dar erro nenhum. (Em 26 de dezembro de 2026, o ficheiro das
iniciativas da Assembleia da República passou a ter só as da sessão em curso, 344 em 2508, e o site mostrou esses números durante
dois dias.) Aqui comparam-se os ficheiros mudados com a versão anterior e regista-se cada lista que ficou com menos de 60 % dos
registos. Nada é reposto: pode ser uma mudança certa. O «Resumo das falhas» mostra-o na manhã seguinte.

    python -m pipeline.encolhimentos    # no fim da recolha, antes de gravar

Saída: data/recolhas.json, em "encolhimentos": {"descricao", "sucesso", "lista": [{"ficheiro", "lista", "antes", "agora", "dia"}]}.
"""

from __future__ import annotations

import json
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .registo import FICHEIRO

RAIZ = Path(__file__).resolve().parents[2]
NOME = "encolhimentos"
MINIMO, PARTE, DIAS = 40, 0.6, 8
# Listas que sobem e descem por natureza: avisos em vigor, concursos abertos, contratos recentes, postos com preço, agenda
NORMAIS = ("data/estado.json", "data/recolhas.json", "data/meteorologia/", "data/contratos/concursos.json", "data/contratos/recentes.json", "data/contratos/novos.json", "data/contratos/totais-ficheiro.json", "data/contratos/camaras-novos.json", "data/contratos/dia-", "data/contratos/base-", "data/contratos/provas.json", "data/contratos/fundo.json", "data/parlamento/agenda.json")


def tamanhos(dados: object, caminho: str = "", fundo: int = 2) -> dict[str, int]:
    """Quantos registos tem cada lista (ou dicionário) dos primeiros níveis do ficheiro."""
    r: dict[str, int] = {}
    if isinstance(dados, (list, dict)):
        if len(dados) >= MINIMO:
            r[caminho or "(tudo)"] = len(dados)
        if isinstance(dados, dict) and fundo:
            for k, v in dados.items():
                r.update(tamanhos(v, f"{caminho}.{k}".strip("."), fundo - 1))
    return r


def comparar(antes: object, agora: object) -> list[dict]:
    a, b = tamanhos(antes), tamanhos(agora)
    # Uma lista que ficou abaixo do mínimo já não está em b: conta-se o que lá está agora
    def quantos(c: str) -> int | None:
        if c in b:
            return b[c]
        x: object = agora
        for k in [] if c == "(tudo)" else c.split("."):
            x = x.get(k) if isinstance(x, dict) else None
        return len(x) if isinstance(x, (list, dict)) else None

    return [{"lista": c, "antes": n, "agora": m} for c, n in a.items() if (m := quantos(c)) is not None and m < n * PARTE]


def _git(*a: str) -> str:
    return subprocess.run(["git", "-C", str(RAIZ), *a], capture_output=True, text=True, check=True).stdout


def verificar(agora: datetime | None = None, ficheiro: Path | None = None) -> list[dict]:
    agora = agora or datetime.now(timezone.utc)
    ficheiro = ficheiro or FICHEIRO
    novos = []
    for f in _git("diff", "--name-only", "--diff-filter=M", "HEAD", "--", "data").splitlines():
        if not f.endswith(".json") or f.startswith(NORMAIS):
            continue
        try:
            antes, depois = json.loads(_git("show", f"HEAD:{f}")), json.loads((RAIZ / f).read_text(encoding="utf-8"))
        except (OSError, ValueError, subprocess.CalledProcessError):
            continue
        novos += [{"ficheiro": f, **x, "dia": f"{agora:%Y-%m-%d}"} for x in comparar(antes, depois)]
    try:
        tudo = json.loads(ficheiro.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        tudo = {}
    limite = f"{agora - timedelta(days=DIAS):%Y-%m-%d}"
    repetidos = {(x["ficheiro"], x["lista"]) for x in novos}
    lista = [x for x in tudo.get(NOME, {}).get("lista", []) if x["dia"] >= limite and (x["ficheiro"], x["lista"]) not in repetidos] + novos
    tudo[NOME] = {"descricao": "Listas que perderam registos", "sucesso": f"{agora:%Y-%m-%dT%H:%MZ}", "lista": lista}
    ficheiro.write_text(json.dumps(dict(sorted(tudo.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return novos


if __name__ == "__main__":
    for x in verificar():
        print(f"::warning::{x['ficheiro']}: «{x['lista']}» passou de {x['antes']} para {x['agora']} registos.")
