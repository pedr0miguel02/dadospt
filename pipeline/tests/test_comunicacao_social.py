"""As recolhas da ERC: sondagens, donos dos media, publicidade do Estado e partidos nos noticiários."""

import json
from pathlib import Path

import pytest

from pipeline import donos_media as D
from pipeline import publicidade_estado as P
from pipeline import sondagens as S

TEMAS = Path(__file__).resolve().parents[2] / "data" / "temas"


def ler(nome: str) -> dict:
    return json.loads((TEMAS / nome).read_text(encoding="utf-8"))


# ---------------------------------------------------------------- sondagens

FORMULARIO = """FICHA TÉCNICA PARA O DEPÓSITO DE SONDAGEM
5. Identificação do cliente/clientes
art.º 6º/1/d: “A identificação do cliente”
TVI , CNN Portugal, O SOL
6. Objectivos da sondagem:
8.1. Número de pessoas inquiridas: 804
8.6. Taxa de respostas obtidas:
Taxa de resposta = ––––––– = 51,87%
8.6.1. Indicação de eventuais enviusamentos
9.1. Técnica utilizada na recolha
Não Presencial    Telefone com CATI
9.2. Métodos de controlo
9.4. Data (s) em que ocorreu a recolha de informação
4/ 12/ 2026    Das 10:00 às 14:00
9/ 11/ 2026    Das 10:00 às 14:00
10. Resultados da sondagem:
Margem de erro global: 3.53%""".split("\n")

PITAGORICA = """Tracking poll
Três primeiros
PS    CHEGA    AD
29,0%    25,9%    25,8%
▼ 0,7 vs semana anterior    ▼ 1,3 vs semana anterior    ▲ 1,7 vs semana anterior
Restantes partidos
5,1%
IL
4º
LIVRE    3,8%
CDU    2,5%
1,6%
BE
0,3%
PAN
O/B/N    6,0%
Pergunta colocada: Voto com distribuição proporcional dos indecisos.
Voto direto, sem distribuição dos indecisos (%).
Indecisos    12,2    9,9    14,5""".split("\n")


def test_formulario_de_deposito():
    assert S.ficha(FORMULARIO) == {"cliente": ["TVI", "CNN Portugal", "Sol"], "pessoas": 804, "campo": ["2026-11-09", "2026-12-04"], "resposta": 51.87, "modo": "telefone", "erro": 3.53}


def test_ler_a_pitagorica():
    s = S.ler_pitagorica(PITAGORICA)
    assert s == {"v": {"PS": 29.0, "CH": 25.9, "AD": 25.8, "IL": 5.1, "L": 3.8, "CDU": 2.5, "BE": 1.6, "PAN": 0.3, "OBN": 6.0}, "ns": 12.2, "distribuidos": True}
    assert S.soma_certa(s)
    assert not S.soma_certa({**s, "v": {**s["v"], "PS": 20.0}})


def test_ler_a_aximage_com_o_valor_na_linha_de_baixo():
    L = """Sem distribuição de indecisos    Com distribuição de indecisos
Chega André Ventura
29,4    30,7
PS José Luís Carneiro    27,1    28,9
Indecisos    6,4    -""".split("\n")
    assert S.ler_aximage(L) == {"v": {"CH": 30.7, "PS": 28.9}, "ns": 6.4, "distribuidos": True}


def test_registo_de_sondagens():
    d = ler("sondagens.json")
    S.conferir(d)
    assert len(d["sondagens"]) >= 53
    assert d["eleicao"]["v"]["AD"] == 31.79 and d["eleicao"]["data"] == "2025-05-18"
    por_n = {s["n"]: s for s in d["sondagens"]}
    # Conferidas à mão nos PDF
    assert por_n["2026091"]["v"] == {"AD": 26.0, "CH": 23.0, "PS": 25.0, "IL": 9.0, "L": 5.0, "CDU": 5.0, "BE": 3.0, "OBN": 4.0}
    assert por_n["2025139"]["v"]["AD"] == 31 and por_n["2025139"]["modo"] == "presencial"
    # Nenhuma empresa fica de fora sem se dizer: ou tem resultados, ou está por ler, ou não pergunta o voto em legislativas
    cat = json.loads(S.CATALOGO.read_text(encoding="utf-8"))
    for x in d["depositos"]:
        if x["n"] > cat["desde"] and S.interessa(x, cat["tambem"]):
            assert x["n"] in por_n or x["n"] in d["por_ler"] or x["n"] in cat["sem_legislativas"], x


# ---------------------------------------------------------------- donos dos media

def test_nomes_iguais_escritos_de_maneira_diferente():
    assert D.chave("Rádio Renascença, Lda.") == D.chave("RÁDIO RENASCENÇA - LDA")
    assert D.chave("BMHAudioPortugal Holdings, Unipessoal Lda & Comandita") == D.chave("Bmhaudio Portugal Holdings, Unipessoal, Lda. & Comandita")
    assert D.chave(D.sem_sigla("Associação Portuguesa de Apoio à Vítima - APAV")) == D.chave(D.sem_sigla("APAV - Associação Portuguesa de Apoio à Vítima"))
    assert D.chave(D.sem_sigla("Lusosaber - Informação e Comunicação, Lda.")) != D.chave(D.sem_sigla("Newscoop - Informação e Comunicação, CRL"))


def test_pessoas_singulares_ficam_sem_nome():
    assert D.dono("Maria Exemplo da Câmara Silva", set(), set()) == D.PESSOA
    assert D.dono("Câmara Municipal de Exemplo", set(), set()) == "Câmara Municipal de Exemplo"
    linha = {"record1roleid_name": "Diretamente detidas", "record1id_name": "Maria Exemplo", "record1objecttypecode": "2", "record1id": "abc", "erc_percentagem": "60,000", "erc_direitosvoto": "60,000"}
    assert D.participacoes([linha]) == [[D.PESSOA, "", 60.0, 60.0]]
    # Quem é detido pela entidade não é dono dela
    assert D.participacoes([{**linha, "record1roleid_name": "Detém através de sociedade dominada"}]) == []


def test_concelhos_com_o_mesmo_nome():
    assert D.concelho("Lagoa (Algarve)", "Faro") == "0806"
    assert D.concelho("Lagoa (São Miguel)", "Ilha de São Miguel") == "4201"
    assert D.concelho("Calheta (São Jorge)", "Ilha de São Jorge") == "4501"
    assert D.concelho("Calheta (Madeira)", "Ilha da Madeira") == "3101"
    assert D.concelho("", "") is None


def test_donos_dos_media():
    d = ler("donos-media.json")
    D.conferir(d)
    bruto = D.BRUTO.read_text(encoding="utf-8")
    e = {x["n"]: x for x in d["empresas"]}
    sic = next(x for n, x in e.items() if n.startswith("SIC - Sociedade"))
    assert d["empresas"][sic["d"][0][0]]["n"].startswith("IMPRESA") and sic["d"][0][1] == 100
    assert sic["c"]["2024"][0] == 156180188
    rr = next(x for n, x in e.items() if n.startswith("Rádio Renascença"))
    assert [q[1] for q in rr["d"]] == [60, 40]
    assert "Pessoa singular" not in bruto
    for x in d["empresas"]:
        assert not any(q[0] == -1 and len(q) > 3 for q in x.get("d", []))


def test_registos_reservados_contam_sem_nome(monkeypatch):
    import hashlib
    monkeypatch.setattr(D, "SEM_NOME", {hashlib.sha256(D.chave("Jornal de Exemplo").encode()).hexdigest()})
    orgao = {"t": 0, "n": "Jornal de Exemplo", "o": "Jornal de Exemplo, Lda.", "c": "1106"}
    b = {**D.vazio(), "nomes": {"x1": "Jornal de Exemplo, Lda.", "x2": "Outra Editora, S.A."}, "entidades": {"x1": ["", "Sociedade por quotas", "Comunicação Social"]}, "orgaos": [orgao, {**orgao, "n": "Outro", "o": "Outra Editora, S.A."}],
         "capital": {"x1": ["2026-01-01", [["-", "", 100, 100]]], "x2": ["2026-01-01", [["x1", "", 60, 60]]]}, "contas": {"x1": {"2025": [10, 1, 2, 3]}}}
    d = D.compor(D.reservar(b))
    assert "Exemplo" not in json.dumps([b, d]) and "x1" not in json.dumps([b, d])
    assert [o["n"] for o in d["orgaos"]] == ["", "Outro"]
    um, outra = (d["empresas"][o["o"]] for o in d["orgaos"])
    assert um == {"n": "", "j": "Sociedade por quotas", "m": 1, "d": [[-1, 100]], "c": {"2025": [10, 1, 2, 3]}}
    assert d["empresas"][outra["d"][0][0]] is um or outra["d"][0][1] == 60
    # Lido outra vez, junta as contas novas às que já estavam
    b["nomes"]["x1"], b["contas"]["x1"] = "Jornal de Exemplo, Lda.", {"2026": [11, 1, 2, 3]}
    assert set(D.reservar(b)["contas"]["reservado-1"]) == {"2025", "2026"}


# ---------------------------------------------------------------- publicidade do Estado

def test_publicidade_do_estado():
    d = ler("publicidade-estado.json")
    P.conferir(d)
    com = [c for c in d["campanhas"] if c["l"]]  # três campanhas vêm nos relatórios sem plano de meios
    assert len(d["campanhas"]) - len(com) == 3
    assert sum(v for c in com for _, v in c["l"]) == pytest.approx(sum(c["t"] for c in com), rel=0.001)
    anos = {a["ano"]: a["total"] for a in d["anos"]}
    assert anos[2024] == 5327085.52 and anos[2016] == 372447.0


# ---------------------------------------------------------------- partidos nos noticiários

def test_partidos_nos_noticiarios():
    d = ler("partidos-tv.json")
    assert set(d["anos"]) == {"2023", "2024", "2025"}
    # Os totais que a ERC publica para cada canal em 2025
    assert {c: sum(x[2] for x in v) for c, v in d["anos"]["2025"].items()} == {"RTP1": 6715, "RTP2": 4039, "RTP3": 5567, "SIC": 6698, "TVI": 4142, "CMTV": 4196}
    rtp = {x[0]: x[2:] for x in d["anos"]["2025"]["RTP1"]}
    assert rtp["Governo"] == [1697, 73 * 3600 + 21 * 60 + 58] and rtp["PS"][0] == 814
    grupos = {x[1] for a in d["anos"].values() for v in a.values() for x in v}
    assert grupos == {*d["ordem"], "AD", "gov", "pr", "org", "can", "out"}
    for c in d["campanhas"]:
        for n, v in c["canais"].values():
            assert len(v) == len(c["linhas"]) and abs(sum(v) - 100) < 1.2


def test_nenhuma_pessoa_nem_heranca_pelo_nome():
    """O portal regista algumas pessoas e heranças como entidades coletivas: nos dados do site ficam sem nome."""
    for n in ("Herança de Fulano de Tal", "Fulano de Tal, Herdeiros", "Herdeiros de Fulano de Tal", "Cabeça de Casal da Herança de Fulano", "MARIA FULANA DE TAL"):
        assert D.pessoal(n), n
    for n in ("António de Sousa (Herdeiros), Lda.", "Direcção-Geral do Tesouro e Finanças", "Arquidiocese de Braga", "Heinrich Bauer Verlag KG", "Vodafone Jersey Yen Holdings Unlimited", "Bloco de Esquerda"):
        assert not D.pessoal(n), n
    assert D.nome_limpo("Tal, SGPS, S.A. (acionista de referência: Fulano de Tal)") == "Tal, SGPS, S.A."
    b, d = json.loads(D.BRUTO.read_text(encoding="utf-8")), json.loads(D.SAIDA.read_text(encoding="utf-8"))
    for n in [*b["nomes"].values(), *(e["n"] for e in d["empresas"]), *(o["o"] for o in b["orgaos"])]:
        assert not D.pessoal(n) and "acionista de" not in n, n
