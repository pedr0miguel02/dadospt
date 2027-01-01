"""Os contratos dos últimos três meses, comparados um a um com o Portal BASE: o que foi corrigido, anulado ou acrescentado depois de publicado.

Um contrato publicado pode mudar: a entidade corrige um valor ou uma data, ou anula o registo. Os ficheiros do IMPIC trazem essas correções,
mas saem de semana a semana e nem sempre se conseguem descarregar. Este passo não precisa deles. Com o que sobra de cada sessão no Portal
BASE (contratos_base.py), lê a lista de contratos de alguns dias, começando pelos que há mais tempo não se confirmam, e compara-a com o que
está guardado: o número, o preço e a data de assinatura. Só se mexe nos que estiverem diferentes, e só depois de abrir a ficha deles.

As linhas da lista contam para os 2000 registos por sessão que o IMPIC permite: por isso leva cerca de um mês a dar a volta aos três meses.
Um dia grande pode ficar a meio e continuar na sessão seguinte («meio»).

O que muda altera-se em todos os sítios onde o contrato está guardado, e as contas do ano acertam-se pela diferença. Quando chega um ficheiro
novo do IMPIC, ele já traz as correções e tudo volta a fazer-se a partir dele.

Os contratos assinados antes dos três anos da análise não se comparam: deles só estão guardados os totais.

Saída: data/contratos/revisao.json: {"dias": {dia: quando se confirmou}, "meio": {dia, pagina, vistos}, "mudancas": [as últimas]}.
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

from . import contratos_camaras, contratos_estado, contratos_totais
from .contratos_camaras import curto, escrever, guardados
from .contratos_recentes import Recentes, registo
from .contratos_totais import ler

SAIDA = "revisao.json"
DIAS = 92
FOLGA = 2  # a véspera e o próprio dia confirmam-se na leitura dos contratos novos
MAXIMO_DE_MUDANCAS = 60  # mais do que isto num dia não são correções: é o portal a responder mal
GUARDADAS = 300


class RespostaEstranha(RuntimeError):
    pass


def o_que_temos(pasta: Path, desde: str) -> dict[str, dict[str, tuple[str, float, int, str]]]:
    """{dia: {número: (assinatura, valor, ano do ficheiro, ficheiro)}} dos contratos guardados um a um."""
    r: dict[str, dict[str, tuple]] = {}
    for f in sorted(pasta.glob(f"{contratos_estado.PREFIXO}20*.json")):
        d = ler(f)
        for c in d["contratos"]:
            if c[1] >= desde:
                r.setdefault(c[1], {})[c[0]] = (c[2], float(c[3]), d["ano"], f.name)
    for f in sorted(pasta.glob(f"{contratos_totais.DIA}20*.json")):
        d = ler(f)
        if d["dia"] >= desde:
            for c in d["totais"]:
                r.setdefault(d["dia"], {}).setdefault(c[0], (c[2], float(c[3]), contratos_totais.ano_de(c), f.name))
    return r


def por_confirmar(temos: dict[str, dict], feitos: dict[str, str], hoje: str) -> list[str]:
    """Os dias da janela, primeiro os que nunca se confirmaram (do mais recente para o mais antigo) e depois os confirmados há mais tempo."""
    ate = (date.fromisoformat(hoje) - timedelta(days=FOLGA)).isoformat()
    dias = [d for d in temos if d <= ate and feitos.get(d) != hoje]
    return sorted(sorted(dias, reverse=True), key=lambda d: feitos.get(d, ""))


def _valor(t: str | None) -> float:
    from .contratos_base import _preco

    return _preco(t)


def comparar(linhas: list[dict], nossos: dict[str, tuple], anos: set[int]) -> tuple[list[str], list[str]]:
    """(os que têm outro preço ou outra data, os que não temos e devíamos ter)."""
    from .contratos_base import _data

    outros, novos = [], []
    for x in linhas:
        i, cel, v = str(x.get("id") or ""), _data(x.get("signingDate")), _valor(x.get("initialContractualPrice"))
        if i in nossos:
            if (cel and cel != nossos[i][0]) or abs(v - nossos[i][1]) > 0.011:
                outros.append(i)
        elif cel and int(cel[:4]) in anos:
            novos.append(i)
    return outros, novos


def confirmar_dia(portal, dia: str, nossos: dict[str, tuple], anos: set[int], meio: dict | None, resta) -> tuple[dict[str, dict | None] | None, dict | None]:
    """Lê a lista do dia e devolve ({número: contrato como está no portal, ou None se já lá não está}, o que ficou a meio)."""
    from .contratos_base import POR_PAGINA, como_no_ficheiro

    pagina, vistos = (meio["pagina"], set(meio["vistos"])) if meio else (0, set())
    suspeitos: list[str] = list(meio["suspeitos"]) if meio else []
    total = None
    while total is None or pagina * POR_PAGINA < total:
        if resta() < POR_PAGINA:
            return None, {"dia": dia, "pagina": pagina, "vistos": sorted(vistos), "suspeitos": suspeitos}
        total, linhas = portal.pagina(dia, pagina)
        portal.registos += len(linhas)
        if not linhas:
            break
        vistos |= {str(x.get("id")) for x in linhas}
        a, b = comparar(linhas, nossos, anos)
        suspeitos += [i for i in [*a, *b] if i not in suspeitos]
        pagina += 1
    if total and len(vistos) >= total:  # sem a lista completa não se pode dizer que falta algum
        suspeitos += [i for i in nossos if i not in vistos and i not in suspeitos]
    if len(suspeitos) > MAXIMO_DE_MUDANCAS:
        raise RespostaEstranha(f"{len(suspeitos)} contratos de {dia} diferentes no portal: não se mexe em nenhum")
    r: dict[str, dict | None] = {}
    for i in suspeitos:
        if resta() < 1:
            return None, {"dia": dia, "pagina": pagina, "vistos": sorted(vistos), "suspeitos": suspeitos}
        f = portal.ficha(int(i))
        r[i] = como_no_ficheiro(f) if str((f or {}).get("id") or "") == i else None
    return r, None


# ---- Alterar o que está guardado ----

CAMPOS = ("dataPublicacao", "dataCelebracaoContrato", "precoContratual", "PrecoTotalEfetivo", "CausasAlteraPreco")


def _corrigido(antes: dict, agora: dict) -> dict:
    """O contrato guardado com o que o portal diz agora. O resto (os nomes, a região, o preço-base) fica: o ficheiro é mais completo."""
    return {**antes, **{k: agora[k] for k in CAMPOS if agora.get(k) not in (None, "")}}


def _sem_nome(antes: dict, agora: dict | None) -> dict:
    """Nos contratos guardados não se sabe de que país é um vencedor sem nome; na ficha do portal, sim."""
    def nomeado(x: dict) -> bool:
        return bool(x.get("nifEntContrato") or x.get("descEntContrato"))

    a, b = antes.get("adjudicatarios") or [], [x for x in (agora or {}).get("adjudicatarios") or [] if x.get("codPaisEntContrato")]
    sem = [x for x in a if not nomeado(x)]
    return {**antes, "adjudicatarios": [*(x for x in a if nomeado(x)), *b]} if sem and len(sem) == len(b) else antes


def _nas_listas(linhas: list[list], i: str, c: dict | None, valor: int) -> list[list]:
    """As linhas de uma lista do site ([número, publicação, assinatura, …, valor no lugar `valor`, …]) com o contrato corrigido ou sem ele."""
    r = []
    for x in linhas:
        if x[0] == i:
            if c is None:
                continue
            x = [*x]
            x[1], x[2], x[valor] = c["dataPublicacao"][:10], (c.get("dataCelebracaoContrato") or "")[:10], round(c["precoContratual"])
        r.append(x)
    return r


def aplicar(pasta: Path, mudancas: dict[str, dict | None], temos: dict[str, tuple]) -> list[list]:
    """Muda os contratos em todos os ficheiros onde estão. `temos`: {número: (assinatura, valor, ano, ficheiro)}. Devolve o que mudou de facto."""
    from .parlamento import _gravar

    contas, feitas = ler(pasta / contratos_totais.FICHEIRO), []
    abertos: dict[str, dict] = {}
    camaras: dict[str, list[tuple[str, dict | None]]] = {}
    for i, agora in mudancas.items():
        nosso = temos.get(i)
        if nosso:
            nome, d = nosso[3], abertos.setdefault(nosso[3], ler(pasta / nosso[3]))
            antes, depois = (_num_dia if nome.startswith(contratos_totais.DIA) else _na_base)(d, i, agora)
            if antes is None:
                continue
            ano = nosso[2]
        elif agora:
            antes, depois, ano = None, agora, int((agora.get("dataCelebracaoContrato") or agora["dataPublicacao"])[:4])
            dia = agora.get("dataCelebracaoContrato") or agora["dataPublicacao"]
            # De um dia que se leu no portal, entra no ficheiro desse dia; dos outros, no da quinzena em que foi assinado
            nome = f"{contratos_totais.DIA}{agora['dataPublicacao']}.json"
            if not (pasta / nome).exists():
                nome = f"{contratos_estado.PREFIXO}{ano}-{dia[5:7]}{'b' if dia[8:10] > '15' else 'a'}.json"
            if not (pasta / nome).exists():
                continue
            d = abertos.setdefault(nome, ler(pasta / nome))
            depois = _acrescentar(d, agora)
        else:
            continue
        if antes and depois and (contratos_totais.ano_de(["", antes["dataPublicacao"], antes["dataCelebracaoContrato"]]) != contratos_totais.ano_de(["", depois["dataPublicacao"], depois["dataCelebracaoContrato"]])):
            # Mudou de ano: as contas dos dois anos acertam-se, mas o contrato continua guardado no ficheiro onde estava
            outro = str(contratos_totais.ano_de(["", depois["dataPublicacao"], depois["dataCelebracaoContrato"]]))
        else:
            outro = str(ano)
        if not nome.startswith(contratos_totais.DIA) and contas:
            sai, entra = antes and _sem_nome(antes, agora), depois and _sem_nome(depois, agora)
            if outro == str(ano):
                contratos_totais.ajustar(contas["anos"][str(ano)], ano, sai, entra)
            elif outro in contas["anos"]:
                contratos_totais.ajustar(contas["anos"][str(ano)], ano, sai, None)
                contratos_totais.ajustar(contas["anos"][outro], int(outro), None, entra)
        e = ((depois or antes)["adjudicante"] or [{}])[0]
        camaras.setdefault(e.get("nifEntContrato") or "", []).append((i, depois if nosso else agora))
        v = lambda c: [(c.get("dataCelebracaoContrato") or "")[:10], round(c["precoContratual"], 2)] if c else None  # noqa: E731
        feitas.append([i, v(antes), v(depois)])
    for nome, d in abertos.items():
        _gravar(pasta / nome, d)
    if contas and feitas:
        _gravar(pasta / contratos_totais.FICHEIRO, contas)
    _nas_camaras(pasta, camaras)
    _nos_outros(pasta, {i: c for v in camaras.values() for i, c in v})
    return feitas


def _na_base(d: dict, i: str, agora: dict | None) -> tuple[dict | None, dict | None]:
    k = next((k for k, c in enumerate(d["contratos"]) if c[0] == i), None)
    if k is None:
        return None, None
    antes = contratos_estado.contrato(d["contratos"][k], d["nomes"], d["textos"])
    if agora is None:
        del d["contratos"][k]
        return antes, None
    depois = _corrigido(antes, agora)
    if depois == antes:
        return None, None
    linha = [*d["contratos"][k]]
    linha[1], linha[2], linha[3], linha[13] = depois["dataPublicacao"], depois["dataCelebracaoContrato"], _num(depois["precoContratual"]), _num(depois["PrecoTotalEfetivo"])
    causa = (depois["CausasAlteraPreco"] or "")[: contratos_estado.CAUSA]
    if causa not in d["textos"]:
        d["textos"].append(causa)
    linha[19] = d["textos"].index(causa)
    d["contratos"][k] = linha
    return antes, depois


def _num(v: float) -> float | int:
    x = round(float(v or 0), 2)
    return int(x) if x == int(x) else x


def _num_dia(d: dict, i: str, agora: dict | None) -> tuple[dict | None, dict | None]:
    """O mesmo nos ficheiros de um dia, que têm cada contrato de duas maneiras («totais» e «fichas»)."""
    k = next((k for k, c in enumerate(d["totais"]) if c[0] == i), None)
    if k is None:
        return None, None
    antes = contratos_totais.contrato(d["totais"][k])
    if agora is None:
        del d["totais"][k]
        d["fichas"] = [c for c in d["fichas"] if c[0] != i]
        return antes, None
    depois = _corrigido(antes, agora)
    if {k: depois[k] for k in CAMPOS[:3]} == {k: antes[k] for k in CAMPOS[:3]}:
        return None, None
    d["totais"][k] = [i, d["dia"], depois["dataCelebracaoContrato"], depois["precoContratual"], *d["totais"][k][4:]]
    for c in d["fichas"]:
        if c[0] == i:
            c[2], c[3] = depois["dataCelebracaoContrato"], _num(depois["precoContratual"])
    return antes, {**depois, "dataPublicacao": d["dia"]}


def _acrescentar(d: dict, c: dict) -> dict:
    """Um contrato que o ficheiro (da quinzena ou do dia) não tinha. A região da entidade, que o portal não diz, é a dos outros contratos dela."""
    t = contratos_estado.Tabelas()
    for nif, nome in d["nomes"]:
        t.nome(nif, nome)
    for x in d["textos"]:
        t.texto(x)
    nif = ((c.get("adjudicante") or [{}])[0].get("nifEntContrato") or "")
    regiao = next((d["textos"][x[9]] for x in d.get("contratos") or d["fichas"] if x[10] >= 0 and d["nomes"][x[10]][0] == nif and d["textos"][x[9]]), "")
    if regiao:
        c = {**c, "adjudicante": [{**c["adjudicante"][0], "NUTsCod": regiao}]}
    lista = "contratos" if "contratos" in d else "fichas"
    d[lista] = sorted([*d[lista], contratos_estado.compactar(c, t)], key=lambda r: r[0].zfill(12) if lista == "contratos" else r[0])
    if lista == "fichas":
        d["totais"] = sorted([*d["totais"], contratos_totais.linha(c)], key=lambda r: r[0])
    d["nomes"], d["textos"] = t.nomes, t.textos
    return c


def _nas_camaras(pasta: Path, por_nif: dict[str, list[tuple[str, dict | None]]]) -> None:
    from .parlamento import _gravar

    novas, mexeu = ler(pasta / contratos_camaras.NOVOS), False
    for nif, casos in por_nif.items():
        f = pasta / f"camara-{nif}.json"
        velho = ler(f) if nif.isdigit() else None
        if not velho:
            continue
        for i, c in casos:
            if any(x[0] == i for x in velho["contratos"]):
                velho = escrever(guardados({**velho, "contratos": _nas_listas(velho["contratos"], i, c, 4)}).values())
            elif novas and any(x[0] == i for x in ((novas["camaras"].get(nif) or {}).get("contratos") or [])):
                dela, mexeu = novas["camaras"][nif], True
                novas["camaras"][nif] = {"nome": dela["nome"], **escrever(guardados({**dela, "contratos": _nas_listas(dela["contratos"], i, c, 4)}).values())}
                if not novas["camaras"][nif]["contratos"]:
                    del novas["camaras"][nif]
            elif c and (r := registo(c)):
                velho = escrever([*guardados(velho).values(), curto(r)])
        _gravar(f, velho)
    if mexeu:
        _gravar(pasta / contratos_camaras.NOVOS, novas)


def _nos_outros(pasta: Path, casos: dict[str, dict | None]) -> None:
    """Os contratos recentes e os de Natal."""
    from .parlamento import _gravar

    for nome, lugar in (("recentes.json", 5), ("natal.json", 7)):
        d = ler(pasta / nome)
        if not d:
            continue
        novos = [c for i, c in casos.items() if c and "dias" in d and c["dataPublicacao"] in {x[0] for x in d["dias"]} and all(x[0] != i for x in d["contratos"])]
        if novos:
            r = Recentes()
            r.juntar_guardados(d)
            for c in novos:
                if x := registo(c):
                    r.juntar_registo(x)
            d = {**d, **r.resumo()}
            _gravar(pasta / nome, d)
        seus = {x[0] for x in d["contratos"]} & set(casos)
        if not seus:
            continue
        for i in seus:
            d["contratos"] = _nas_listas(d["contratos"], i, casos[i], lugar)
        if "dias" in d:
            por_dia: dict[str, list[int]] = {}
            for x in d["contratos"]:
                y = por_dia.setdefault(x[1], [0, 0])
                y[0], y[1] = y[0] + 1, y[1] + x[5]
            d["dias"] = [[dia, *por_dia.get(dia, [0, 0])] for dia, *_ in d["dias"]]
        _gravar(pasta / nome, d)


def rever(portal, pasta: Path, maximo: int) -> int:
    """Confirma os dias que couberem no que sobra da sessão. Devolve quantos contratos mudaram."""
    from .contratos_base import LISBOA, SessaoTerminada
    from .parlamento import _gravar
    from .rede import FonteIndisponivel

    hoje = portal.relogio().astimezone(LISBOA).date()
    desde = (hoje - timedelta(days=DIAS)).isoformat()
    antes = ler(pasta / SAIDA) or {}
    feitos, meio = {d: q for d, q in (antes.get("dias") or {}).items() if d >= desde}, antes.get("meio")
    temos = o_que_temos(pasta, desde)
    anos = {a for v in temos.values() for *_, a, _ in v.values()}
    resta = lambda: min(maximo - portal.registos, 50 * (portal.maximo_de_pedidos - portal.pedidos))  # noqa: E731
    fila = por_confirmar(temos, feitos, hoje.isoformat())
    if meio and meio["dia"] in fila:
        fila = [meio["dia"], *(d for d in fila if d != meio["dia"])]
    else:
        meio = None
    mudancas: dict[str, dict | None] = {}
    vistos, motivo = 0, ""
    for dia in fila:
        if resta() < 50:
            break
        try:
            r, meio = confirmar_dia(portal, dia, temos[dia], anos, meio if meio and meio["dia"] == dia else None, resta)
        except (SessaoTerminada, FonteIndisponivel) as e:
            motivo = str(e)
            break
        except RespostaEstranha as e:
            print(f"::warning::Portal BASE: {e}")
            feitos[dia], meio = hoje.isoformat(), None
            continue
        if r is None:
            break
        mudancas |= r
        feitos[dia] = hoje.isoformat()
        vistos += len(temos[dia])
    todos = {i: x for v in temos.values() for i, x in v.items()}
    feitas = aplicar(pasta, mudancas, todos) if mudancas else []
    registo_ = [[hoje.isoformat(), *x] for x in feitas] + (antes.get("mudancas") or [])
    _gravar(pasta / SAIDA, {"dias": dict(sorted(feitos.items())), "meio": meio, "mudancas": registo_[:GUARDADAS]})
    print(f"Portal BASE: {vistos} contratos de {sum(q == hoje.isoformat() for q in feitos.values())} dias confirmados; {len(feitas)} mudaram{'; ' + motivo if motivo else ''}.")
    return len(feitas)
