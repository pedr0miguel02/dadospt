"""Todos os contratos de cada câmara (pipeline/contratos_camaras.py). Nomes, NIF e valores são FICTÍCIOS."""

import io
import json
import zipfile

from pipeline import contratos as ct
from pipeline import contratos_camaras as cm
from pipeline.contratos_recentes import Recentes, registo

VILA, ALDEIA = ("501000909", "Município de Vila Fictícia"), ("501000917", "Câmara Municipal da Aldeia Fictícia")
EMPRESA, PESSOA = ("508426936", "Fictícia, Lda."), ("-", "Maria Pessoa Fictícia")


def contrato(i, pub, assinado, entidade=VILA, vencedor=EMPRESA, valor=1000.4, objeto="Obra na escola"):
    return {"idcontrato": str(i), "dataPublicacao": pub, "dataCelebracaoContrato": assinado, "precoContratual": valor, "tipoprocedimento": "Concurso público", "tipoContrato": ["Aquisição de serviços"],
            "adjudicante": [{"nifEntContrato": entidade[0], "descEntContrato": entidade[1]}], "adjudicatarios": [{"nifEntContrato": vencedor[0], "descEntContrato": vencedor[1]}],
            "CPV": [{"cpvID": "45000000-7", "cpvdescricao": "Construção"}], "objectoContrato": objeto, "localExecucao": ["Portugal, Faro, Vila Fictícia"]}


def ler(pasta, nome):
    return json.loads((pasta / nome).read_text(encoding="utf-8"))


def recentes(pasta, contratos, ate_ficheiro=""):
    r = Recentes()
    for c in contratos:
        r.juntar_registo(registo(c))
    (pasta / "recentes.json").write_text(json.dumps({"ficheiro_ate": ate_ficheiro, **r.resumo()}), encoding="utf-8")


def ids(d):
    return [c[0] for c in d["contratos"]]


def test_duas_partes_e_troca_dos_anos_lidos(tmp_path):
    l = cm.Camaras()
    for ano, c in ((2026, contrato(6, "2026-12-20", "2026-12-01")), (2024, contrato(4, "2024-05-02", "2024-05-01", vencedor=PESSOA, objeto="Avença com Maria Pessoa Fictícia")),
                   (2023, contrato(3, "2024-01-09", "2023-12-28")), (2012, contrato(2, "2012-03-02", "2012-03-01", ALDEIA)), (2026, contrato(7, "2026-12-21", "2026-12-02", ("600000000", "Hospital Fictício")))):
        l.juntar(ano, c)
    cm.gravar(tmp_path, l, dict.fromkeys((2012, 2023, 2024, 2026), "2026-12-27T10:00:00"))
    assert ids(ler(tmp_path, "camara-501000909.json")) == ["6", "4"] and ids(ler(tmp_path, "camara-501000909-antes.json")) == ["3"]
    assert not (tmp_path / "camara-501000917.json").exists() and ids(ler(tmp_path, "camara-501000917-antes.json")) == ["2"] and not (tmp_path / "camara-600000000.json").exists()
    pessoa = ler(tmp_path, "camara-501000909.json")["contratos"][1]
    assert pessoa[3] == -1 and pessoa[6] == "Construção" and "Maria" not in (tmp_path / "camara-501000909.json").read_text(encoding="utf-8")
    i = ler(tmp_path, "camaras.json")
    assert i["anos"]["2026"] == {"ate": "2026-12-26", "ficheiro": "2026-12-27T10:00:00", "n": 1} and i["camaras"] == dict((ALDEIA, VILA)[::-1])
    # O ano volta a ler-se: o contrato que deixou de lá estar sai e os dos outros anos ficam
    l = cm.Camaras()
    l.juntar(2026, contrato(8, "2026-12-29", "2026-12-20"))
    cm.gravar(tmp_path, l, {2026: "2027-01-03T10:00:00"})
    assert ids(ler(tmp_path, "camara-501000909.json")) == ["8", "4"] and ids(ler(tmp_path, "camara-501000909-antes.json")) == ["3"]


def test_contratos_depois_do_ficheiro(tmp_path):
    tudo = [contrato(10 + i, f"2026-12-{20 + i}", "2026-12-01") for i in range(10)]
    recentes(tmp_path, tudo[:8])
    assert cm.completar(tmp_path) and not cm.completar(tmp_path)
    d = ler(tmp_path, "camaras-novos.json")
    assert d["desde"] == "2026-12-20" and ids(d["camaras"][VILA[0]]) == [str(17 - i) for i in range(8)]
    # Dias depois, recentes.json já não tem os primeiros: ficam os que já se tinham, desde que não haja dias pelo meio
    recentes(tmp_path, tudo[5:])
    cm.completar(tmp_path)
    d = ler(tmp_path, "camaras-novos.json")
    assert d["desde"] == "2026-12-20" and len(d["camaras"][VILA[0]]["contratos"]) == 10
    recentes(tmp_path, [contrato(50, "2027-02-10", "2027-02-01")])
    cm.completar(tmp_path)
    d = ler(tmp_path, "camaras-novos.json")
    assert d["desde"] == "2027-02-10" and ids(d["camaras"][VILA[0]]) == ["50"]


def test_ficheiro_novo_tira_os_que_ja_tem(tmp_path):
    recentes(tmp_path, [contrato(1, "2026-12-26", "2026-12-01"), contrato(2, "2026-12-28", "2026-12-01"), contrato(3, "2026-12-26", "2019-12-01")])
    l = cm.Camaras()
    l.juntar(2026, contrato(1, "2026-12-26", "2026-12-01"))
    cm.gravar(tmp_path, l, {2026: "2026-12-27T10:00:00"})
    cm.completar(tmp_path)
    # O 3 foi assinado em 2019 e o ficheiro desse ano ainda não se leu
    assert ids(ler(tmp_path, "camaras-novos.json")["camaras"][VILA[0]]) == ["2", "3"]


def test_historico_le_se_aos_poucos(tmp_path, monkeypatch):
    zips, pedidos = {}, []
    for ano in range(2012, 2027):
        l = [contrato(ano * 10_000 + i, f"{ano}-06-02", f"{ano}-06-01", VILA if i % 4 == 0 else ("600000000", "Hospital Fictício")) for i in range(1000)]
        b = io.BytesIO()
        with zipfile.ZipFile(b, "w") as z:
            z.writestr("c.json", json.dumps(l))
        zips[ano] = b.getvalue()

    class Cliente:
        def obter(self, url, **_):
            pedidos.append(int(url[-4:]))
            return type("R", (), {"conteudo": zips[pedidos[-1]]})

    monkeypatch.setattr(ct, "recursos", lambda _c: {a: {"url": f"https://dados.gov.pt/{a}", "atualizado": "2026-12-27T10:00:00"} for a in zips})
    monkeypatch.setattr(ct, "SAIDA", tmp_path / "contratos.json")
    ct.recolher(cliente=Cliente())
    assert len(pedidos) == 15 and len(ler(tmp_path, "camaras.json")["anos"]) == 15
    a, b = ler(tmp_path, "camara-501000909.json"), ler(tmp_path, "camara-501000909-antes.json")
    assert (len(a["contratos"]), len(b["contratos"])) == (750, 3000)
    # O número de contratos de cada câmara é o dos totais do ano
    for x in ler(tmp_path, "contratos.json")["anos"]:
        assert x["municipios"][0]["n"] == sum((c[2] or c[1])[:4] == str(x["ano"]) for c in (*a["contratos"], *b["contratos"])) == 250
    # Já com os totais feitos, mas sem as câmaras: lê o que o tempo deixar, a começar pelos mais recentes, e continua na vez seguinte
    for f in tmp_path.glob("camara*"):
        f.unlink()
    relogio = iter(range(0, 10_000, 130))
    monkeypatch.setattr(ct.time, "monotonic", lambda: next(relogio))
    pedidos.clear()
    ct.recolher(cliente=Cliente())
    primeiros = list(pedidos)
    assert primeiros[:3] == [2025, 2026, 2024] and 4 <= len(primeiros) < 15
    for _ in range(5):
        ct.recolher(cliente=Cliente())
    assert sorted(pedidos) == list(range(2012, 2027))
    assert len(ler(tmp_path, "camara-501000909-antes.json")["contratos"]) == 3000


def test_os_dias_lidos_no_portal_e_que_contam(tmp_path):
    """Com o portal parado mais dias do que recentes.json tem, as câmaras ficavam sem os contratos do meio; e um contrato anulado ficava."""
    from pipeline.contratos_totais import Novos

    novos = Novos(None, "2026-12-26")
    tudo = [contrato(10 + i, f"2026-12-{27 + i}", "2026-12-01") for i in range(4)] + [contrato(20 + i, f"2027-01-{15 + i}", "2027-01-02") for i in range(3)]
    for c in tudo:
        novos.juntar(c["dataPublicacao"], {**c, "fundamentacao": ""})
    novos.gravar(tmp_path)
    recentes(tmp_path, tudo[:4])
    cm.completar(tmp_path)
    recentes(tmp_path, tudo[5:])  # os de 27 de dezembro a 15 de janeiro já não estão nos recentes
    cm.completar(tmp_path)
    d = ler(tmp_path, "camaras-novos.json")
    assert d["desde"] == "2026-12-27" and ids(d["camaras"][VILA[0]]) == ["22", "21", "20", "13", "12", "11", "10"]
    assert d["camaras"][VILA[0]]["contratos"][2][4:] == [1000, "p", "Obra na escola", "45"]
    del novos.dias["2026-12-28"]["11"], novos.fichas["2026-12-28"]["11"]
    novos.dias["2026-12-28"]["99"] = [*novos.dias["2026-12-29"]["12"]]
    novos.dias["2026-12-28"]["99"][0] = "99"
    novos.gravar(tmp_path)
    cm.completar(tmp_path)
    assert ids(ler(tmp_path, "camaras-novos.json")["camaras"][VILA[0]]) == ["22", "21", "20", "13", "12", "99", "10"]
