"""As alterações aos contratos lidas no Portal BASE: quais são novas, o que entra na lista e até que dia."""

import json
from datetime import datetime, timedelta, timezone

from pipeline import contratos_alteracoes as al
from pipeline import contratos_alteracoes_base as ab
from pipeline import contratos_base as b
from .test_contratos_base import Relogio, ficha
from .test_contratos_novos import mod


def alteracao(i, contrato, dia, preco="110,00 €", **k):
    return {"id": i, "contractId": str(contrato), "publicationDate": dia, "modificationDate": dia, "newContractualPrice": preco, "initialPrice": "36.000,50 €", "executionDeadLine": "90 dias",
            "fundamentation": "Trabalhos Complementares (art. 370.º do CCP)", "actType": "Acordo entre as partes", "contractDate": "18-12-2026", "executionPlace": "Portugal, Faro, Faro<br>Portugal, Faro, Loulé",
            "contracted": [{"nif": "-", "description": "Maria Fictícia"}], **k}


class Falso:
    def __init__(self, alteracoes, relogio):
        self.a, self.relogio, self.tipos = sorted(alteracoes, key=lambda x: (x["publicationDate"].split("-")[::-1], x["id"]), reverse=True), relogio, []

    def obter(self, url, formulario=None, **_):
        self.relogio.t += timedelta(seconds=0.5)
        self.tipos.append(formulario["type"])
        if formulario["type"] == "search_incrementos":
            p = int(formulario["page"])
            r = {"total": len(self.a), "items": [{k: x[k] for k in ("id", "publicationDate", "modificationDate")} for x in self.a[50 * p: 50 * p + 50]]}
        elif formulario["type"] == "detail_incrementos":
            r = next(x for x in self.a if x["id"] == int(formulario["id"]))
        else:
            r = ficha(int(formulario["id"]))
        return type("R", (), {"texto": json.dumps(r)})


def mundo(pasta):
    """A página como fica com o ficheiro do IMPIC, que vai até 26 de dezembro."""
    registos = ab.juntar_ao_ficheiro(pasta, [mod("1", 40000.0, "26/12/2026"), mod("1", 38000.0, "01/10/2026")])
    a = al.Alteracoes(registos)
    from pipeline.contratos_base import como_no_ficheiro
    a.juntar(como_no_ficheiro(ficha(1)))
    al.gravar(a, pasta, {"fonte": "IMPIC", "url": "x", "atualizado": "2026-12-27T00:00:00Z"}, "2026-12-26")


def sessao(pasta, alteracoes, pedidos=200, dia=30):
    relogio = Relogio(datetime(2026, 12, dia, 20, tzinfo=timezone.utc))
    falso = Falso(alteracoes, relogio)
    portal = b.Portal(falso, relogio, lambda s: None)
    portal.maximo_de_pedidos = pedidos
    return ab.recolher(portal, pasta, 1900), falso


def ler(pasta, nome):
    return json.loads((pasta / nome).read_text())


NO_PORTAL = [alteracao(900, 1, "26-12-2026"), alteracao(901, 1, "28-12-2026", "45.000,00 €"), alteracao(902, 77, "29-12-2026", "50.000,00 €"), alteracao(903, 77, "30-12-2026", "51.000,00 €")]


def test_as_novas_entram_na_lista_e_as_contas_ficam_no_dia_do_ficheiro(tmp_path):
    mundo(tmp_path)
    antes = ler(tmp_path, "alteracoes.json")
    n, falso = sessao(tmp_path, NO_PORTAL)
    assert n == 3 and falso.tipos.count("detail_incrementos") == 3
    d, t = ler(tmp_path, "alteracoes.json"), ler(tmp_path, "alteracoes-2026-t4.json")
    # As do próprio dia da leitura guardam-se, mas só aparecem quando o dia acabar
    assert [(x[0], x[1], x[6], x[7], x[8], x[11]) for x in t["linhas"]] == [("77", "2026-12-29", 36000.5, 36000.5, 50000.0, 1), ("1", "2026-12-28", 36000.5, 40000.0, 45000.0, 3),
                                                                           ("1", "2026-12-26", 36000.5, 38000.0, 40000.0, 2), ("1", "2026-10-01", 36000.5, 36000.5, 38000.0, 1)]
    assert d["preco_ate"] == "2026-12-29" and d["ate"] == "2026-12-26" and d["trimestres"] == [["2026-t4", 4]]
    assert {k: d[k] for k in ("doze", "meses", "anos", "grupos", "entidades", "maiores")} == {k: antes[k] for k in ("doze", "meses", "anos", "grupos", "entidades", "maiores")}
    assert "Maria" not in "".join(f.read_text() for f in tmp_path.glob("*.json"))
    n, falso = sessao(tmp_path, NO_PORTAL, dia=31)
    assert n == 0 and falso.tipos == ["search_incrementos"] and ler(tmp_path, "alteracoes.json")["preco_ate"] == "2026-12-30"


def test_o_que_nao_coube_fica_para_a_sessao_seguinte(tmp_path):
    mundo(tmp_path)
    sessao(tmp_path, NO_PORTAL, pedidos=4)  # a lista, uma alteração e os dois que ficam para contratos por conhecer
    d = ler(tmp_path, ab.SAIDA)
    assert [x[0] for x in d["por_ler"]] == [902, 903] and d["completo_ate"] == "2026-12-28"
    sessao(tmp_path, NO_PORTAL, dia=31)
    assert ler(tmp_path, ab.SAIDA)["por_ler"] == [] and ler(tmp_path, "alteracoes.json")["preco_ate"] == "2026-12-30"


def test_ficam_pedidos_para_abrir_os_contratos_que_o_site_nao_conhece(tmp_path):
    mundo(tmp_path)
    muitas = [alteracao(1000 + i, 500 + i, "28-12-2026" if i < 3 else "29-12-2026", "45.000,00 €") for i in range(40)]
    _, falso = sessao(tmp_path, muitas, pedidos=12)
    # Nunca gasta todos os pedidos nas alterações: a lista avança à medida que se abrem os contratos delas
    assert falso.tipos.count("detail_incrementos") == 5 and falso.tipos.count("detail_contratos") == 3
    assert ler(tmp_path, ab.SAIDA)["completo_ate"] == "2026-12-28" and ler(tmp_path, "alteracoes.json")["preco_ate"] == "2026-12-28"


def test_uma_lista_lida_a_meio_nao_deixa_um_buraco(tmp_path):
    mundo(tmp_path)
    muitas = [alteracao(1000 + i, 1, "28-12-2026" if i < 60 else "29-12-2026", "45.000,00 €") for i in range(120)]
    sessao(tmp_path, muitas, pedidos=2)  # duas páginas da lista, que tem três e acaba numa vazia
    d = ler(tmp_path, ab.SAIDA)
    assert d["por_ler"] == [] and d["vistos"] == [] and d["completo_ate"] == "2026-12-26"
    sessao(tmp_path, muitas, pedidos=25)
    assert ab.atrasadas(tmp_path) == 114 and ler(tmp_path, ab.SAIDA)["completo_ate"] == "2026-12-27"
    _, falso = sessao(tmp_path, muitas)
    assert falso.tipos.count("search_incrementos") == 1 and ab.atrasadas(tmp_path) == 0 and ler(tmp_path, ab.SAIDA)["completo_ate"] == "2026-12-29"


def test_um_ficheiro_novo_fica_com_as_que_ele_ainda_nao_tem(tmp_path):
    mundo(tmp_path)
    sessao(tmp_path, NO_PORTAL, dia=31)
    todas = ab.juntar_ao_ficheiro(tmp_path, [mod("1", 40000.0, "26/12/2026"), mod("1", 38000.0, "01/10/2026"), mod("1", 45000.0, "28/12/2026"), mod("5", 10.0, "28/12/2026")])
    d = ler(tmp_path, ab.SAIDA)
    assert d["ficheiro_ate"] in ("2026-12-27", "2026-12-28") and [(r["idcontrato"], r["modifDataPublicacao"]) for r in todas].count(("77", "29/12/2026")) == 1
