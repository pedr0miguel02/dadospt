"""O repositório é público: nenhuma chave, palavra-passe ou token pode entrar no código, nos textos ou nas tarefas automáticas.

O site só usa fontes que não pedem chave. Se um dia for precisa uma, fica nos segredos do GitHub ou da Vercel, nunca num ficheiro.
"""
import re
import subprocess
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[2]
PADROES = {
    "GitHub": r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})",
    "Google": r"\bAIza[0-9A-Za-z_-]{35}",
    "Amazon": r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b",
    "Vercel": r"\bvc[pkirac]_[A-Za-z0-9]{24,}",
    "Slack": r"\bxox[abprs]-[A-Za-z0-9-]{20,}",
    "OpenAI ou Anthropic": r"\bsk-[A-Za-z0-9_-]{32,}",
    "chave privada": r"-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----",
    "JWT": r"\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}",
    "cabeçalho de autorização": r"(?i)\b(?:bearer|basic)\s+(?=[A-Za-z0-9+/=_.-]*\d)[A-Za-z0-9+/=_.-]{24,}",
    "valor secreto": r"(?i)\b(?:api[_-]?key|apikey|secret|client[_-]?secret|password|passwd|access[_-]?token|consumer[_-]?key)\b[\"']?\s*[:=]\s*[\"'](?=[^\"']*\d)[A-Za-z0-9+/=_.-]{16,}[\"']",
    "chave no endereço": r"(?i)[?&](?:api[_-]?key|key|token|access_token)=(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{16,}",
}
TEXTO = {".py", ".mjs", ".js", ".ts", ".tsx", ".css", ".json", ".yml", ".yaml", ".md", ".toml", ".ini", ".txt", ".bat", ".html", ".sh", ".env", ""}


def procurar(texto: str) -> list[str]:
    return [nome for nome, p in PADROES.items() if re.search(p, texto)]


def test_nao_ha_segredos_no_repositorio():
    r = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=RAIZ, capture_output=True, text=True, check=True)
    achados = {}
    for nome in filter(None, r.stdout.split("\0")):
        f = RAIZ / nome
        # Os valores recolhidos (data/) vêm das fontes e o ficheiro de versões do npm só tem somas de verificação
        if nome.startswith(("data/", "web/public/")) or nome.endswith("package-lock.json") or f.suffix not in TEXTO or not f.is_file() or nome == "pipeline/tests/test_segredos.py":
            continue
        if x := procurar(f.read_text(encoding="utf-8", errors="replace")):
            achados[nome] = x
    assert not achados, achados


def test_nao_ha_ficheiros_de_segredos():
    r = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=RAIZ, capture_output=True, text=True, check=True)
    maus = [n for n in r.stdout.split("\0") if re.search(r"(^|/)(\.env(\..+)?|id_rsa|id_ed25519|credentials.*\.json|.*\.(pem|key|p12|pfx))$", n) and not n.endswith(".env.example")]
    assert not maus, maus


@pytest.mark.parametrize("exemplo", [
    "gh" + "p_" + "a1" * 18, "AI" + "za" + "b2" * 17 + "c", 'api_key = "' + "9f" * 16 + '"', "Authorization: Bearer " + "4a" * 18, "https://x.pt/?key=" + "a1" * 10, "-----BEGIN " + "PRIVATE KEY-----",
])
def test_reconhece_um_segredo(exemplo):
    assert procurar(exemplo)
