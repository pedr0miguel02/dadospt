"""O que corre no computador também tem de correr na recolha automática: as bibliotecas com a versão fixa e os ficheiros no repositório."""

import ast
import re
import shutil
import subprocess
import sys
from importlib.metadata import packages_distributions
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[2]
CODIGO = RAIZ / "pipeline" / "pipeline"


def _nome(pacote: str) -> str:
    return re.sub(r"[-_.]+", "-", pacote).lower()


#: Programas que correm sozinhos, com as suas próprias versões fixas
A_PARTE = {"viagens.py": "requirements-viagens.lock"}


def _importados(ficheiros=None) -> dict[str, str]:
    """{biblioteca: ficheiro}, também as que só são importadas dentro de uma função. A pasta «eleicoes» só corre à mão, depois de cada eleição."""
    r: dict[str, str] = {}
    for f in (x for x in sorted(CODIGO.rglob("*.py")) if "eleicoes" not in x.parts and (x.name in ficheiros if ficheiros else x.name not in A_PARTE)):
        for no in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
            nomes = [a.name for a in no.names] if isinstance(no, ast.Import) else [no.module] if isinstance(no, ast.ImportFrom) and not no.level and no.module else []
            for n in nomes:
                r.setdefault(n.split(".")[0], f.name)
    return {n: f for n, f in r.items() if n not in sys.stdlib_module_names and n != "pipeline"}


def _fixos(*ficheiros: str) -> set[str]:
    return {_nome(m) for f in ficheiros for m in re.findall(r"^([A-Za-z0-9_.-]+)==", (RAIZ / "pipeline" / f).read_text(encoding="utf-8"), re.M)}


def test_todas_as_bibliotecas_importadas_tem_a_versao_fixa():
    fixos, pacotes = _fixos("requirements.lock") | {"eccodes"}, packages_distributions()  # eccodes: só nos mapas do tempo
    faltam = {n: f for n, f in _importados().items() if not {_nome(p) for p in pacotes.get(n, [n])} & fixos}
    assert not faltam, f"faltam em requirements.lock: {faltam}"
    for programa, versoes in A_PARTE.items():
        faltam = [n for n in _importados({programa}) if not {_nome(p) for p in pacotes.get(n, [n])} & _fixos(versoes)]
        assert not faltam, f"faltam em {versoes}: {faltam}"


def test_cada_pacote_pedido_esta_nas_versoes_fixas():
    pedidos = {_nome(m) for m in re.findall(r"^([A-Za-z0-9_.-]+)", (RAIZ / "pipeline" / "requirements.txt").read_text(encoding="utf-8"), re.M) if not m.startswith("-")}
    assert pedidos <= _fixos("requirements.lock")
    assert pedidos <= _fixos("requirements-dev.lock")


@pytest.mark.skipif(not shutil.which("git") or not (RAIZ / ".git").exists(), reason="sem o repositório")
def test_nenhum_ficheiro_do_programa_fica_fora_do_repositorio():
    fora = subprocess.run(["git", "ls-files", "--others", "--ignored", "--exclude-standard", "pipeline/pipeline", "catalogo"], cwd=RAIZ, capture_output=True, text=True, check=True).stdout.split("\n")
    assert not [f for f in fora if f and "__pycache__" not in f]
