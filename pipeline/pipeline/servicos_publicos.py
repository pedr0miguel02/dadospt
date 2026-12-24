"""Os balcões de atendimento dos serviços públicos: as Lojas do Cidadão e os Espaços Cidadão.

A Agência para a Reforma Tecnológica do Estado (ARTE) publica em dados.gov.pt, com licença CC BY 4.0,
o conjunto "Pontos de Atendimento de Serviços Públicos": dois ficheiros Excel, um com as Lojas do
Cidadão e outro com os Espaços Cidadão, cada um com a morada, o concelho, o horário, o estado
(aberto ou não), as coordenadas e, nas Lojas, as entidades que lá atendem (AT, IRN, Segurança
Social…). Aqui guardam-se só os balcões abertos, com o código do município (DTMN) de cada um.

Nada se calcula: o site conta os balcões de cada concelho e mostra-os no mapa tal como a ARTE os
publica.

Saída: data/autarquias/servicos-publicos.json.
"""

from __future__ import annotations

import json
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from .financas_locais import Municipios
from .fundos import tabela
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "servicos-publicos.json"
CONJUNTO = "pontos-de-atendimento-de-servicos-publicos"
API = f"https://dados.gov.pt/api/1/datasets/{CONJUNTO}/"
PAGINA = f"https://dados.gov.pt/pt/datasets/{CONJUNTO}/"
TAMANHO = 20 * 1024 * 1024
# Portugal, com as ilhas (as coordenadas fora disto são erros de preenchimento)
LAT = (32.3, 42.2)
LON = (-31.4, -6.1)


def _limpo(v) -> str:
    return re.sub(r"\s+", " ", str(v or "")).strip()


def _coordenada(v, limites: tuple[float, float]) -> float | None:
    try:
        x = float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return None
    return round(x, 5) if limites[0] <= x <= limites[1] else None


def _aberto(estado: str) -> bool:
    return _limpo(estado).lower() in ("aberta", "aberto")


def _sabado(horario: str) -> bool:
    """O horário diz que abre ao sábado ("Sábado das 09:30 às 17:00"; não "Sábado: encerrado")."""
    m = re.search(r"s[áa]bado[^;,.\-–]*", horario, re.I)
    return bool(m) and not re.search(r"encerrad|fechad", m.group(0), re.I) and bool(re.search(r"\d", m.group(0)))


def _entidades(v: str) -> list[str]:
    """"AT - Autoridade Tributária e Aduaneira; EC - Espaço Cidadão - (ARTE); Gestão; …" → as siglas, sem "Gestão"."""
    res = []
    for parte in _limpo(v).split(";"):
        parte = parte.strip()
        if not parte or parte.lower() == "gestão":
            continue
        sigla = parte.split(" - ")[0].strip()
        if sigla and sigla not in res:
            res.append(sigla)
    return res


def _nomes_entidades(v: str) -> dict[str, str]:
    res = {}
    for parte in _limpo(v).split(";"):
        if " - " in parte:
            sigla, nome = parte.strip().split(" - ", 1)
            res[sigla.strip()] = nome.strip()
    return res


def ler(lojas, espacos, municipios: Municipios) -> tuple[list[dict], dict[str, str], list[str]]:
    """Os pontos abertos: [{t, n, c, lat, lon, ...}], os nomes das entidades e os concelhos por reconhecer."""
    pontos: list[dict] = []
    entidades: dict[str, str] = {}
    falhas: list[str] = []
    for tipo, linhas, col_concelho in (("loja", lojas, "Concelho"), ("espaco", espacos, "Municipio")):
        for r in linhas:
            if not _aberto(r.get("Estado")):
                continue
            concelho = _limpo(r.get(col_concelho))
            codigo = municipios.codigo(concelho.upper(), _limpo(r.get("Distrito")))
            if not codigo:
                falhas.append(concelho)
                continue
            lat = _coordenada(r.get("Latitude"), LAT)
            lon = _coordenada(r.get("Longitude"), LON)
            horario = _limpo(r.get("Horario"))
            p = {
                "t": tipo,
                "n": _limpo(r.get("Nome")),
                "c": codigo,
                "loc": _limpo(r.get("Localidade")),
                "m": _limpo(r.get("Morada")),
                "h": horario,
                "s": _sabado(horario),
            }
            if lat is not None and lon is not None:
                p["lat"], p["lon"] = lat, lon
            ano = _limpo(r.get("Ano_Abertura"))
            if re.fullmatch(r"(19|20)\d\d", ano):
                p["a"] = int(ano)
            if tipo == "loja":
                p["e"] = _entidades(r.get("Entidades"))
                entidades.update(_nomes_entidades(r.get("Entidades")))
            pontos.append(p)
    pontos.sort(key=lambda p: (p["c"], p["t"], p["n"]))
    return pontos, entidades, sorted(set(falhas))


def recurso(cliente: Cliente, nome: str) -> dict:
    meta = json.loads(cliente.obter(API).texto)
    for r in meta.get("resources") or []:
        url = r.get("url") or ""
        if (r.get("format") or "").lower() == "xlsx" and url.startswith("https://dados.gov.pt/") and url.rsplit("/", 1)[-1].startswith(nome):
            return {"url": url, "atualizado": (r.get("last_modified") or "")[:10]}
    raise ValueError(f"{CONJUNTO}: sem o ficheiro {nome}")


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    """Atualiza data/autarquias/servicos-publicos.json quando a ARTE publica ficheiros novos."""
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=300)
    rec = {k: recurso(cliente, k) for k in ("lojas-de-cidadao", "espacos-cidadao")}
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("recursos") == rec:
        print("Serviços públicos: sem alterações.")
        return False
    with tempfile.TemporaryDirectory() as tmp:
        caminhos = {}
        for k, r in rec.items():
            destino = Path(tmp) / f"{k}.xlsx"
            destino.write_bytes(cliente.obter(r["url"], tamanho_maximo=TAMANHO).conteudo or b"")
            caminhos[k] = destino
        pontos, entidades, falhas = ler(list(tabela(caminhos["lojas-de-cidadao"])), list(tabela(caminhos["espacos-cidadao"])), Municipios())
    lojas = sum(1 for p in pontos if p["t"] == "loja")
    if lojas < 30 or len(pontos) - lojas < 300:
        raise ValueError(f"serviços públicos: só {lojas} lojas e {len(pontos) - lojas} espaços")
    if falhas:
        print(f"Serviços públicos: concelhos por reconhecer: {', '.join(falhas[:10])}")
    _gravar(SAIDA, {
        "pontos": pontos,
        "entidades": dict(sorted(entidades.items())),
        "recursos": rec,
        "fonte": "Agência para a Reforma Tecnológica do Estado (dados.gov.pt)",
        "licenca": "CC BY 4.0",
        "url": PAGINA,
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Serviços públicos: {lojas} Lojas do Cidadão e {len(pontos) - lojas} Espaços Cidadão abertos.")
    return True
