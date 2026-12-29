"""Vigia diário da segurança do site publicado (workflow "Vigia da segurança").

Não instala nada: usa só a biblioteca do Python e o `npm audit`. Confirma, de fora, como qualquer visitante:

- os cabeçalhos de segurança e os reencaminhamentos (http → https, domínios antigos → www);
- que ficheiros internos e endereços procurados por robôs não estão publicados;
- que as funções do servidor recusam pedidos estranhos;
- que as páginas são as deste repositório: a versão publicada é um commit daqui e todos os scripts vêm do próprio site;
- o certificado e os registos do domínio (servidores de nomes, DNSSEC, endereço da Vercel);
- vulnerabilidades conhecidas, já com correção publicada, nas versões fixas do site e da recolha.

Cada problema fica numa linha. Com pelo menos um, a execução termina como "falhada" e o GitHub avisa por email.
"""

from __future__ import annotations

import json
import os
import re
import socket
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
DOMINIO = "lusometro.pt"
SITE = f"https://www.{DOMINIO}"
REPOSITORIO = os.environ.get("GITHUB_REPOSITORY", "")
AGENTE = {"User-Agent": "Lusometro-vigia (lusometropt@outlook.pt)"}

problemas: list[str] = []
avisos: list[str] = []


class _SemSeguir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


_abrir = urllib.request.build_opener(_SemSeguir).open


def pedir(url: str, cabecalhos: dict[str, str] | None = None) -> tuple[int, dict[str, str], str]:
    """(estado, cabeçalhos em minúsculas, texto), sem seguir reencaminhamentos. Uma falha de rede tenta-se três vezes."""
    for tentativa in range(3):
        try:
            with _abrir(urllib.request.Request(url, headers={**AGENTE, **(cabecalhos or {})}), timeout=30) as r:
                return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code >= 500 and tentativa < 2:
                time.sleep(10)
                continue
            return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")
        except (urllib.error.URLError, TimeoutError, OSError):
            if tentativa == 2:
                raise
            time.sleep(10)
    raise AssertionError


def exigir(certo: bool, mensagem: str) -> None:
    if not certo:
        problemas.append(mensagem)


def cabecalhos_e_paginas() -> None:
    for caminho in ("/", "/indicadores/inflacao", "/contratos"):
        estado, cab, texto = pedir(SITE + caminho)
        exigir(estado == 200, f"{caminho} responde {estado}")
        if estado != 200:
            continue
        csp = cab.get("content-security-policy", "")
        for parte in ("default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'"):
            exigir(parte in csp, f"{caminho}: falta «{parte}» na Content-Security-Policy")
        exigir("max-age=" in cab.get("strict-transport-security", ""), f"{caminho}: falta o HSTS")
        exigir(cab.get("x-content-type-options") == "nosniff", f"{caminho}: falta o X-Content-Type-Options")
        exigir("referrer-policy" in cab and "permissions-policy" in cab, f"{caminho}: falta a Referrer-Policy ou a Permissions-Policy")
        # A lista de scripts reconhecidos de cada página (web/scripts/depois-da-compilacao.mjs)
        regra = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', texto)
        exigir(bool(regra) and "sha256-" in regra.group(1) and "unsafe-inline" not in regra.group(1), f"{caminho}: a página não traz a lista de scripts reconhecidos")
        de_fora = [s for s in re.findall(r'<script[^>]*\ssrc="([^"]+)"', texto) if not re.match(r"/(_next|_vercel)/", s)]
        exigir(not de_fora, f"{caminho}: scripts que não são do site: {', '.join(de_fora[:3])}")
        exigir("<iframe" not in texto.lower(), f"{caminho}: tem uma janela de outro site (iframe)")


def reencaminhamentos() -> None:
    for origem in (f"http://{DOMINIO}/", f"http://www.{DOMINIO}/", f"https://{DOMINIO}/", "https://lusometro.vercel.app/"):
        estado, cab, _ = pedir(origem)
        destino = cab.get("location", "")
        certo = estado in (301, 308) and (destino.startswith(f"https://www.{DOMINIO}") or destino.startswith(f"https://{DOMINIO}"))
        exigir(certo, f"{origem} devia reencaminhar para o site e respondeu {estado} {destino}")


def enderecos_fechados() -> None:
    internos = ("/.env", "/.env.local", "/.git/config", "/vercel.json", "/package.json", "/next.config.ts", "/data/estado.json",
                "/pipeline/requirements.txt", "/backup.zip", "/wp-login.php", "/admin", "/phpinfo.php")
    for c in internos:
        estado, _, _ = pedir(SITE + c)
        exigir(estado in (400, 403, 404), f"{c} responde {estado}: não devia estar publicado")
    recusados = ("/fonte/ine/metadados?varcd=abc", "/fonte/ine/valores?varcd=0008273&lang=PT&url=https://example.com",
                 "/fonte/estacoes.json?x=1", "/fonte/tempo/README.md", "/fonte/tempo/indice.json?x=1",
                 "/fonte/veiculos/xx.json", "/fonte/veiculos/lx.json?x=1", "/fonte/horarios.bin?x=1", "/fonte/horarios/README.md", "/fonte/horarios/indice.json?x=1", "/fonte/avisos.json?x=1")
    for c in recusados:
        estado, _, _ = pedir(SITE + c)
        exigir(estado in (400, 403, 404, 429), f"{c} devia ser recusado e respondeu {estado}")


def versao_publicada() -> None:
    _, _, texto = pedir(f"{SITE}/versao.json")
    versao = str(json.loads(texto).get("versao", ""))
    if not re.fullmatch(r"[0-9a-f]{40}", versao):
        problemas.append(f"versão publicada desconhecida: {versao[:40]!r}")
        return
    if not REPOSITORIO:
        return
    chave = os.environ.get("GH_TOKEN")
    estado, _, corpo = pedir(f"https://api.github.com/repos/{REPOSITORIO}/compare/{versao}...main", {"Authorization": f"Bearer {chave}"} if chave else None)
    exigir(estado == 200 and json.loads(corpo).get("status") in ("ahead", "identical"), f"a versão publicada ({versao[:9]}) não é um commit do ramo main")


def certificado() -> None:
    with socket.create_connection((f"www.{DOMINIO}", 443), timeout=20) as s, ssl.create_default_context().wrap_socket(s, server_hostname=f"www.{DOMINIO}") as t:
        fim = datetime.fromtimestamp(ssl.cert_time_to_seconds(t.getpeercert()["notAfter"]), timezone.utc)
    dias = (fim - datetime.now(timezone.utc)).days
    exigir(dias >= 14, f"o certificado do site acaba daqui a {dias} dias e não foi renovado")


def dns(nome: str, tipo: str) -> tuple[list[str], bool]:
    _, _, texto = pedir(f"https://dns.google/resolve?name={nome}&type={tipo}", {"Accept": "application/dns-json"})
    r = json.loads(texto)
    return [str(a["data"]).lower().rstrip(".") for a in r.get("Answer", [])], bool(r.get("AD"))


def dominio() -> None:
    servidores, assinado = dns(DOMINIO, "NS")
    exigir(bool(servidores) and all(x.endswith((".amenworld.com", ".vercel-dns.com")) for x in servidores), f"os servidores de nomes do domínio mudaram: {', '.join(servidores) or 'nenhum'}")
    if not assinado:
        avisos.append("o domínio deixou de estar assinado (DNSSEC)")
    destino, _ = dns(f"www.{DOMINIO}", "CNAME")
    exigir(any("vercel-dns" in x for x in destino), f"www.{DOMINIO} já não aponta para a Vercel: {', '.join(destino) or 'sem registo'}")


def versoes_com_falhas() -> None:
    vistos: set[tuple[str, str]] = set()
    for f in sorted((RAIZ / "pipeline").glob("*.lock")):
        for nome, versao in re.findall(r"^([A-Za-z0-9_.-]+)==([^\s\\;]+)", f.read_text(encoding="utf-8"), flags=re.M):
            if (nome, versao) in vistos:
                continue
            vistos.add((nome, versao))
            estado, _, texto = pedir(f"https://pypi.org/pypi/{nome}/{versao}/json")
            if estado != 200:
                avisos.append(f"não foi possível verificar {nome} {versao} ({estado})")
                continue
            for v in json.loads(texto).get("vulnerabilities") or []:
                if v.get("withdrawn"):
                    continue
                corrigida = ", ".join(v.get("fixed_in") or [])
                (problemas if corrigida else avisos).append(f"{nome} {versao}: {v['id']}" + (f", corrigida em {corrigida}" if corrigida else ", ainda sem correção publicada"))
    r = subprocess.run(["npm", "audit", "--package-lock-only", "--json"], cwd=RAIZ / "web", capture_output=True, text=True, timeout=180)
    dados = json.loads(r.stdout or "{}")
    if "vulnerabilities" not in dados:
        avisos.append("o npm audit não respondeu")
        return
    for nome, v in dados["vulnerabilities"].items():
        titulos = "; ".join(x["title"] for x in v["via"] if isinstance(x, dict)) or "por depender de outro pacote"
        (problemas if v.get("fixAvailable") else avisos).append(f"{nome} (site), gravidade {v['severity']}: {titulos}")


def main() -> int:
    for parte in (cabecalhos_e_paginas, reencaminhamentos, enderecos_fechados, versao_publicada, certificado, dominio, versoes_com_falhas):
        antes = len(problemas)
        try:
            parte()
        except Exception as e:  # noqa: BLE001 (uma parte que falhe não impede as outras)
            problemas.append(f"{parte.__name__}: não foi possível verificar ({type(e).__name__}: {str(e)[:120]})")
        print(f"{'certo ' if len(problemas) == antes else 'PROBLEMA'}  {parte.__name__.replace('_', ' ')}")
    for a in avisos:
        print(f"::warning::{a}")
    for p in problemas:
        print(f"::error::{p}")
    resumo = os.environ.get("GITHUB_STEP_SUMMARY")
    if resumo:
        with open(resumo, "a", encoding="utf-8") as f:
            f.write(f"**{len(problemas)} problemas, {len(avisos)} avisos.**\n\n" + "".join(f"- {x}\n" for x in problemas) + "".join(f"- Aviso: {x}\n" for x in avisos))
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
