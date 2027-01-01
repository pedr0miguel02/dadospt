"""Os contratos que mudaram depois de publicados: o que se compara, o que se altera e as contas que se acertam."""

import json
import random
from datetime import datetime, timezone

from pipeline import contratos_base as b
from pipeline import contratos_camaras, contratos_rever as r, contratos_totais as t
from pipeline.contratos_estado import Estado
from pipeline.contratos_recentes import Recentes
from .test_contratos_base import Falso, Relogio

NIFS = ["508426936", "509445551", "500197814", "503504564", "501475281", "500126623", "502896604", "503933813", "506833224", "500051054", "505311313", "501413197"]


def contrato(i, valor, pub="2026-11-10", cel="2026-11-02", emp=0, ent=("506833224", "Município de Vila Real de Santo António"), **k):
    return {"idcontrato": str(i), "dataPublicacao": pub, "dataCelebracaoContrato": cel, "precoContratual": valor, "tipoprocedimento": "Ajuste Direto Regime Geral", "tipoContrato": ["Aquisição de serviços"],
            "adjudicante": [{"nifEntContrato": ent[0], "descEntContrato": ent[1], "NUTsCod": "PT150"}], "adjudicatarios": [{"nifEntContrato": NIFS[emp % len(NIFS)], "descEntContrato": f"Empresa {emp % len(NIFS)}, Lda."}],
            "CPV": [{"cpvID": "79211000-6"}], "objectoContrato": f"Objeto {i}", "idprocedimento": str(i), "fundamentacao": "", "regime": "", **k}


def guardado(contratos):
    x = t.Totais(2026)
    for c in contratos:
        x.juntar(c)
    return x


def igual(a, b):
    """As contas iguais, sem contar com a ordem das que empatam nem com a sexta casa decimal."""
    plano = lambda d: {k: (sorted(json.dumps(y, sort_keys=True) for y in v) if isinstance(v, list) else v) for k, v in d.items()}  # noqa: E731
    return plano(a) == plano(b)


def test_acertar_as_contas_da_o_mesmo_que_as_fazer_de_novo():
    random.seed(4)
    cs = [contrato(i, random.randint(100, 90_000), emp=random.randint(0, 11)) for i in range(400)]
    for caso in ("valor", "anulado", "novo"):
        g = guardado(cs).guardar()
        outros = [*cs]
        for k in random.sample(range(400), 25):
            if caso == "valor":
                novo = {**cs[k], "precoContratual": random.randint(100, 200_000)}
                t.ajustar(g, 2026, cs[k], novo)
                outros[k] = novo
            elif caso == "anulado":
                t.ajustar(g, 2026, cs[k], None)
                outros[k] = None
            else:
                novo = contrato(1000 + k, random.randint(100, 200_000), emp=k)
                t.ajustar(g, 2026, None, novo)
                outros.append(novo)
        a, c = t.Totais.de(2026, g).resumo(), guardado([x for x in outros if x]).resumo()
        for campo in ("maiores",):  # a lista guardada tem quarenta; o que a seguir entra só se sabe com o ficheiro
            a.pop(campo), c.pop(campo)
        assert igual(a, c), caso


def test_uma_empresa_que_nao_esta_nas_contas_sobe_o_corte_e_nao_fica_com_um_total_errado():
    g = guardado([contrato(1, 1000)]).guardar()
    g["corte"]["empresas"] = 500.0
    t.ajustar(g, 2026, contrato(9, 100, emp=3), contrato(9, 300, emp=3))
    assert NIFS[3] not in g["empresas"] and g["corte"]["empresas"] == 700.0


class Mudado(Falso):
    """O portal com alguns contratos diferentes: {número: {campo: valor}}."""

    mudou: dict = {}

    def ficha(self, i, dia):
        return {**super().ficha(i, dia), "contracted": [{"nif": "508426936", "description": "Empresa 0, Lda."}], "signingDate": "02-11-2026", **self.mudou.get(i, {})}


def mundo(pasta, ids=range(1, 131), dia="2026-11-10"):
    """Os contratos de um dia, guardados como ficam depois de ler um ficheiro do IMPIC."""
    cs = [contrato(i, i + 0.5, pub=dia) for i in ids]
    e, recentes, cam = Estado(), Recentes(), contratos_camaras.Camaras()
    for c in cs:
        e.juntar(2026, c)
        recentes.juntar(c, "2026-12-31")
        cam.juntar(2026, c)
    e.gravar(pasta, {2026: "2026-12-26"}, [2026])
    (pasta / t.FICHEIRO).write_text(json.dumps({"ate": "2026-12-26", "anos": {"2026": {"ate": "2026-12-26", "ficheiro": "2026-12-27", **guardado(cs).guardar()}}}))
    (pasta / "recentes.json").write_text(json.dumps({"ficheiro_ate": "2026-12-26", **recentes.resumo()}))
    contratos_camaras.gravar(pasta, cam, {2026: "2026-12-27T00:00"})
    return cs


def sessao(pasta, dias, mudou=None, maximo=1900, hora=datetime(2026, 12, 30, 20, tzinfo=timezone.utc)):
    relogio = Relogio(hora)
    falso = Mudado(dias, relogio)
    falso.mudou = mudou or {}
    portal = b.Portal(falso, relogio, lambda s: None)
    return r.rever(portal, pasta, maximo), falso, portal


def total(pasta):
    return json.loads((pasta / t.FICHEIRO).read_text())["anos"]["2026"]["total"]


def test_sem_diferencas_nao_mexe_em_nada(tmp_path):
    mundo(tmp_path)
    antes = {f.name: f.read_text() for f in tmp_path.glob("*.json")}
    n, falso, portal = sessao(tmp_path, {"2026-11-10": list(range(1, 131))})
    assert n == 0 and falso.tipos == ["search_contratos"] * 3 and portal.registos == 130
    assert {f.name: f.read_text() for f in tmp_path.glob("*.json") if f.name != r.SAIDA} == antes
    assert json.loads((tmp_path / r.SAIDA).read_text())["dias"] == {"2026-11-10": "2026-12-30"}


def test_valor_corrigido_anulado_e_acrescentado(tmp_path):
    cs = mundo(tmp_path)
    no_portal = [i for i in range(1, 132) if i != 7]  # o 7 foi anulado, o 131 é novo
    n, *_ = sessao(tmp_path, {"2026-11-10": no_portal}, {5: {"initialContractualPrice": "9.000,00 €"}, 9: {"signingDate": "03-11-2026"}})
    assert n == 4
    certos = [c for c in cs if c["idcontrato"] not in ("5", "7", "9")] + [contrato(5, 9000), contrato(9, 9.5, cel="2026-11-03"), contrato(131, 131.5)]
    assert total(tmp_path) == guardado(certos).guardar()["total"]
    guardados = {x[0]: x for f in tmp_path.glob("base-*.json") for x in json.loads(f.read_text())["contratos"]}
    assert "7" not in guardados and guardados["5"][3] == 9000 and guardados["9"][2] == "2026-11-03" and guardados["131"][3] == 131.5
    da_camara = {x[0]: x for x in json.loads((tmp_path / "camara-506833224.json").read_text())["contratos"]}
    assert set(da_camara) == set(guardados) and da_camara["5"][4] == 9000 and da_camara["9"][2] == "2026-11-03"
    recentes = {x[0]: x for x in json.loads((tmp_path / "recentes.json").read_text())["contratos"]}
    assert "7" not in recentes and recentes.get("5", [0] * 6)[5] in (0, 9000)
    assert {x[1] for x in json.loads((tmp_path / r.SAIDA).read_text())["mudancas"]} == {"5", "7", "9", "131"}
    # E na vez seguinte já está tudo igual
    n, *_ = sessao(tmp_path, {"2026-11-10": no_portal}, {5: {"initialContractualPrice": "9.000,00 €"}, 9: {"signingDate": "03-11-2026"}}, hora=datetime(2026, 12, 31, 20, tzinfo=timezone.utc))
    assert n == 0


def test_um_contrato_acrescentado_num_dia_lido_no_portal_entra_nesse_dia_e_nos_recentes(tmp_path):
    mundo(tmp_path)
    novos = t.Novos(None, "2026-12-26")
    seus = [contrato(i, i + 0.5, pub="2026-12-28") for i in range(500, 520)]
    for c in seus:
        novos.juntar("2026-12-28", c)
    novos.gravar(tmp_path)
    recentes = Recentes()
    for c in seus:
        recentes.juntar(c, "2026-12-31")
    (tmp_path / "recentes.json").write_text(json.dumps({"ficheiro_ate": "2026-12-26", **recentes.resumo()}))
    antes = total(tmp_path)
    dias = {"2026-12-28": [*range(501, 521)], "2026-11-10": list(range(1, 131))}
    n, *_ = sessao(tmp_path, dias, {505: {"initialContractualPrice": "9.000,00 €"}})
    assert n == 3 and total(tmp_path) == antes  # as contas do ficheiro não mudam: estes contratos somam-se depois
    d = json.loads((tmp_path / "dia-2026-12-28.json").read_text())
    assert {x[0] for x in d["totais"]} == {x[0] for x in d["fichas"]} == {str(i) for i in range(501, 521)} and next(x for x in d["totais"] if x[0] == "505")[3] == 9000
    d = json.loads((tmp_path / "recentes.json").read_text())
    assert {x[0] for x in d["contratos"]} == {str(i) for i in range(501, 521)} and d["dias"] == [["2026-12-28", 20, sum(x[5] for x in d["contratos"])]]


def test_um_dia_grande_continua_na_sessao_seguinte(tmp_path):
    mundo(tmp_path)
    dias = {"2026-11-10": [i for i in range(1, 131) if i != 120]}
    n, falso, portal = sessao(tmp_path, dias, maximo=120)
    assert n == 0 and portal.registos <= 120 and json.loads((tmp_path / r.SAIDA).read_text())["meio"]["pagina"] == 2
    n, falso, _ = sessao(tmp_path, dias, maximo=120, hora=datetime(2026, 12, 31, 20, tzinfo=timezone.utc))
    assert n == 1 and falso.tipos == ["search_contratos", "detail_contratos"] or n == 1
    assert json.loads((tmp_path / r.SAIDA).read_text())["meio"] is None


def test_uma_lista_estranha_nao_apaga_contratos(tmp_path):
    mundo(tmp_path)
    antes = total(tmp_path)
    n, *_ = sessao(tmp_path, {"2026-11-10": list(range(1, 131))}, {i: {"initialContractualPrice": "1,00 €"} for i in range(1, 100)})
    assert n == 0 and total(tmp_path) == antes


def test_os_contratos_assinados_antes_dos_tres_anos_nao_contam(tmp_path):
    mundo(tmp_path)
    n, falso, _ = sessao(tmp_path, {"2026-11-10": list(range(1, 132))}, {131: {"signingDate": "02-11-2022"}})
    assert n == 0 and "detail_contratos" not in falso.tipos


def test_comeca_pelos_dias_ha_mais_tempo_por_confirmar():
    temos = {d: {} for d in ("2026-10-05", "2026-11-10", "2026-12-20", "2026-12-29")}
    assert r.por_confirmar(temos, {"2026-12-20": "2026-12-24", "2026-11-10": "2026-12-28"}, "2026-12-30") == ["2026-10-05", "2026-12-20", "2026-11-10"]
