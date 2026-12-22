"""A agenda da Assembleia da República e as comissões parlamentares (dados abertos da AR).

- Agenda Parlamentar (página "Boletim Informativo"): as reuniões do Plenário, das comissões, das
  subcomissões e dos grupos de trabalho, a Conferência de Líderes e a agenda do Presidente da
  Assembleia, da semana anterior em diante → data/parlamento/agenda.json
  Do Plenário guardam-se os pontos da ordem do dia (títulos das iniciativas, debates e petições,
  sem a distribuição dos tempos). Das comissões guarda-se só o nome, a hora e o número da reunião:
  as ordens de trabalhos das comissões nomeiam muitas vezes pessoas ouvidas em audição, e o site não
  publica nomes de particulares.
- Composição dos órgãos (página "Composição de Órgãos"): cada comissão da legislatura, com os
  membros efetivos por grupo parlamentar, a presidência e as reuniões feitas e marcadas
  → data/parlamento/comissoes.json. Os nomes que saem são só os de quem preside e é vice-presidente,
  como a AR os publica.

Corre em todas as recolhas, a agenda e a composição das comissões.

Fonte: Assembleia da República. "Os dados podem ser livremente reutilizados por qualquer instituição
ou pessoa para a criação de novos conteúdos, devendo apenas ser mencionada a fonte (Assembleia da
República)."
"""

from __future__ import annotations

import html
import json
import re
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA_AGENDA = RAIZ / "data" / "parlamento" / "agenda.json"
SAIDA_COMISSOES = RAIZ / "data" / "parlamento" / "comissoes.json"
BASE = "https://www.parlamento.pt"
PAGINA_AGENDA = BASE + "/Cidadania/Paginas/DABoletimInformativo.aspx"
PAGINA_ORGAOS = BASE + "/Cidadania/Paginas/DAComposicaoOrgaos.aspx"
URL_AGENDA_PUBLICA = BASE + "/Paginas/agenda.aspx"
LISBOA = ZoneInfo("Europe/Lisbon")
TAMANHO_ORGAOS = 60 * 1024 * 1024
INTERVALO_ORGAOS = timedelta(hours=2)

# Secções da agenda que o site mostra (as outras: grupos parlamentares, visitas de escolas, assistências)
TIPOS = {
    "Plenário": "plenario",
    "Comissões Parlamentares": "comissao",
    "Subcomissão": "subcomissao",
    "Grupo de Trabalho": "grupo-trabalho",
    "Conferência de Líderes": "conferencia-lideres",
    "Agenda do Presidente da Assembleia da República": "presidente",
}

# Linhas da ordem do dia do Plenário que são só a distribuição dos tempos ou a sua explicação
_SO_TEMPO = re.compile(r"^(\d+\s*m(\s*\d+)?|\d{1,2}:\d{2}|\d{1,2}h\d{2})$", re.I)
_SIGLA = re.compile(r"^(PSD|CH|PS|IL|L|PCP|CDS-PP|BE|PAN|JPP|PEV|GOV|DURP|Ninsc)\s*\*?$")
_RUIDO = re.compile(
    r"^(ORDEM DO DIA|DEBATE|ABERTURA|ENCERRAMENTO|Subtotal|Total|Total Ronda|Tempos|Perguntas dos Partidos|Respostas do (Ministro|Governo)"
    r"|Debate setorial com os ministros|Interpelação ao Governo|Votações regimentais)$"
    r"|^(Tempos?:|Intervenção inicial|\(ao abrigo)", re.I)
_NOTAS = re.compile(r"^Notas?:", re.I)


def _texto(h: str | None) -> list[str]:
    """As linhas de texto de um campo HTML da agenda (vem com as entidades escapadas duas vezes)."""
    if not h:
        return []
    t = html.unescape(html.unescape(h))
    t = re.sub(r"<style.*?</style>", "", t, flags=re.S | re.I)
    t = re.sub(r"<li[^>]*>", "\n", t, flags=re.I)
    t = re.sub(r"<br\s*/?>|</p>|</div>|</tr>|</h\d>", "\n", t, flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    linhas = [re.sub(r"\s+", " ", x).strip() for x in t.split("\n")]
    return [x for x in linhas if x]


def pontos_do_plenario(h: str | None) -> list[str]:
    """Os pontos da ordem do dia do Plenário, sem os tempos de cada grupo nem as notas."""
    pontos: list[str] = []
    for linha in _texto(h):
        if _NOTAS.match(linha):
            break
        if _SO_TEMPO.match(linha) or _SIGLA.match(linha) or _RUIDO.match(linha) or linha.startswith("*"):
            continue
        # Tempos escritos numa linha ("5m a cada Grupo Parlamentar…", "10m ao Presidente…")
        if re.match(r"^\d+\s*m\b", linha) or re.search(r"\b\d+\s*m (a cada|ao|aos|à|às)\b", linha):
            continue
        if linha.lower().startswith(("pela seguinte ordem", "jpp,", "pan,")):
            continue
        if linha not in pontos:
            pontos.append(linha)
    return pontos[:40]


def _data(d: str) -> str:
    """"16/12/2026" → "2026-12-16"."""
    dia, mes, ano = d.split("/")
    return f"{int(ano):04d}-{int(mes):02d}-{int(dia):02d}"


def _hora(h: str | None) -> str | None:
    if not h:
        return None
    m = re.match(r"(\d{1,2}):(\d{2})", h)
    if not m or (m[1], m[2]) == ("23", "59"):
        return None
    return f"{int(m[1]):02d}:{m[2]}"


def agenda(eventos: list[dict], hoje: date) -> list[dict]:
    """Os acontecimentos da agenda que o site mostra, de uma semana antes de hoje em diante."""
    desde = (hoje - timedelta(days=7)).isoformat()
    res = []
    vistos = set()
    for e in eventos:
        tipo = TIPOS.get((e.get("Section") or "").strip())
        if not tipo or not e.get("EventStartDate"):
            continue
        dia = _data(e["EventStartDate"])
        if dia < desde:
            continue
        titulo = re.sub(r"\s+", " ", (e.get("Title") or "")).strip()
        reg = {
            "id": int(e["Id"]) if e.get("Id") is not None else None,
            "data": dia,
            "inicio": _hora(e.get("EventStartTime")),
            "fim": _hora(e.get("EventEndTime")),
            "tipo": tipo,
            "titulo": titulo,
        }
        if e.get("Subtitle"):
            reg["reuniao"] = re.sub(r"\s+", " ", e["Subtitle"]).strip()
        if e.get("Local") and tipo in ("plenario", "conferencia-lideres", "presidente"):
            reg["local"] = re.sub(r"\s+", " ", e["Local"]).strip()
        if e.get("PostPlenary"):
            reg["depois_do_plenario"] = True
        if tipo == "plenario":
            reg["pontos"] = pontos_do_plenario(e.get("InternetText"))
        chave = (reg["data"], reg["inicio"], reg["tipo"], reg["titulo"], reg.get("reuniao"))
        if chave in vistos:
            continue
        vistos.add(chave)
        res.append(reg)
    ordem = {t: k for k, t in enumerate(TIPOS.values())}
    return sorted(res, key=lambda r: (r["data"], r["inicio"] or "99:99", ordem[r["tipo"]], r["titulo"]))


def _tipo_comissao(nome: str) -> str:
    if nome.startswith("Comissão Parlamentar de Inquérito"):
        return "inquerito"
    if nome.startswith("Comissão Eventual"):
        return "eventual"
    return "permanente"


def _ativo(situacoes: list[dict], tipo: str) -> bool:
    return any(s.get("sioTipMem") == tipo and s.get("sioDes") == "Ativo" and not s.get("sioDtFim") for s in situacoes or [])


def _grupo(m: dict) -> str:
    gps = [g for g in m.get("depGP") or [] if not g.get("gpDtFim")] or sorted(m.get("depGP") or [], key=lambda g: g.get("gpDtInicio") or "")[-1:]
    return (gps[-1].get("gpSigla") if gps else None) or "?"


def comissao(o: dict, hoje: date) -> dict | None:
    d = o.get("DetalheOrgao") or {}
    nome = re.sub(r"\s+", " ", d.get("nomeSigla") or "").strip()
    if not nome:
        return None
    membros = o.get("HistoricoComposicao") or []
    efetivos = [m for m in membros if _ativo(m.get("depSituacao"), "Efetivo")]
    if not efetivos:
        return None
    suplentes = [m for m in membros if _ativo(m.get("depSituacao"), "Suplente")]
    mesa: dict[str, list[dict]] = {"Presidente": [], "Vice-Presidente": []}
    for m in membros:
        for c in m.get("depCargo") or []:
            cargo = (c.get("carDes") or "").strip()
            if cargo in mesa and not c.get("carDtFim"):
                mesa[cargo].append({"nome": re.sub(r"\s+", " ", m.get("depNomeParlamentar") or "").strip(), "grupo": _grupo(m)})
    reunioes = [r for r in o.get("Reunioes") or [] if r.get("reuDataHora")]
    feitas = sorted(r["reuDataHora"][:10] for r in reunioes if r["reuDataHora"][:10] <= hoje.isoformat())
    marcadas = sorted(r["reuDataHora"][:16] for r in reunioes if r["reuDataHora"][:10] > hoje.isoformat())
    numero = d.get("numeroOrgao")
    return {
        "id": int(d["idOrgao"]) if d.get("idOrgao") is not None else None,
        "numero": int(numero) if numero is not None else None,
        "nome": nome,
        "tipo": _tipo_comissao(nome),
        "membros": dict(sorted(Counter(_grupo(m) for m in efetivos).items(), key=lambda x: (-x[1], x[0]))),
        "suplentes": len(suplentes),
        "presidente": mesa["Presidente"][0] if mesa["Presidente"] else None,
        "vices": sorted(mesa["Vice-Presidente"], key=lambda x: x["nome"]),
        "reunioes": len(feitas),
        "ultima": feitas[-1] if feitas else None,
        "proxima": marcadas[0] if marcadas else None,
    }


def comissoes(orgaos: dict, hoje: date) -> list[dict]:
    res = [c for o in orgaos.get("Comissoes") or [] if (c := comissao(o, hoje))]
    ordem = {"permanente": 0, "eventual": 1, "inquerito": 2}
    return sorted(res, key=lambda c: (ordem[c["tipo"]], c["numero"] if c["tipo"] == "permanente" and c["numero"] is not None else 999, c["nome"]))


def _gravar(caminho: Path, dados: dict) -> None:
    from .parlamento import _gravar as gravar
    gravar(caminho, dados)


def _ler_json(texto: str):
    return json.loads(texto.lstrip("﻿"))


def _ficheiro(cliente: Cliente, pagina: str, prefixo: str, com_sigla: bool, tamanho: int | None = None):
    from .parlamento_ficheiros import ficheiro

    sigla, url = ficheiro(cliente, pagina, prefixo, com_sigla)
    return sigla, _ler_json(cliente.obter(url, tamanho_maximo=tamanho).texto)


def _recolher_agenda(cliente: Cliente, agora: datetime, hoje: date) -> bool:
    _, eventos = _ficheiro(cliente, PAGINA_AGENDA, "AgendaParlamentar", com_sigla=False)
    lista = agenda(eventos if isinstance(eventos, list) else [], hoje)
    if not lista:
        raise ValueError("agenda vazia")
    antigo = json.loads(SAIDA_AGENDA.read_text(encoding="utf-8")) if SAIDA_AGENDA.exists() else {}
    mudou = antigo.get("eventos") != lista
    momento = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    # Sem alterações, grava-se uma vez por dia, só para o site saber que a agenda foi lida
    if mudou or (antigo.get("lido") or "")[:10] != momento[:10]:
        _gravar(SAIDA_AGENDA, {"eventos": lista, "fonte": "Assembleia da República", "url": URL_AGENDA_PUBLICA,
                               "atualizado": momento if mudou else antigo["atualizado"], "lido": momento})
    print(f"Agenda da AR: {len(lista)} acontecimentos{' (sem alterações)' if not mudou else ''}.")
    return mudou


def _recolher_comissoes(cliente: Cliente, agora: datetime, hoje: date) -> bool:
    antigo = json.loads(SAIDA_COMISSOES.read_text(encoding="utf-8")) if SAIDA_COMISSOES.exists() else {}
    lido = antigo.get("lido")
    if lido and agora - datetime.fromisoformat(lido.replace("Z", "+00:00")) < INTERVALO_ORGAOS and antigo.get("dia") == hoje.isoformat():
        return False
    sigla, orgaos = _ficheiro(cliente, PAGINA_ORGAOS, "OrgaoComposicao", com_sigla=True, tamanho=TAMANHO_ORGAOS)
    lista_c = comissoes(orgaos, hoje)
    if len([c for c in lista_c if c["tipo"] == "permanente"]) < 8:
        raise ValueError(f"só {len(lista_c)} comissões")
    _gravar(SAIDA_COMISSOES, {"legislatura": sigla, "comissoes": lista_c, "fonte": "Assembleia da República",
                              "url": PAGINA_ORGAOS, "dia": hoje.isoformat(), "lido": agora.strftime("%Y-%m-%dT%H:%M:%SZ")})
    print(f"Comissões da AR: {len(lista_c)} comissões.")
    return True


def recolher(cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    """Atualiza a agenda e as comissões (em todas as recolhas). Devolve True se algo mudou. Uma não depende da outra: se
    uma falhar, lê-se a outra e só depois se dá o erro."""
    agora = agora or datetime.now(timezone.utc)
    hoje = agora.astimezone(LISBOA).date()
    cliente = cliente or Cliente(tempo_limite=300)
    mudou, erros = False, []
    for parte in (_recolher_agenda, _recolher_comissoes):
        try:
            mudou = parte(cliente, agora, hoje) or mudou
        except Exception as e:  # noqa: BLE001 - a outra parte continua
            erros.append(e)
    if erros:
        raise erros[0]
    return mudou
