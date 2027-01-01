"""As alterações ao preço dos contratos lidas todos os dias no próprio Portal BASE, na pesquisa «Modificações contratuais».

O IMPIC também as publica num ficheiro, em dados.gov.pt, cerca de uma vez por semana e nem sempre ao alcance. Aqui lê-se o que se publicou
depois do último ficheiro: a lista do portal, da mais recente para a mais antiga, diz quais são novas; a ficha de cada uma diz o contrato, o
fundamento, o ato, o preço e o prazo. De um contrato que o site ainda não conhecia abre-se também a ficha dele, se não estiver entre os
guardados um a um.

A pesquisa do portal só mostra as alterações em que o preço deixou de ser o inicial: as que só mudam o prazo, cerca de três em cada dez, não
aparecem lá e só vêm no ficheiro. Por isso as contas da página (por mês, por motivo, por entidade) vão até ao último dia do ficheiro; as que se
leem aqui entram na lista das alterações, que o diz. As regras do IMPIC são as de contratos_base.py (mesma sessão, mesmos limites). O que não
couber fica em «por_ler», e a lista da página só vai até ao último dia lido por inteiro.

Nunca se guarda o nome de pessoas singulares: a ficha de uma alteração traz o nome de quem ganhou o contrato, e dela só se aproveita o resto.

Saída: data/contratos/alteracoes-registos.json: {"ficheiro_ate", "completo_ate", "vistos": [números no portal], "por_ler": [[número, dia]],
"fundamentos", "atos", "registos": [[contrato, publicação, data do ato, preço novo, prazo novo, fundamento, ato, ano]]}, com todas desde 2012.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from .contratos_alteracoes import Alteracoes, _dia, _preco, ficha, gravar

SAIDA = "alteracoes-registos.json"
PAGINAS = 12  # por sessão: com 50 por página, chega para mais de uma semana


def _ler(caminho: Path) -> dict:
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else {}


def _barras(dia: str) -> str:
    return "/".join(reversed(dia.split("-"))) if dia else ""


def como_no_ficheiro(d: dict) -> list[dict]:
    """Os registos guardados com os nomes dos campos do ficheiro do IMPIC, até ao último dia completo."""
    f, a, ate = d.get("fundamentos") or [], d.get("atos") or [], d.get("completo_ate") or "9999"
    return [{"idcontrato": r[0], "modifDataPublicacao": _barras(r[1]), "modifContratoData": _barras(r[2]), "modifContratoPrecoAlterado": r[3], "modifPrazoExecucao": "" if r[4] is None else str(r[4]),
             "modifContratoFundamento": f[r[5]], "modifContratoTipoAto": a[r[6]], "Ano": r[7]} for r in d.get("registos") or [] if r[1] <= ate]


def _compactos(registos: list[dict], fund: dict[str, int], atos: dict[str, int]) -> list[list]:
    fora = []
    for r in registos:
        i, pub, prazo = str(r.get("idcontrato") or ""), _dia(r.get("modifDataPublicacao")), str(r.get("modifPrazoExecucao") or "")
        if i and pub:
            f, a = re.sub(r"\s+", " ", r.get("modifContratoFundamento") or "").strip(), (r.get("modifContratoTipoAto") or "").strip()
            fora.append([i, pub, _dia(r.get("modifContratoData")), _preco(r.get("modifContratoPrecoAlterado")), int(prazo) if prazo.isdigit() else None,
                         fund.setdefault(f, len(fund)), atos.setdefault(a, len(atos)), int(r.get("Ano") or 0)])
    return fora


def _gravar_registos(pasta: Path, registos: list[dict], resto: dict) -> None:
    from .parlamento import _gravar

    fund: dict[str, int] = {}
    atos: dict[str, int] = {}
    # Pela ordem do ficheiro: é ela que desempata duas alterações do mesmo contrato no mesmo dia
    linhas = list({json.dumps(x): x for x in _compactos(registos, fund, atos)}.values())
    _gravar(pasta / SAIDA, {**resto, "fundamentos": list(fund), "atos": list(atos), "registos": linhas})


def juntar_ao_ficheiro(pasta: Path, do_ficheiro: list[dict]) -> list[dict]:
    """Chegou um ficheiro do IMPIC: guarda-se, com as alterações mais recentes do que ele já lidas no portal. Devolve umas e outras."""
    antes = _ler(pasta / SAIDA)
    ate = max(_dia(r.get("modifDataPublicacao")) for r in do_ficheiro)
    # O último dia do ficheiro pode estar a meio: fica o que o portal tiver desse dia
    completo = antes.get("completo_ate") or ""
    ficheiro_ate = ate if completo < ate else (date.fromisoformat(ate) - timedelta(days=1)).isoformat()
    todos = [{**r, "modifDataPublicacao": _barras(x[1])} for r, x in zip(como_no_ficheiro({**antes, "completo_ate": "9999"}), antes.get("registos") or []) if x[1] > ficheiro_ate]
    tudo = [r for r in do_ficheiro if _dia(r.get("modifDataPublicacao")) <= ficheiro_ate] + todos if todos else do_ficheiro
    _gravar_registos(pasta, tudo, {"ficheiro_ate": ficheiro_ate, "completo_ate": max(completo, ficheiro_ate), "vistos": antes.get("vistos") or [],
                                   "por_ler": [x for x in antes.get("por_ler") or [] if x[1] > ficheiro_ate]})
    return como_no_ficheiro(_ler(pasta / SAIDA))


def registo(d: dict) -> dict:
    """A ficha de uma alteração no portal com os nomes dos campos do ficheiro."""
    from .contratos_base import _data
    from .contratos_base import _preco as euros

    prazo = re.match(r"\s*(\d{1,6}) dia", d.get("executionDeadLine") or "")
    return {"idcontrato": str(d.get("contractId") or ""), "modifDataPublicacao": _barras(_data(d.get("publicationDate"))), "modifContratoData": _barras(_data(d.get("modificationDate"))),
            "modifContratoPrecoAlterado": euros(d.get("newContractualPrice")), "modifPrazoExecucao": prazo[1] if prazo else "", "modifContratoFundamento": d.get("fundamentation") or "",
            "modifContratoTipoAto": d.get("actType") or "", "Ano": int((_data(d.get("contractDate")) or "0")[:4])}


def _guardados_um_a_um(pasta: Path, ids: set[str]) -> dict[str, dict]:
    """Os contratos com esses números que estão em base-*.json e dia-*.json, menos os ganhos por pessoas singulares (falta-lhes o objeto)."""
    from .contratos_estado import contrato

    r: dict[str, dict] = {}
    for f in [*sorted(pasta.glob("dia-20*.json")), *sorted(pasta.glob("base-20*.json"), reverse=True)]:
        if len(r) == len(ids):
            break
        d = _ler(f)
        for c in d.get("fichas") or d.get("contratos") or []:
            if c[0] in ids and -1 not in c[11]:
                r[c[0]] = contrato(c, d["nomes"], d["textos"])
    return r


def _por_conhecer(pasta: Path, d: dict) -> set[str]:
    """Os contratos das alterações já lidas de que ainda falta saber quem contratou e o quê."""
    alt = Alteracoes(como_no_ficheiro({**d, "completo_ate": "9999"}))
    alt.conhecidos(pasta)
    faltam = {i for i in alt.precisos if i not in alt.fichas}
    return faltam - set(_guardados_um_a_um(pasta, faltam))


def atrasadas(pasta: Path) -> int:
    """Quantas alterações já se sabe que existem e ainda não se leram."""
    return len(_ler(pasta / SAIDA).get("por_ler") or [])


def recolher(portal, pasta: Path, maximo: int) -> int:
    """Lê as alterações publicadas depois do que já se tem e refaz a página. Devolve quantas entraram."""
    from .contratos_base import LISBOA, POR_PAGINA, SessaoTerminada, _data
    from .contratos_base import como_no_ficheiro as contrato_do_portal
    from .rede import FonteIndisponivel

    d, resumo = _ler(pasta / SAIDA), _ler(pasta / "alteracoes.json")
    if not d.get("registos") or not resumo:
        return 0
    hoje = portal.relogio().astimezone(LISBOA).date()
    vistos, por_ler = set(d["vistos"]), {x[0]: x[1] for x in d["por_ler"]}
    cabe = lambda n=1: portal.registos + n <= maximo and portal.pedidos < portal.maximo_de_pedidos  # noqa: E731
    novos: list[dict] = []
    onde: dict[str, list[str]] = {}
    # Só se juntam às por ler quando a lista chega ao que já se conhecia: uma lista a meio deixava um buraco sem se dar por ele
    achadas: dict[int, str] = {}
    motivo, chegou = "", False
    try:
        for n in range(PAGINAS):
            if not cabe(POR_PAGINA):
                break
            r = portal.perguntar(type="search_incrementos", version="177.0", query="", sort="-publicationDate", page=str(n), size=str(POR_PAGINA))
            linhas = r.get("items") or []
            portal.registos += len(linhas)
            dias = [_data(x.get("publicationDate")) for x in linhas]
            achadas |= {x["id"]: dia for x, dia in zip(linhas, dias) if dia > d["ficheiro_ate"] and x["id"] not in vistos}
            # As do próprio dia do fim do ficheiro já lá estão; para trás do que já se viu não há nada novo
            if not linhas or min(dias) <= d["ficheiro_ate"] or all(x["id"] in vistos or x["id"] in por_ler for x in linhas):
                chegou = True
                por_ler |= achadas
                break
        # Uma em cada quinze é de um contrato que o site não conhece, e sem a ficha dele a lista não avança: ficam pedidos para essas fichas
        folga = len(_por_conhecer(pasta, d)) + max(2, len(por_ler) // 8)
        for ident, _dia_ in sorted(por_ler.items(), key=lambda x: (x[1], x[0])):
            if not cabe() or portal.pedidos >= portal.maximo_de_pedidos - folga:
                break
            f = portal.perguntar(type="detail_incrementos", version="177.0", id=str(ident))
            portal.registos += 1
            vistos.add(ident)
            del por_ler[ident]
            if f.get("contractId"):
                x = registo(f)
                novos.append(x)
                onde[x["idcontrato"]] = [y.strip() for y in re.split(r"\s*<br\s*/?>\s*", f.get("executionPlace") or "", flags=re.I) if y.strip()]
    except (SessaoTerminada, FonteIndisponivel) as e:
        motivo = str(e)
    # Um dia está completo se já passou e não falta nenhuma alteração desse dia nem dos anteriores
    ontem = (hoje - timedelta(days=1)).isoformat()
    completo = d["completo_ate"]
    if chegou:
        falta = min(por_ler.values(), default="9999")
        completo = max(completo, min(ontem, (date.fromisoformat(falta) - timedelta(days=1)).isoformat() if falta != "9999" else ontem))
    registos = como_no_ficheiro({**d, "completo_ate": "9999"}) + novos
    alt = Alteracoes([r for r in registos if _dia(r["modifDataPublicacao"]) <= completo])
    alt.conhecidos(pasta)
    faltam = {i for i in alt.precisos if i not in alt.fichas}
    for i, c in _guardados_um_a_um(pasta, faltam).items():
        alt.juntar({**c, "localExecucao": onde.get(i) or []})
    try:
        for i in sorted(faltam - set(alt.fichas)) if not motivo else []:
            if not cabe():
                motivo = "não couberam todos os contratos"
                break
            alt.juntar(contrato_do_portal(portal.ficha(int(i))))
    except (SessaoTerminada, FonteIndisponivel) as e:
        motivo = str(e)
    # Se ainda faltar o contrato de alguma alteração, a página fica no dia anterior a ela
    sem = {i for i in faltam if i not in alt.fichas}
    if sem:
        primeiro = min(m["p"] for i in sem for m in alt.por_contrato[i] if m["p"] > d["completo_ate"]) if any(m["p"] > d["completo_ate"] for i in sem for m in alt.por_contrato[i]) else None
        if primeiro:
            completo = max(d["completo_ate"], (date.fromisoformat(primeiro) - timedelta(days=1)).isoformat())
            fichas, alt = alt.fichas, Alteracoes([r for r in registos if _dia(r["modifDataPublicacao"]) <= completo])
            alt.fichas = fichas
    _gravar_registos(pasta, registos, {"ficheiro_ate": d["ficheiro_ate"], "completo_ate": completo, "vistos": sorted(vistos), "por_ler": sorted([k, v] for k, v in por_ler.items())})
    if completo != d["completo_ate"]:
        agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        gravar(alt, pasta, {"fonte": resumo["fonte"], "url": resumo["url"], "atualizado": agora, "preco_ate": completo}, d["ficheiro_ate"])
    print(f"Portal BASE: {len(novos)} alterações a contratos lidas; completas até {completo}, {len(por_ler)} por ler{'; ' + motivo if motivo else ''}.")
    return len(novos)
