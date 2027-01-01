"""Os totais do ano: o ficheiro do IMPIC mais os contratos do portal. Nomes, NIF e valores são FICTÍCIOS."""

import io
import json
import random
import zipfile

from pipeline import contratos as ct
from pipeline import contratos_totais as tt

ENTIDADES = [(f"50100{i:04d}", f"Entidade Fictícia {i}") for i in range(60)] + [("501000901", "Município de Vila Fictícia"), ("501000902", "Câmara Municipal da Aldeia Fictícia")]


def nif(base: str) -> str:
    r = 11 - sum(int(d) * p for d, p in zip(base, range(9, 1, -1))) % 11
    return base + str(0 if r >= 10 else r)


EMPRESAS = [(nif(f"5090{i:04d}"), f"Fictícia {i}, Lda.") for i in range(80)]


def contrato(i: int, rnd: random.Random, pub: str, assinado: str = "2026-05-04") -> dict:
    e = rnd.choice(ENTIDADES)
    venc = [{"nifEntContrato": a, "descEntContrato": b} for a, b in rnd.sample(EMPRESAS, rnd.choice([1, 1, 1, 2, 3]))]
    if i % 9 == 0:
        venc = [{"nifEntContrato": "-", "descEntContrato": "Maria Pessoa Fictícia"}]
    if i % 31 == 0:
        venc = [{"nifEntContrato": "FR123456", "descEntContrato": "Jean Fictif", "codPaisEntContrato": "FRA"}]
    if i % 37 == 0:
        venc = [{"nifEntContrato": "48082845800020", "descEntContrato": "Fictive SAS", "codPaisEntContrato": "FRA"}]
    return {"idcontrato": str(i), "dataPublicacao": pub, "dataCelebracaoContrato": assinado, "precoContratual": round(rnd.lognormvariate(10, 2), 2),
            "tipoprocedimento": rnd.choice(["Ajuste Direto Regime Geral", "Concurso público", "Consulta Prévia"]),
            "tipoContrato": rnd.choice([["Aquisição de serviços"], ["Aquisição de bens móveis"], ["Aquisição de serviços", "Aquisição de bens móveis"]]),
            "adjudicante": [{"nifEntContrato": e[0], "descEntContrato": e[1], "NUTsCod": "PT15"}], "adjudicatarios": venc,
            "CPV": [{"cpvID": rnd.choice(["45000000-7", "79000000-4"])}], "objectoContrato": f"Objeto {i} com Maria Pessoa Fictícia"}


def igual(a: dict, b: dict) -> None:
    ordem = lambda l: sorted(json.dumps(x, ensure_ascii=False, sort_keys=True) for x in l)  # noqa: E731
    for k in a:
        if k in ("empresas", "tipos", "outros_adjudicatarios", "de_outro_pais"):  # contratos divididos em partes: meio cêntimo pode arredondar para qualquer dos lados
            for x, y in zip(*((v if isinstance(v, list) else [v]) for v in (a[k], b[k])), strict=True):
                assert {**x, "valor": 0} == {**y, "valor": 0} and abs(x["valor"] - y["valor"]) < 0.011, k
            continue
        assert (ordem(a[k]) == ordem(b[k])) if isinstance(a[k], list) else a[k] == b[k], k


def escrever(pasta, nome, d):
    (pasta / nome).write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")


def ler(pasta, nome):
    return json.loads((pasta / nome).read_text(encoding="utf-8"))


def test_ficheiro_mais_portal_da_o_mesmo_que_um_ficheiro_com_tudo():
    rnd = random.Random(7)
    antes, depois = [contrato(i, rnd, "2026-12-20") for i in range(3000)], [contrato(i, rnd, "2026-12-28") for i in range(3000, 3400)]
    g = json.loads(json.dumps(ct.somar_ano(antes, 2026).guardar()))
    igual(tt.Totais.de(2026, g).resumo(), ct.resumir_ano(antes, 2026))
    t = tt.Totais.de(2026, g)
    for c in depois:
        t.juntar(tt.contrato(json.loads(json.dumps(tt.linha(c)))))
    a, b = t.resumo(), ct.resumir_ano([*antes, *depois], 2026)
    # O texto do objeto só se guarda nos contratos muito grandes; o resto tem de ser igual ao cêntimo
    for x in (*a["maiores"], *b["maiores"]):
        x["objeto"] = ""
    assert t.incertas("entidades") == t.incertas("empresas") == []
    igual(a, b)


def test_pessoas_singulares_sem_nome():
    rnd = random.Random(1)
    for i in (9, 31):
        assert "Fictícia" not in json.dumps(tt.linha({**contrato(i, rnd, "2026-12-28"), "precoContratual": 9e6})[8:], ensure_ascii=False)
        assert "Fictif" not in json.dumps(tt.linha(contrato(i, rnd, "2026-12-28")))
    r = tt.linha(contrato(37, rnd, "2026-12-28"))
    assert r[8] == [["48082845800020", "Fictive SAS", 1]] and ct.fornecedor(tt.contrato(r)["adjudicatarios"][0]) == "empresa"
    assert [ct.fornecedor(tt.contrato([*r[:8], [x], *r[9:]])["adjudicatarios"][0]) for x in (-1, -3)] == ["singular", "estrangeiro"]


def test_completar(tmp_path):
    rnd = random.Random(3)
    antes = {2025: [contrato(i, rnd, "2026-12-26", "2025-03-01") for i in range(1200)], 2026: [contrato(i, rnd, "2026-12-26") for i in range(1200, 2800)]}
    escrever(tmp_path, "contratos.json", {"anos": [{"ano": 2024, "n": 5}, *(ct.resumir_ano(v, k) for k, v in antes.items())]})
    tt.guardar_ficheiro(tmp_path, {k: {"ate": u, "ficheiro": "2026-12-27T10:00:00", **ct.somar_ano(v, k).guardar()} for (k, v), u in zip(antes.items(), ("2026-12-24", "2026-12-26"))}, 2026)
    assert {k: v["ate"] for k, v in ler(tmp_path, "totais-ficheiro.json")["anos"].items()} == {"2025": "2026-12-26", "2026": "2026-12-26"}
    n = tt.Novos(None, "2026-12-26")
    dia27, dia28 = [contrato(i, rnd, "2026-12-27") for i in range(5000, 5040)], [contrato(i, rnd, "2026-12-28") for i in range(5040, 5080)]
    velho, de_2027 = contrato(5100, rnd, "2026-12-27", "2025-12-30"), contrato(5101, rnd, "2026-12-27", "2027-01-01")
    for c in (*dia27, velho, de_2027, *dia28):
        n.juntar(c["dataPublicacao"], c)
    n.vistos |= {"2026-12-27", "2026-12-28"}
    n.faltam["2026-12-28"] = 3
    escrever(tmp_path, "novos.json", n.resumo())
    assert tt.completar(tmp_path) is True and tt.completar(tmp_path) is False
    anos = {a["ano"]: a for a in ler(tmp_path, "contratos.json")["anos"]}
    # O dia 28 não ficou inteiro: as contas param no dia 27. O ano de 2027 só aparece com mil contratos
    assert anos[2026]["ate"] == anos[2025]["ate"] == "2026-12-27" and (anos[2026]["n"], anos[2025]["n"]) == (1640, 1201) and set(anos) == {2024, 2025, 2026}
    n.faltam.clear()
    escrever(tmp_path, "novos.json", n.resumo())
    tt.completar(tmp_path)
    a = ler(tmp_path, "contratos.json")["anos"][-1]
    assert a["ate"] == "2026-12-28" and a["valor"] == ct.resumir_ano([*antes[2026], *dia27, *dia28], 2026)["valor"]
    # Chega um ficheiro novo, até ao dia 27: os contratos desse dia passam a vir dele e não se contam duas vezes
    tt.guardar_ficheiro(tmp_path, {2026: {"ate": "2026-12-27", "ficheiro": "2026-12-28T10:00:00", **ct.somar_ano([*antes[2026], *dia27], 2026).guardar()}}, 2026)
    tt.completar(tmp_path)
    b = ler(tmp_path, "contratos.json")["anos"][-1]
    assert (b["n"], b["valor"], b["ate"]) == (a["n"], a["valor"], a["ate"])


def test_os_contratos_tardios_de_anos_antigos_ficam_com_as_contas_do_ano(tmp_path):
    rnd = random.Random(4)
    antes = {a: [contrato(1000 * a + i, rnd, "2026-12-26", f"{a}-03-01") for i in range(1100)] for a in (2020, 2023, 2025, 2026)}
    escrever(tmp_path, "contratos.json", {"anos": [ct.resumir_ano(v, k) for k, v in antes.items()]})
    guardar = lambda anos, feito, ate: tt.guardar_ficheiro(tmp_path, {k: {"ate": ate, "ficheiro": f"{feito}T10:00:00", **ct.somar_ano(antes[k], k).guardar()} for k in anos}, 2026)  # noqa: E731
    guardar((2023, 2025, 2026), "2026-12-27", "2026-12-26")
    guardar((2020,), "2026-12-10", "2026-12-09")
    f = ler(tmp_path, "totais-ficheiro.json")
    assert f["ate"] == "2026-12-26" and sorted(f["anos"]) == ["2020", "2023", "2025", "2026"]  # o ficheiro mais velho de um ano antigo não faz recuar os outros
    n = tt.Novos(None, "2026-12-26")
    tardios = [contrato(i, rnd, "2026-12-28", f"{a}-06-01") for i, a in ((9_000_001, 2020), (9_000_002, 2023), (9_000_003, 2023))]
    for c in tardios:
        n.juntar("2026-12-28", c)
    n.vistos |= {"2026-12-27", "2026-12-28"}
    escrever(tmp_path, "novos.json", n.resumo())
    tt.completar(tmp_path)
    anos = {a["ano"]: a for a in ler(tmp_path, "contratos.json")["anos"]}
    assert [anos[a]["n"] for a in antes] == [1101, 1102, 1100, 1100]
    assert anos[2023]["ate"] == "2026-12-28" and anos[2020]["ate"] == "2026-12-09"  # entre o dia 10 e o dia 26 não se sabe o que falta a 2020
    igual(anos[2023] | {"ate": 0, "maiores": []}, ct.resumir_ano([*antes[2023], *tardios[1:]], 2023) | {"ate": 0, "maiores": []})
    # Chega o ficheiro novo do ano corrente e os dias do portal apagam-se: os contratos dos anos antigos ficam, e saem quando o ano se lê outra vez
    guardar((2025, 2026), "2027-01-03", "2027-01-02")
    escrever(tmp_path, "novos.json", tt.Novos(None, "2027-01-02").resumo())
    tt.completar(tmp_path)
    assert [a["n"] for a in ler(tmp_path, "contratos.json")["anos"]] == [1101, 1102, 1100, 1100]
    antes[2023] += tardios[1:]
    guardar((2023,), "2027-01-10", "2027-01-09")
    tt.completar(tmp_path)
    assert [a["n"] for a in ler(tmp_path, "contratos.json")["anos"]] == [1101, 1102, 1100, 1100] and "tardios" not in ler(tmp_path, "totais-ficheiro.json")["anos"]["2023"]


def test_o_dia_em_que_o_ficheiro_foi_feito_le_se_no_portal():
    rnd = random.Random(5)
    t = ct.somar_ano([contrato(1, rnd, "2026-12-26"), contrato(2, rnd, "2026-12-27")], 2026, "2026-12-27")
    assert t.total["n"] == 1 and t.ultimo == "2026-12-26"


def test_lista_dos_maiores_so_avanca_quando_ha_certeza(tmp_path):
    def grande(i, valor, empresa, pub="2026-12-26"):
        return {"idcontrato": str(i), "dataPublicacao": pub, "dataCelebracaoContrato": "2026-05-04", "precoContratual": valor, "tipoprocedimento": "Concurso público", "tipoContrato": ["Aquisição de serviços"],
                "adjudicante": [{"nifEntContrato": ENTIDADES[i % 40][0], "descEntContrato": ENTIDADES[i % 40][1]}], "adjudicatarios": [{"nifEntContrato": empresa[0], "descEntContrato": empresa[1]}]}
    antes = [grande(i, 1000.0, EMPRESAS[i % 15]) for i in range(1500)] + [grande(9000 + i, 9000.0, EMPRESAS[20]) for i in range(1)]
    escrever(tmp_path, "contratos.json", {"anos": [ct.resumir_ano(antes, 2026)]})
    tt.guardar_ficheiro(tmp_path, {2026: {"ate": "2026-12-26", "ficheiro": "2026-12-27T10:00:00", **ct.somar_ano(antes, 2026).guardar()}}, 2026)
    assert ler(tmp_path, "totais-ficheiro.json")["anos"]["2026"]["corte"]["empresas"] == 9000

    def com(valor, empresa):
        n = tt.Novos(None, "2026-12-26")
        n.juntar("2026-12-27", grande(9100, valor, empresa, "2026-12-27"))
        n.vistos.add("2026-12-27")
        escrever(tmp_path, "novos.json", n.resumo())
        tt.completar(tmp_path)
        return ler(tmp_path, "contratos.json")["anos"][-1]
    assert "topo_ate" not in com(500.0, EMPRESAS[20])
    a = com(95_000.0, EMPRESAS[20])  # tinha 9000 €, que o ficheiro guardado não diz: pode ter chegado às quinze primeiras
    assert a["topo_ate"] == "2026-12-26" and EMPRESAS[20][0] not in [e["nif"] for e in a["empresas"]] and a["ate"] == "2026-12-27"


def preparar_ficheiros(tmp_path, monkeypatch, quantos: dict[int, int], feito: str):
    """Um dados.gov.pt de brincar, com um ZIP por ano."""
    from pipeline import contratos_alteracoes, contratos_anuncios, contratos_lupa

    rnd, zips = random.Random(11), {}
    for ano, q in quantos.items():
        l = [contrato(ano * 10_000 + i, rnd, f"{max(ano, 2025)}-12-26" if ano < 2026 else "2026-01-02", f"{ano}-{'05-04' if ano < 2026 else '01-01'}") for i in range(q)]
        if ano == max(quantos):
            l.append(contrato(ano * 10_000 + 9_999, rnd, feito, f"{ano}-01-01"))  # publicado no dia em que o ficheiro foi feito
            l[0]["objectoContrato"] = "Iluminação de Natal"
        b = io.BytesIO()
        with zipfile.ZipFile(b, "w") as z:
            z.writestr("c.json", json.dumps(l))
        zips[ano] = b.getvalue()

    class Cliente:
        def obter(self, url, **_):
            return type("R", (), {"conteudo": zips[int(url[-4:])]})

    disponiveis = lambda _c: {a: {"url": f"https://dados.gov.pt/{a}", "atualizado": f"{feito}T10:00:00"} for a in zips}  # noqa: E731
    for m in (ct, contratos_lupa):
        monkeypatch.setattr(m, "recursos", disponiveis)
    for m, nomes in ((ct, {"SAIDA": "contratos.json"}), (contratos_lupa, {"SAIDA": "lupa.json", "ENTIDADES": "lupa-entidades.json", "EMPRESAS": "lupa-empresas.json", "REDE": "rede.json",
                                                                           "RECENTES": "recentes.json", "SAIDA_CONTRATOS": "contratos.json"})):
        for k, f in nomes.items():
            monkeypatch.setattr(m, k, tmp_path / f)
    monkeypatch.setattr(contratos_lupa, "PASTA", tmp_path)
    monkeypatch.setattr(contratos_alteracoes, "ler", lambda *_: (_ for _ in ()).throw(ValueError("sem alterações")))
    monkeypatch.setattr(contratos_anuncios, "recolher", lambda *_a, **_k: None)
    return Cliente(), contratos_lupa


def test_ficheiro_novo_e_ano_novo(tmp_path, monkeypatch):
    cliente, lupa = preparar_ficheiros(tmp_path, monkeypatch, {2023: 1000, 2024: 1100, 2025: 1200}, "2025-12-27")
    assert ct.recolher(cliente=cliente) and lupa.recolher(cliente)
    anos = ler(tmp_path, "contratos.json")["anos"]
    assert [(a["ano"], a["n"], a.get("ate")) for a in anos] == [(2023, 1000, "2025-12-26"), (2024, 1100, "2025-12-26"), (2025, 1200, "2025-12-26")]
    natal = ler(tmp_path, "natal.json")
    assert ler(tmp_path, "recentes.json")["ficheiro_ate"] == natal["ate"] == ler(tmp_path, "lupa.json")["publicados_ate"] == "2025-12-26" and len(natal["contratos"]) == 1
    # Em janeiro aparece o ficheiro de 2026, com vinte contratos: não faz parar nada e não tem página própria
    cliente, lupa = preparar_ficheiros(tmp_path, monkeypatch, {2023: 1000, 2024: 1100, 2025: 1300, 2026: 20}, "2026-01-03")
    assert ct.recolher(cliente=cliente) and lupa.recolher(cliente)
    d, f = ler(tmp_path, "contratos.json"), ler(tmp_path, "totais-ficheiro.json")
    assert [(a["ano"], a["n"]) for a in d["anos"]] == [(2023, 1000), (2024, 1100), (2025, 1300)] and d["ate"] == "2026-01-02"
    assert f["anos"]["2026"]["total"][0] == 20 and set(f["anos"]) == {"2023", "2024", "2025", "2026"}
    l, r = ler(tmp_path, "lupa.json"), ler(tmp_path, "recentes.json")
    assert [a["ano"] for a in l["anos"]] == [2023, 2024, 2025] and l["janela"]["ano"] == 2025 and l["publicados_ate"] == "2026-01-02"
    assert r["ficheiro_ate"] == "2026-01-02" and sum(c[2] == "2026-01-01" for c in r["contratos"]) >= 20
    # Com o resto lido no portal, 2026 passa os mil e entra
    rnd, n = random.Random(2), tt.Novos(None, "2026-01-02")
    for i in range(990):
        n.juntar("2026-01-03", contrato(1_000_000 + i, rnd, "2026-01-03", "2026-01-02"))
    n.vistos.add("2026-01-03")
    escrever(tmp_path, "novos.json", n.resumo())
    assert tt.completar(tmp_path)
    a = ler(tmp_path, "contratos.json")["anos"][-1]
    assert (a["ano"], a["n"], a["ate"]) == (2026, 1010, "2026-01-03")


def test_os_anos_antigos_da_analise_releem_se_um_de_cada_vez(tmp_path, monkeypatch):
    quantos = {2020: 1000, 2021: 1000, 2023: 1000, 2024: 1100, 2025: 1200}
    cliente, lupa = preparar_ficheiros(tmp_path, monkeypatch, quantos, "2025-12-27")
    assert ct.recolher(cliente=cliente) and lupa.recolher(cliente)
    d = ler(tmp_path, "lupa.json")
    assert {a["ano"]: a.get("ate") for a in d["anos"]} == {2020: "2025-12-26", 2021: "2025-12-26", 2023: None, 2024: None, 2025: None} and set(d["recursos"]) == set(map(str, quantos))
    # Uma semana depois não se volta a ler nenhum; mais de um mês depois, um em cada ficheiro novo
    vezes = []
    for feito in ("2026-01-03", "2026-02-10", "2026-02-17", "2026-02-24"):
        cliente, lupa = preparar_ficheiros(tmp_path, monkeypatch, {k: v + 7 for k, v in quantos.items()}, feito)
        assert ct.recolher(cliente=cliente) and lupa.recolher(cliente)
        vezes.append([a["n"] for a in ler(tmp_path, "lupa.json")["anos"]][:2])
    assert vezes == [[1000, 1000], [1007, 1000], [1007, 1007], [1007, 1007]]


def test_os_maiores_da_analise_tem_os_mesmos_contratos_que_os_totais(tmp_path, monkeypatch):
    """Dos últimos dias faltam pormenores (quem concorreu, os prazos): a análise para na véspera, mas o valor de cada entidade não."""
    cliente, lupa = preparar_ficheiros(tmp_path, monkeypatch, {2023: 1000, 2024: 1100, 2025: 1200}, "2025-12-27")
    assert ct.recolher(cliente=cliente) and lupa.recolher(cliente)
    lido = {2025: list(ct.contratos_do_json(zipfile.ZipFile(io.BytesIO(cliente.obter("https://dados.gov.pt/2025").conteudo)).open("c.json")))}
    rnd, n = random.Random(6), tt.Novos(None, "2025-12-26")
    for i in range(60):
        n.juntar("2025-12-27", contrato(2_000_000 + i, rnd, "2025-12-27", "2025-12-20"))
    n.vistos.add("2025-12-27")
    n.fichas.clear()
    n.gravar(tmp_path)
    assert tt.completar(tmp_path) and lupa.analisar(tmp_path) and not lupa.analisar(tmp_path)
    l, c = ler(tmp_path, "lupa.json"), ler(tmp_path, "contratos.json")
    assert (l["publicados_ate"], l["fluxos_ate"], c["ate"]) == ("2025-12-26", "2025-12-27", "2025-12-27") and l["anos"][-1]["n"] == 1201
    # O contrato publicado no dia em que o ficheiro foi feito já lá está, e no portal ainda não: é a única diferença
    extra = [x for x in lido[2025] if x["dataPublicacao"] == "2025-12-27"]
    totais = {e["nome"]: e["valor"] + sum(x["precoContratual"] for x in extra if x["adjudicante"][0]["nifEntContrato"] == e["nif"]) for e in c["anos"][-1]["entidades"]}
    assert all(abs(totais[e["nome"]] - e["valor"]) <= 1 for e in l["anos"][-1]["fluxos"][:5])


def test_endereco_do_conjunto_muda_com_o_ano():
    from pipeline.rede import PedidoInvalido

    pedidos = []

    class Cliente:
        def obter(self, url):
            pedidos.append(url)
            if "2026" in url:
                raise PedidoInvalido("HTTP 404")
            return type("R", (), {"texto": '{"resources": []}'})
    assert ct.conjunto(Cliente(), ct.API, 2027) == {"resources": []} and pedidos[1].endswith("de-2012-a-2027/")
