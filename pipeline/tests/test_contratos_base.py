"""A leitura dos últimos contratos no Portal BASE: as regras do IMPIC, a conversão da ficha e o que fica por ler."""

import csv
import io
import json
from datetime import datetime, timedelta, timezone

import pytest

from pipeline import contratos_base as b
from pipeline.contratos_recentes import Recentes, registo


def ficha(i, dia="30-12-2026", **k):
    return {"id": i, "publicationDate": dia, "signingDate": "18-12-2026", "executionPlace": "Portugal, Faro, Vila Real Sto Antonio",
            "contracting": [{"nif": "506833224", "description": "Município de Vila Real de Santo António"}],
            "contracted": [{"nif": "508426936", "description": "Fictícia, Lda."}], "cpvs": "79211000-6", "cpvsDesignation": "Serviços de contabilidade",
            "cpvsType": "Principal", "initialContractualPrice": "36.000,50 €", "contractingProcedureType": "Ajuste Direto Regime Geral",
            "objectBriefDescription": "Certificação de contas", **k}


class Relogio:
    def __init__(self, t):
        self.t = t

    def __call__(self):
        return self.t


OUTRAS = {"Fundamentação": "contractFundamentationType", "Regime": "regime", "Prazo de Execução": "executionDeadline", "Valor Estimado Procedimento": "estimatedBasePrice",
          "Preço Total Efetivo": "totalEffectivePrice", "Causas das Alterações ao Preço": "causesPriceChange", "Ligação para Peças do Procedimento": "contractingProcedureUrl"}
COLUNAS = ["Objeto do Contrato", "Tipo de Procedimento", "CPV", "CPV Tipo ", "CPV Designação", "Entidade(s) Adjudicante(s)", "Entidade(s) Adjudicatária(s)",
           "Preço Contratual", "Data de Publicação", "Data de Celebração do Contrato", "Local de Execução", *OUTRAS]


def no_csv(d):
    gente = lambda l: ", ".join(x["description"] + ("" if x["nif"] == "-" else f" ({x['nif']})") for x in l)  # noqa: E731
    return dict(zip(COLUNAS, [d["objectBriefDescription"], d["contractingProcedureType"], d["cpvs"], d["cpvsType"], d["cpvsDesignation"], gente(d["contracting"]),
                              gente(d["contracted"]), d["initialContractualPrice"], d["publicationDate"], d["signingDate"], d["executionPlace"],
                              *(d.get(k) or "" for k in OUTRAS.values())]))


def escrever(linhas):
    f = io.StringIO()
    w = csv.DictWriter(f, COLUNAS, delimiter=";")
    w.writeheader()
    w.writerows(linhas)
    return "\ufeff" + f.getvalue()


# O que o portal responde quando se pede um contrato que não existe
VAZIA = {"id": 0, "publicationDate": None, "signingDate": None, "contracting": None, "contracted": None}


class Falso:
    """Um portal de brincar: {dia: [ids]}, com o preço igual ao número do contrato. `recusar`: os pedidos a que a firewall responde com um aviso."""

    def __init__(self, dias, relogio, recusar=()):
        self.dias, self.relogio, self.recusar, self.n, self.tipos = dias, relogio, set(recusar), 0, []

    def ficha(self, i, dia):
        return ficha(i, "-".join(reversed(dia.split("-"))), initialContractualPrice=f"{i},50 €")

    def obter(self, url, formulario=None, params=None, **_):
        self.n += 1
        self.relogio.t += timedelta(seconds=0.5)
        pedido = formulario or params
        self.tipos.append(pedido["type"])
        if self.n in self.recusar:
            return type("R", (), {"texto": "<HTML><TITLE>Firewall Alert</TITLE></HTML>"})
        if pedido["type"] == "detail_contratos":
            i = int(pedido["id"])
            dia = next((d for d, l in self.dias.items() if i in l), None)
            r = self.ficha(i, dia) if dia else VAZIA
        elif pedido["type"] == "csv_contratos":
            dia = pedido["desdedatapublicacao"]
            l = [i for i in self.dias.get(dia, []) if int(pedido["desdeprecocontrato"]) <= i + 0.5 <= int(pedido["ateprecocontrato"])]
            return type("R", (), {"texto": escrever([no_csv(self.ficha(i, dia)) for i in l[: b.POR_EXPORTACAO]])})
        else:
            dia = pedido["query"][-10:]
            l, p = self.dias.get(dia, []), int(pedido["page"])
            fichas = [self.ficha(i, dia) for i in l[p * b.POR_PAGINA:(p + 1) * b.POR_PAGINA]]
            r = {"total": len(l), "items": [{**{k: f[k] for k in ("id", "objectBriefDescription", "initialContractualPrice", "signingDate")},
                                             **{k: "; ".join(e["description"] for e in f[k]) for k in ("contracting", "contracted")}} for f in fichas]}
        return type("R", (), {"texto": json.dumps(r)})


def preparar(tmp_path, dias, quando="2026-12-30T20:00:00+00:00", recusar=(), minutos=55):
    r = Recentes()
    r.juntar_registo(registo(b.como_no_ficheiro(ficha(1, "28-12-2026"))))
    s = tmp_path / "recentes.json"
    if not s.exists():
        s.write_text(json.dumps({"fonte": "x", "url": "y", "atualizado": "2026-12-29T00:00:00Z", **r.resumo()}), encoding="utf-8")
    relogio, pausas = Relogio(datetime.fromisoformat(quando)), []

    def dormir(x):
        pausas.append(x)
        relogio.t += timedelta(seconds=x)

    f = Falso(dias, relogio, recusar)
    return s, b.Portal(f, relogio, dormir, minutos), f, pausas


def test_so_fora_do_horario_das_pessoas():
    for hora, sim in ((8, True), (9, False), (13, False), (17, False), (18, True), (23, True), (0, True)):
        assert b.permitido(datetime(2026, 12, 30, hora, 0, tzinfo=timezone.utc)) is sim
    assert not b.permitido(datetime(2026, 12, 30, 8, 56, tzinfo=timezone.utc))
    # No verão, Lisboa está uma hora à frente do UTC
    assert not b.permitido(datetime(2026, 7, 1, 8, 0, tzinfo=timezone.utc)) and b.permitido(datetime(2026, 7, 1, 17, 0, tzinfo=timezone.utc))


def test_de_dia_nao_faz_nenhum_pedido(tmp_path):
    s, portal, f, _ = preparar(tmp_path, {"2026-12-30": [2, 3]}, quando="2026-12-30T11:00:00+00:00")
    assert b.recolher(portal, s) is False and f.n == 0


def test_conversao():
    r = registo(b.como_no_ficheiro(ficha(7)))
    assert r == ("2026-12-30", "7", "2026-12-18", ("506833224", "Município de Vila Real de Santo António"), ("508426936", "Fictícia, Lda."),
                 36000, "a", "Certificação de contas", ["Faro|Vila Real Sto Antonio"], "79")
    pessoa = registo(b.como_no_ficheiro(ficha(8, contracted=[{"nif": "-", "description": "Maria Fictícia"}], objectBriefDescription="Avença com Maria Fictícia")))
    assert pessoa[4] == -1 and pessoa[7] == "Serviços de contabilidade" and "Maria" not in str(pessoa)
    assert registo(b.como_no_ficheiro(ficha(9, contracted=[{"nif": "IE1234567X", "description": "John Fictional"}])))[4] == -3
    dois = registo(b.como_no_ficheiro(ficha(10, executionPlace="Portugal, Lisboa, Loures<BR/>Portugal, Santarém, Tomar<BR/>Portugal", cpvs="72267000-4 | 45000000-7",
                                            cpvsDesignation="Reparação | Construção", cpvsType="Suplementar | Principal")))
    assert dois[8] == ["Lisboa|Loures", "Santarém|Tomar"] and dois[9] == "45"


def test_le_os_dias_que_faltam_e_so_o_que_e_novo(tmp_path):
    dias = {"2026-12-30": list(range(200, 320)), "2026-12-29": [100, 101]}
    s, portal, f, pausas = preparar(tmp_path, dias)
    assert b.recolher(portal, s) is True
    d = json.loads(s.read_text(encoding="utf-8"))
    assert d["ate"] == "2026-12-30" and d["ficheiro_ate"] == "2026-12-28" and d["faltam"] == {}
    assert {x[0]: x[1] for x in d["dias"]} == {"2026-12-28": 1, "2026-12-29": 2, "2026-12-30": 120}
    # Dia 30: três páginas da lista e uma exportação. Dia 29: uma página e, como são só dois, a ficha de cada um
    assert min(pausas) >= 0 and f.tipos == ["search_contratos"] * 3 + ["csv_contratos", "search_contratos"] + ["detail_contratos"] * 2
    # À segunda vez, só pergunta quantos há em cada dia
    dias["2026-12-30"].insert(0, 999)
    s, portal, f, _ = preparar(tmp_path, dias, quando="2026-12-30T22:00:00+00:00")
    assert b.recolher(portal, s) is True and f.tipos.count("detail_contratos") == 1 and "csv_contratos" not in f.tipos
    assert json.loads(s.read_text(encoding="utf-8"))["contratos"][0][0] == "999"


def test_o_limite_por_sessao_e_o_que_fica_por_ler(tmp_path):
    dias = {"2026-12-30": list(range(1000, 1600)), "2026-12-29": [100, 101]}
    s, portal, f, _ = preparar(tmp_path, dias)
    b.recolher(portal, s, maximo=300)
    d = json.loads(s.read_text(encoding="utf-8"))
    assert d["faltam"] == {"2026-12-30": 350} and portal.registos <= 300  # uma exportação de 250 e as duas fichas do dia 29
    s, portal, f, _ = preparar(tmp_path, dias)
    b.recolher(portal, s)
    assert json.loads(s.read_text(encoding="utf-8"))["faltam"] == {} and f.tipos.count("csv_contratos") == 2


def test_nunca_chega_ao_limite_da_firewall(tmp_path):
    s, portal, f, _ = preparar(tmp_path, {"2026-12-30": list(range(1000, 4000))})
    portal.maximo_de_pedidos = 40
    b.recolher(portal, s, maximo=10_000)
    assert f.n == 40 and b.PEDIDOS < 230
    assert json.loads(s.read_text(encoding="utf-8"))["faltam"]["2026-12-30"] == 3000


def test_recusas(tmp_path):
    dias = {"2026-12-30": [200, 201, 202]}
    s, portal, f, pausas = preparar(tmp_path, dias, recusar=(3,))
    assert b.recolher(portal, s) and b.ESPERA in pausas and json.loads(s.read_text(encoding="utf-8"))["faltam"] == {}
    outro = tmp_path / "b"
    outro.mkdir()
    s, portal, f, _ = preparar(outro, dias, recusar=(3, 4))
    assert b.recolher(portal, s) and f.n == 4  # à segunda recusa seguida, para
    assert json.loads(s.read_text(encoding="utf-8"))["faltam"] == {"2026-12-29": -1, "2026-12-30": 2}
    mais = tmp_path / "c"
    mais.mkdir()
    s, portal, f, _ = preparar(mais, dias, recusar=(1, 2))
    with pytest.raises(RuntimeError):
        b.recolher(portal, s)


def test_intervalos_de_preco():
    precos = [float(x) for x in range(1, 1001)]
    r = b.intervalos(precos, precos)
    assert all(sum(de <= p <= ate for p in precos) <= b.POR_EXPORTACAO for de, ate in r) and all(any(de <= p <= ate for de, ate in r) for p in precos)
    assert len(r) == 4 and b.intervalos(precos, [10.5, 20.0]) == [(10, 20)]
    assert b.intervalos([5.0] * 300 + [9.0], [5.0] * 300 + [9.0]) == [(9, 9)]  # trezentos com o mesmo preço não cabem numa exportação


def test_a_exportacao_so_serve_quando_e_certa():
    um, dois = {"nif": "508426936", "description": "Um | (Portugal), Lda."}, {"nif": "500000000", "description": "Dois, S.A."}
    sem_nif = {"nif": "-", "description": "Um | (Portugal), Lda."}
    casos = [(ficha(7), True), (ficha(8, contracted=[{"nif": "-", "description": "Maria Fictícia"}]), True), (ficha(9, contracted=[{"nif": "48082845800020", "description": "Fictive SA"}]), True),
             (ficha(10, contracted=[um], executionPlace="Portugal, Lisboa, Loures<BR/>Portugal, Santarém, Tomar"), True), (ficha(11, contracted=[um, dois]), False),
             (ficha(12, contracted=[{"nif": "-", "description": "Maria Fictícia"}, dois]), False), (ficha(13, contracting=[sem_nif]), False), (ficha(14, contracted=[sem_nif]), False),
             (ficha(15, contracted=[{"nif": "B-82612599", "description": "Fictive SL"}]), True),
             (ficha(16, contracted=[{"nif": "508426936", "description": "Um &amp; Dois, Lda."}]), True)]
    for f, certa in casos:
        x = next(csv.DictReader(io.StringIO(escrever([no_csv(f)]).lstrip("\ufeff")), delimiter=";"))
        lida = b.como_na_ficha(x, str(f["id"]))
        assert b.confere({k: "; ".join(e["description"] for e in f[k]) for k in ("contracting", "contracted")}, lida) is certa, f["id"]
        if certa:
            assert registo(b.como_no_ficheiro(lida)) == registo(b.como_no_ficheiro(f))


def test_contrato_com_varios_vencedores_le_se_na_ficha(tmp_path):
    s, portal, f, _ = preparar(tmp_path, {"2026-12-30": list(range(200, 240))})
    normal = f.ficha
    f.ficha = lambda i, dia: {**normal(i, dia), **({"contracted": [{"nif": "508426936", "description": "Fictícia, Lda."}, {"nif": "509445551", "description": "Outra, S.A."}]} if i == 210 else {})}
    assert b.recolher(portal, s) and f.tipos.count("detail_contratos") == 1
    d = json.loads(s.read_text(encoding="utf-8"))
    assert {c[0]: c[4] for c in d["contratos"]}["210"] == -2 and d["faltam"] == {} and len(d["nomes"]) == 2


def test_texto_com_sinais_em_html():
    from pipeline.contratos import _limpo, sem_html
    assert sem_html("Pinto &amp; Cruz, valor &#8805; 5 &amp;#8211; D&apos;Ouro") == "Pinto & Cruz, valor ≥ 5 – D'Ouro"
    assert _limpo("Hot&Cold; Lda") == "Hot&Cold Lda" and sem_html("A & B; C") == "A & B; C"


def test_ligar_so_quando_ha_certeza():
    def par(i, **k):
        f = ficha(i, **k)
        return {**{c: f[c] for c in ("id", "objectBriefDescription", "initialContractualPrice", "signingDate")}, "contracting": f["contracting"][0]["description"], "contracted": f["contracted"][0]["description"]}, no_csv(f)
    pares = [par(1), par(2, objectBriefDescription="Outra coisa"), par(3, initialContractualPrice="9,00 €")]
    lista, exp = [p[0] for p in pares], [p[1] for p in pares]
    assert list(b.ligar(lista, exp)) == ["1", "2", "3"]
    trocado = b.ligar(lista, exp[::-1])
    assert trocado["2"]["Objeto do Contrato"] == "Outra coisa" and trocado["3"]["Preço Contratual"] == "9,00 €"
    assert set(b.ligar(lista, exp[:2])) == {"1", "2"}


def test_os_contratos_do_portal_sobrevivem_a_um_ficheiro_novo():
    guardado = Recentes()
    for i, dia in ((1, "28-12-2026"), (2, "29-12-2026"), (3, "30-12-2026")):
        guardado.juntar_registo(registo(b.como_no_ficheiro(ficha(i, dia))))
    novo = Recentes()
    novo.juntar_registo(registo(b.como_no_ficheiro(ficha(2, "29-12-2026"))))
    novo.juntar_guardados(guardado.resumo(), depois_de=novo.ultimo)
    assert [c[0] for c in novo.resumo()["contratos"]] == ["3", "2"]


def test_contrato_assinado_antes_dos_tres_anos_fica_nos_recentes():
    # Publicado agora, mas assinado em 2022: está no ficheiro de 2022, que não se lê com os dos três últimos anos
    guardado = Recentes()
    for i, assinado in ((1, "05-05-2022"), (2, "20-12-2026")):
        guardado.juntar_registo(registo(b.como_no_ficheiro(ficha(i, "29-12-2026", signingDate=assinado))))
    novo = Recentes()
    novo.juntar_registo(registo(b.como_no_ficheiro(ficha(3, "30-12-2026"))))
    novo.juntar_guardados(guardado.resumo(), depois_de="2026-12-30", antes_do_ano=2024)
    assert [c[0] for c in novo.resumo()["contratos"]] == ["3", "1"] and novo.resumo()["dias"][0][:2] == ["2026-12-29", 1]


def test_camara_sem_concelho_no_local_e_nomes_cortados():
    r = Recentes()
    for i in range(40):
        r.juntar_registo(registo(b.como_no_ficheiro(ficha(i + 1, "01-02-2026", executionPlace="Portugal"))))
    r.juntar_registo(registo(b.como_no_ficheiro(ficha(99, contracted=[{"nif": "508426936", "description": "ictícia, Lda."}]))))
    d = r.resumo()
    assert len(d["contratos"]) == 25  # os últimos da câmara, mesmo sem concelho no local de execução
    assert d["nomes"][1] == ["508426936", "Fictícia, Lda."]


def test_anuncios_de_concursos(tmp_path):
    velho = {"n": "10/2026", "p": "2026-12-20", "l": "2027-01-10", "e": ["506833224", "Município de Vila Real de Santo António"], "o": "Obra na escola", "t": "o", "v": 100.0,
             "c": [], "m": "Concurso público", "k": [["Preço", 100.0]], "nl": 0, "d": None, "s": "https://exemplo.pt/pecas/1"}
    s = tmp_path / "concursos.json"
    s.write_text(json.dumps({"ate": "2026-12-28", "abertos": [velho], "regioes": {"506833224": "Algarve"}}), encoding="utf-8")
    comum = {"drPublicationDate": "29-12-2026", "modelType": "Concurso público", "contractType": "Empreitadas de obras públicas", "cpvs": "45000000-7, Construção<BR/>71000000-8, Arquitetura",
             "contractingEntities": [{"nif": "506833224", "description": "Município de Vila Real de Santo António"}], "reference": "https://files.diariodarepublica.pt/x.pdf"}
    fichas = {
        1: {**comum, "announcementNumber": "11/2026", "contractDesignation": "OBRA NA ESCOLA", "basePrice": "1.200,50 €", "contractingProcedureUrl": "https://exemplo.pt/pecas/1", "type": "Anúncio de Alteração"},
        2: {**comum, "announcementNumber": "12/2026", "contractDesignation": "Outra obra", "basePrice": "0,00 €", "type": "Anúncio de concurso urgente"},
    }
    linhas = [{"id": 1, "type": "Anúncio de Alteração", "proposalDeadline": "20-01-2027"}, {"id": 2, "type": "Anúncio de concurso urgente", "proposalDeadline": "31-12-2026"},
              {"id": 3, "type": "Anúncio de procedimento", "proposalDeadline": "29-12-2026"}]
    relogio, pedidas = Relogio(datetime(2026, 12, 30, 20, 0, tzinfo=timezone.utc)), []

    class Anuncios:
        def obter(self, url, formulario=None, **_):
            if formulario["type"] == "detail_anuncios":
                pedidas.append(int(formulario["id"]))
                return type("R", (), {"texto": json.dumps(fichas[int(formulario["id"])])})
            do_dia = linhas if formulario["query"].endswith("2026-12-29") else []
            return type("R", (), {"texto": json.dumps({"total": len(do_dia), "items": do_dia})})

    portal = b.Portal(Anuncios(), relogio, lambda x: None)
    assert b.recolher_anuncios(portal, s) == 2 and pedidas == [1, 2]  # o que já acabou não se abre
    d = json.loads(s.read_text(encoding="utf-8"))
    assert [x["n"] for x in d["abertos"]] == ["12/2026", "11/2026"] and d["ate"] == "2026-12-29" and d["ficheiro_ate"] == "2026-12-28"
    novo = d["abertos"][1]
    assert novo["a"] == ["10/2026", "2026-12-20"] and novo["v"] == 1200.5 and novo["r"] == "Algarve" and novo["t"] == "o" and novo["b"] == 1
    assert novo["c"] == [["45000000-7", "Construção"], ["71000000-8", "Arquitetura"]] and d["abertos"][0]["v"] is None and d["abertos"][0]["u"] == 1
    assert b.recolher_anuncios(b.Portal(Anuncios(), relogio, lambda x: None), s) == 0 and pedidas == [1, 2]


def test_contas_do_ano_com_o_que_ja_se_tinha_nos_recentes(tmp_path):
    from pipeline import contratos_totais as t

    dias = {"2026-12-30": [300, 301], "2026-12-29": list(range(100, 140))}
    s, portal, f, _ = preparar(tmp_path, dias)
    b.recolher(portal, s)  # sem as contas do ficheiro, só os recentes
    assert not (tmp_path / "novos.json").exists()
    (tmp_path / t.FICHEIRO).write_text(json.dumps({"ate": "2026-12-28", "anos": {}}), encoding="utf-8")
    s, portal, f, _ = preparar(tmp_path, dias, quando="2026-12-31T06:20:00+00:00")
    assert b.recolher(portal, s, maximo=30) is True  # não cabe a exportação do dia 29
    n = json.loads((tmp_path / "novos.json").read_text(encoding="utf-8"))
    assert n["faltam"] == {"2026-12-29": 40} and n["ate"] == "2026-12-28" and portal.registos <= 30
    s, portal, f, _ = preparar(tmp_path, dias, quando="2026-12-31T20:00:00+00:00")
    b.recolher(portal, s)
    n = json.loads((tmp_path / "novos.json").read_text(encoding="utf-8"))
    novos = t.Novos.abrir(tmp_path, "2026-12-28")
    assert n["faltam"] == {} and n["ate"] == novos.analise_ate() == "2026-12-30" and "contratos" not in n
    assert {d: len(v) for d, v in novos.dias.items()} == {"2026-12-29": 40, "2026-12-30": 2} and novos.dias["2026-12-29"]["100"][3] == 100.5
    s, portal, f, _ = preparar(tmp_path, dias, quando="2026-12-31T21:00:00+00:00")
    assert b.recolher(portal, s) is False and f.n == 3  # uma pergunta por dia, e mais nada
    assert json.loads(s.read_text(encoding="utf-8"))["faltam"] == {}


def test_o_que_a_analise_precisa_dos_contratos_novos(tmp_path):
    from pipeline import contratos_totais as t
    from pipeline.contratos_lupa import CONCS, CONVS, NCON, PROC, linha

    s, portal, f, _ = preparar(tmp_path, {"2026-12-30": list(range(200, 240))})
    b.recolher(portal, s)
    (tmp_path / t.FICHEIRO).write_text(json.dumps({"ate": "2026-12-29", "anos": {}}), encoding="utf-8")
    # Um dia lido pela versão anterior, que só guardava os totais
    antigos = [t.linha(b.como_no_ficheiro(ficha(i))) for i in range(200, 240)]
    (tmp_path / "novos.json").write_text(json.dumps({"depois_de": "2026-12-29", "ate": "2026-12-30", "faltam": {}, "vistos": ["2026-12-30"], "contratos": antigos}), encoding="utf-8")
    velho = t.Novos.abrir(tmp_path, "2026-12-29")
    assert velho.ate() == "2026-12-30" and velho.analise_ate() == "2026-12-29" and velho.incompletos() == ["2026-12-30"]
    s, portal, f, _ = preparar(tmp_path, {"2026-12-30": list(range(200, 240))})
    normal, lotes = f.ficha, {"contractingProcedureType": "Concurso público", "contractingProcedureUrl": "https://exemplo.pt/pecas/1", "contractFundamentationType": "Artigo 20.º, n.º 1, alínea b)", "executionDeadline": "30 dias"}
    f.ficha = lambda i, dia: {**normal(i, dia), **(lotes if i in (210, 211) else {"contractingProcedureType": "Consulta Prévia"} if i == 212 else {}),
                              **({"contestants": [{"nif": "508426936", "description": "Fictícia, Lda."}, {"nif": "-", "description": "Maria Fictícia"}], "invitees": []} if i != 212 else {"contestants": [], "invitees": [{"nif": "508426936", "description": "Fictícia, Lda."}]})}
    assert b.recolher(portal, s)
    # Uma exportação para o dia todo e uma ficha por procedimento: os dois lotes são o mesmo concurso
    assert f.tipos.count("csv_contratos") == 1 and f.tipos.count("detail_contratos") == 2
    n = t.Novos.abrir(tmp_path, "2026-12-29")
    assert n.analise_ate() == "2026-12-30" and not n.por_abrir() and not n.incompletos()
    a, c = (linha(n.fichas["2026-12-30"][str(i)], {}) for i in (210, 212))
    assert a[NCON] == 2 and a[CONCS] == ("508426936",) and a[PROC] == linha(n.fichas["2026-12-30"]["211"], {})[PROC] and c[NCON] == 0 and c[CONVS] == ("508426936",)
    assert "Maria" not in (tmp_path / "dia-2026-12-30.json").read_text(encoding="utf-8")
    # Quando o ficheiro do IMPIC chega a esse dia, o que se leu no portal sai
    (tmp_path / t.FICHEIRO).write_text(json.dumps({"ate": "2026-12-30", "anos": {}}), encoding="utf-8")
    t.Novos.abrir(tmp_path, "2026-12-30").gravar(tmp_path)
    assert not list(tmp_path.glob("dia-*.json"))


def test_contratos_de_natal(tmp_path):
    from pipeline.contratos_natal import Natal

    velho = Natal()
    velho.juntar({"idcontrato": "1", "dataPublicacao": "2026-12-20", "dataCelebracaoContrato": "2026-12-10", "objectoContrato": "Iluminação de Natal", "precoContratual": 10.0,
                  "adjudicante": [{"nifEntContrato": "506833224", "descEntContrato": "Município de Vila Real de Santo António"}], "adjudicatarios": []})
    s = tmp_path / "natal.json"
    s.write_text(json.dumps({"fonte": "x", "ate": "2026-12-28", **velho.resumo()}), encoding="utf-8")
    objetos = {2: "Cabazes de Natal", 3: "Férias de Natal para crianças", 4: "Aluguer de som"}
    relogio, pedidas = Relogio(datetime(2026, 12, 30, 20, 0, tzinfo=timezone.utc)), []

    class PortalDeNatal:
        def obter(self, url, formulario=None, **_):
            if formulario["type"] == "detail_contratos":
                i = int(formulario["id"])
                pedidas.append(i)
                r = ficha(i, "29-12-2026", objectBriefDescription=objetos[i], description="Som para a festa de Natal" if i == 4 else objetos[i])
            else:
                assert formulario["query"].startswith("texto=natal&")
                l = objetos if formulario["query"].endswith("2026-12-29") else {}
                r = {"total": len(l), "items": [{"id": i, "objectBriefDescription": o} for i, o in l.items()]}
            return type("R", (), {"texto": json.dumps(r)})

    assert b.recolher_natal(b.Portal(PortalDeNatal(), relogio, lambda x: None), s) == 2 and pedidas == [2, 4]  # as férias não são de festa
    d = json.loads(s.read_text(encoding="utf-8"))
    assert d["ate"] == "2026-12-29" and d["ficheiro_ate"] == "2026-12-28" and sorted(c[0] for c in d["contratos"]) == ["1", "2", "4"]
    assert b.recolher_natal(b.Portal(PortalDeNatal(), relogio, lambda x: None), s) == 0 and pedidas == [2, 4]
    novo = Natal(d, (2026,))
    novo.juntar_guardados(d, "2026-12-28")
    assert sorted(novo.linhas) == ["2", "4"]


def test_os_concursos_por_abrir_nao_gastam_os_pedidos_das_alteracoes(tmp_path):
    """Na primeira noite em que correu, abrir concursos gastou os 200 pedidos e não sobrou nenhum para as alterações."""
    from pipeline import contratos_totais as t

    s, portal, f, _ = preparar(tmp_path, {"2026-12-30": list(range(200, 290))})
    (tmp_path / t.FICHEIRO).write_text(json.dumps({"ate": "2026-12-29", "anos": {}}), encoding="utf-8")
    normal = f.ficha
    f.ficha = lambda i, dia: {**normal(i, dia), "contractingProcedureType": "Concurso público", "contestants": [], "invitees": []}
    portal.maximo_de_pedidos = 60
    b.recolher(portal, s, reserva=40)
    assert portal.pedidos == 20 and portal.maximo_de_pedidos == 60 and f.tipos.count("csv_contratos") == 1
    assert t.Novos.abrir(tmp_path, "2026-12-29").por_abrir()
