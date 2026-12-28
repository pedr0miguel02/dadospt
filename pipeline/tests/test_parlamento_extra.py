"""Decretos, registo biográfico, perguntas e petições (pipeline/parlamento_extra.py).

Os registos abaixo têm a estrutura dos dados abertos da AR; os números, títulos, datas e nomes
são FICTÍCIOS.
"""

from __future__ import annotations

from datetime import date

from pipeline import parlamento_extra as px


def _ev(data, fase, obs=None):
    return {"DataFase": data, "Fase": fase, "ObsFase": obs}


INICIATIVAS = [
    {"IniId": "1", "IniDescTipo": "Projeto de Lei", "IniNr": "10", "IniEventos": [
        _ev("2026-01-10", "Decreto (Publicação)"), _ev("2026-01-12", "Envio para promulgação"),
        _ev("2026-02-01", "Veto (Receção)", "Acórdão do Tribunal Constitucional n.º 1/2026"),
        _ev("2026-03-01", "Decreto (2ª versão) (Publicação)"), _ev("2026-03-02", "Envio para promulgação (2ª versão)"),
        _ev("2026-03-10", "Promulgação (2ª versão)"),
    ]},
    {"IniId": "2", "IniDescTipo": "Proposta de Lei", "IniNr": "20", "IniEventos": [
        _ev("2026-04-01", "Envio para promulgação"), _ev("2026-04-05", "Promulgação"),
    ]},
    {"IniId": "3", "IniDescTipo": "Projeto de Lei", "IniNr": "30", "IniEventos": [_ev("2026-05-02", "Envio para promulgação")]},
]


def _dip(tp, id_, numero, titulo, inis, pub, tipo=None, ano=None, url=None, letra=None):
    return {"Tp": tp, "Id": id_, "Numero": numero, "Numero2": letra, "Titulo": titulo, "Tipo": tipo, "AnoCivil": ano,
            "Iniciativas": [{"IniId": i, "IniNr": "x"} for i in inis],
            "Publicacao": [{"pubdt": pub, "URLDiario": url}] if pub else []}


DIPLOMAS = [
    _dip("D", "900", "5", "Altera o regime das bicicletas", ["1"], "2026-01-10"),
    _dip("D", "901", "9", "Altera o regime das bicicletas", ["1"], "2026-03-01"),
    _dip("D", "902", "12", "Cria o dia das abelhas", ["2"], "2026-03-30"),
    _dip("D", "903", "15", "Regula os faróis", ["3"], "2026-05-01"),
    _dip("L", "950", "7", "Altera o regime das bicicletas", ["1"], "2026-03-20", "Lei", "2026", "http://data.dre.pt/eli/diario/1/1/2026/0/pt/html"),
    _dip("L", "951", "8", "Cria o dia das abelhas", ["2"], "2026-04-10", "Lei", "2026", letra="A"),
]


def test_decretos():
    ds = {d["numero"]: d for d in px.decretos(DIPLOMAS, INICIATIVAS)}
    assert [d for d in ds] == [15, 12, 9, 5]
    assert ds[5]["decisao"] == "veto" and ds[5]["data"] == "2026-02-01" and ds[5]["tribunal_constitucional"]
    assert ds[5]["nova_versao"] == 9 and "lei" not in ds[5]
    assert (ds[9]["decisao"], ds[9]["envio"], ds[9]["data"]) == ("promulgacao", "2026-03-02", "2026-03-10")
    assert ds[9]["lei"] == {"nome": "Lei n.º 7/2026", "publicada": "2026-03-20", "url": "https://data.dre.pt/eli/diario/1/1/2026/0/pt/html"}
    assert ds[12]["lei"]["nome"] == "Lei n.º 8-A/2026" and ds[12]["data"] == "2026-04-05"
    assert ds[15]["decisao"] is None and ds[15]["envio"] == "2026-05-02"
    assert ds[9]["url"].endswith("BID=901")


def test_decreto_com_lei_sem_data_de_promulgacao():
    inis = [{"IniId": "4", "IniDescTipo": "Proposta de Lei", "IniNr": "40", "IniEventos": [_ev("2026-06-01", "Envio para promulgação")]}]
    dips = [_dip("D", "904", "20", "Autoriza o Governo a legislar", ["4"], "2026-05-30"),
            _dip("L", "952", "30", "Autoriza o Governo a legislar", ["4"], "2026-06-20", "Lei", "2026")]
    (d,) = px.decretos(dips, inis)
    assert d["decisao"] == "promulgacao" and d["data"] is None and d["lei"]["nome"] == "Lei n.º 30/2026"


BIOGRAFICO = [
    {"CadId": 1.0, "CadSexo": "F", "CadDtNascimento": "1990-12-13", "CadProfissao": "Advogada",
     "CadHabilitacoes": [{"HabTipoId": 13.0, "HabEstado": "C"}, {"HabTipoId": 14.0, "HabEstado": "C"}],
     "CadDeputadoLegis": [{"LegDes": "XVII"}]},
    {"CadId": 2.0, "CadSexo": "M", "CadDtNascimento": "1960-01-01", "CadProfissao": "Advogado",
     "CadHabilitacoes": [{"HabTipoId": 15.0, "HabEstado": "F"}, {"HabTipoId": 13.0, "HabEstado": "C"}],
     "CadDeputadoLegis": [{"LegDes": "XVII"}, {"LegDes": "XVI"}, {"LegDes": "XVI"}]},
    {"CadId": 3.0, "CadSexo": "M", "CadDtNascimento": "1980-05-05", "CadProfissao": "ADVOGADO", "CadHabilitacoes": None,
     "CadDeputadoLegis": [{"LegDes": "XVII"}]},
    {"CadId": 4.0, "CadSexo": "F", "CadDtNascimento": "1970-01-01", "CadProfissao": "Jurista", "CadHabilitacoes": None},
]


def test_perfil():
    deps = [{"id": "1", "grupo": "A"}, {"id": "2", "grupo": "A"}, {"id": "3", "grupo": "B"}, {"id": "4", "grupo": "B"}, {"id": "99", "grupo": "B"}]
    p = px.perfil(BIOGRAFICO, deps, date(2026, 12, 12))
    assert p["deputados"] == 4
    assert p["grupos"]["A"] == {"F": 1, "M": 1, "estreantes": 1}
    assert p["grupos"]["B"]["estreantes"] == 2
    # 35 anos (faz 36 amanhã), 66, 46 e 56
    assert {(i["de"], i["F"], i["M"]) for i in p["idades"] if i["F"] or i["M"]} == {(30, 1, 0), (60, 0, 1), (40, 0, 1), (50, 1, 0)}
    niveis = {h["nivel"]: (h["F"], h["M"]) for h in p["habilitacoes"]}
    assert niveis == {"Mestrado": (1, 0), "Licenciatura": (0, 1), "Sem informação": (1, 1)}
    # "Advogada" junta-se a "Advogado"; "Jurista" fica igual (sem a forma "Juristo"), mas só com 1 não entra
    assert p["profissoes"] == [{"nome": "Advogado", "F": 1, "M": 2}]
    assert {(x["n"], x["deputados"]) for x in p["legislaturas"] if x["deputados"]} == {(1, 3), (2, 1)}


def test_perguntas():
    def dest(ent, envio, resposta=None, **kw):
        return {"nomeEntidade": ent, "dataEnvio": envio, "respostas": [{"dataResposta": resposta}] if resposta else None, **kw}

    lista = [
        {"Tipo": "Pergunta", "DtEntrada": "2026-01-01", "Autores": [{"GP": "A"}, {"GP": "A"}], "Destinatarios": [dest("Ministra da Saúde", "2026-01-02", "2026-01-20")]},
        {"Tipo": "Pergunta", "DtEntrada": "2026-01-01", "Autores": [{"GP": "B"}], "Destinatarios": [dest("Ministro da Saúde", "2026-01-02", "2026-03-20")]},
        {"Tipo": "Pergunta", "DtEntrada": "2026-01-01", "Autores": [{"GP": "B"}], "Destinatarios": [dest("Ministra da Saúde", "2026-01-02", "2026-02-25", prorrogado="S", prazoProrrogacao="30")]},
        {"Tipo": "Pergunta", "DtEntrada": "2026-11-01", "Autores": [{"GP": "A"}], "Destinatarios": [dest("Ministra da Saúde", "2026-11-02")]},
        {"Tipo": "Pergunta", "DtEntrada": "2026-12-01", "Autores": [{"GP": "A"}], "Destinatarios": [dest("Ministra da Saúde", "2026-12-02")]},
        {"Tipo": "Pergunta", "DtEntrada": "2026-12-01", "Autores": [{"GP": "A"}], "Destinatarios": [dest("Secretário de Estado do Mar", "2026-12-02", retirado="S")]},
        {"Tipo": "Requerimento", "DtEntrada": "2026-12-01", "Autores": [{"GP": "A"}], "Destinatarios": [dest("Câmara Municipal", "2026-12-02")]},
    ]
    q = px.perguntas(lista, date(2026, 12, 12), {"Ministro da Saúde": "Saúde"})
    assert q["total"] == 6 and q["grupos"] == {"A": 4, "B": 2}
    assert q["areas"] == [{"area": "Saúde", "recebidas": 5, "no_prazo": 2, "fora_do_prazo": 1, "sem_resposta": 1, "a_correr": 1}]


def test_peticoes():
    lista = [
        {"PetNr": "1", "PetAssunto": " Mais  árvores ", "PetNrAssinaturas": "8000", "PetDataEntrada": "2026-01-01", "PetSituacao": "Concluída", "PetAutor": "Nome Fictício"},
        {"PetNr": "2", "PetAssunto": "Menos ruído", "PetNrAssinaturas": "120", "PetSituacao": "Em apreciação"},
        {"PetNr": "3", "PetAssunto": "Mais bancos", "PetNrAssinaturas": "2500", "PetSituacao": "Em apreciação"},
    ]
    p = px.peticoes(lista)
    assert p["total"] == 3 and p["assinaturas"] == 10620
    assert p["bandas"] == {"ate_1000": 1, "ate_2500": 1, "ate_7500": 0, "mais_7500": 1}
    assert p["mais_assinadas"][0] == {"nr": "1", "assunto": "Mais árvores", "assinaturas": 8000, "entrada": "2026-01-01", "situacao": "Concluída"}
    assert "Nome Fictício" not in str(p)


def test_decretos_de_iniciativas_que_o_ficheiro_deixou_de_trazer():
    antes = px.decretos(DIPLOMAS, INICIATIVAS)
    conhecidas = [{"id": i["IniId"], "tipo": i["IniDescTipo"], "nr": i["IniNr"]} for i in INICIATIVAS] + [{"id": "6", "tipo": "Projeto de Lei", "nr": "60"}]
    # O ficheiro das iniciativas só traz agora a 2; a lei do decreto 15 já saiu e há um decreto novo da iniciativa 6
    diplomas = [*DIPLOMAS, _dip("L", "953", "9", "Regula os faróis", ["3"], "2026-05-20", "Lei", "2026"),
                _dip("D", "906", "16", "Protege as gaivotas", ["6"], "2026-05-10")]
    ds = {d["numero"]: d for d in px.juntar_decretos(antes, diplomas, [INICIATIVAS[1]], conhecidas)}
    assert list(ds) == [16, 15, 12, 9, 5]
    assert ds[5]["decisao"] == "veto" and ds[9]["data"] == "2026-03-10" and ds[9]["lei"]["nome"] == "Lei n.º 7/2026"
    assert ds[15]["decisao"] == "promulgacao" and ds[15]["data"] is None and ds[15]["lei"]["nome"] == "Lei n.º 9/2026"
    assert ds[16]["envio"] is None and ds[16]["decisao"] is None
