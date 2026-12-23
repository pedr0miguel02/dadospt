import json
from pathlib import Path

import pytest

from pipeline import media

DADOS = Path(__file__).resolve().parents[2] / "data" / "temas" / "media.json"
A, B, C, D = (f"{x * 8}-0000-0000-0000-000000000000" for x in "abcd")


def linha(meio, i, *cols):
    return f'<tr><td><a href="/x/?{meio}={i}&geral=true">{cols[0]}</a></td>' + "".join(f"<td>{c}</td>" for c in cols[1:]) + "</tr>"


def ligacao(dono, nome, tipo, detida, pct, invertida=False):
    x, y = ("record2", "record1") if invertida else ("record1", "record2")
    papel = "Diretamente detidas" if invertida else "Detém diretamente"
    return {f"{x}id": dono, f"{x}id_name": nome, f"{x}objecttypecode": tipo, f"{y}id": detida, f"{y}id_name": "?", f"{y}objecttypecode": "1", "record2roleid_name": papel, "erc_percentagem": pct}


def test_nomes_de_pessoas_nunca_passam():
    assert media.organizacao("Maria Silva Santos", "2", None) is None
    assert media.organizacao("Herança de João Silva", "1", None) is None and media.organizacao("Herdeiros de Ana Costa, Lda.", "1", None) is None
    assert media.organizacao("MARIA DA SILVA", "1", None) is None                      # o portal diz que é entidade, o nome não
    assert media.organizacao("Maria Silva", "1", "Pessoa singular") is None
    assert media.organizacao("Orientempo SA (acionista de referência: Rui Silva)", "1", None) == "Orientempo SA"
    assert media.organizacao("Instituto Missionário", "2", None) == "Instituto Missionário"
    assert media.organizacao("Direcção-Geral do Tesouro e Finanças", "1", None) and media.organizacao("MFE-MEDIAFOREUROPE N.V.", "1", None)
    assert media.publico("Blogue da Maria Silva", "Maria João Silva") is None and media.publico("O Farol", "Maria João Silva") == "O Farol"


def test_quem_tem_o_que_nos_dois_sentidos():
    r = {"data": [ligacao(B, "Mãe, SGPS, S.A.", "1", A, "60,500"), ligacao(C, "João Silva", "2", A, "30,000", invertida=True), ligacao(A, "A própria", "1", D, "100,000")]}
    donos, nomes = media.ler_capital(r, A, {})
    assert donos == [[B, 60.5], ["pessoa", 30.0]] and nomes == {B: "Mãe, SGPS, S.A."}


def test_contas_confidenciais_nao_se_guardam():
    f = {"Erc_rendimentostotais": "350617,6200", "Erc_resultadosliquidos": "-72092,4800", "Erc_ativototal": "1,0"}
    assert media.ler_contas([f]) == [350617.62, -72092.48, 1.0]
    assert media.ler_contas([{**f, "Erc_solicitopedidoconfidencialidade": "True"}]) is None and media.ler_contas([]) is None


def test_recolha_aos_poucos(tmp_path, monkeypatch):
    monkeypatch.setattr(media, "SAIDA", tmp_path / "media.json")
    monkeypatch.setattr(media, "conferir", lambda d: None)
    pedidos = []

    class Falso(media.Portal):
        def __init__(self):
            pass

        def listas(self):
            return (linha("IdOcs", A, "O Farol", "Imprensa", "Farol, Lda.", "Faro") + linha("IdOcs", B, "Blogue", "Online", "Maria Silva", "Faro"),
                    linha("IdEntidade", A, "FAROL, LDA", "Sociedade por quotas", "Comunicação Social", "Faro") + linha("IdEntidade", C, "Maria Silva", "Pessoa singular", "Outra", "Faro"))

        def capital(self, i):
            pedidos.append(i)
            return {"data": [ligacao(D, "Mãe, S.A.", "1", A, "100,000")]} if i == A else {"data": []}

        def contas(self, i, ano):
            return []

    assert media.recolher(True, Falso(), capital=1)
    d = json.loads(media.SAIDA.read_text(encoding="utf-8"))
    assert pedidos == [A] and d["entidades"][A]["donos"] == [[D, 100.0]] and d["entidades"][D]["fora"]
    assert [m[2] for m in d["meios"]] == ["pessoa", A] and "Maria" not in media.SAIDA.read_text(encoding="utf-8")
    assert not media.recolher(False, Falso())                                          # uma vez por dia chega


def test_sociedade_sem_ficha_nao_para_a_recolha():
    class Rede:
        def __init__(self, codigo):
            self.codigo = codigo

        def obter(self, url, **k):
            raise media.PedidoInvalido(f"HTTP {self.codigo} em {url}: ")

    p = media.Portal.__new__(media.Portal)
    p.http = Rede(404)
    assert p.contas(A, 2025) is None and media.ler_contas(None) is None
    p.http = Rede(403)
    with pytest.raises(media.PedidoInvalido):
        p.contas(A, 2025)


def test_dados_guardados():
    d = json.loads(DADOS.read_text(encoding="utf-8"))
    media.conferir(d)
    assert not any(e["tipo"] in media.PESSOAIS for e in d["entidades"].values())
    assert sum(1 for e in d["entidades"].values() if e.get("donos")) > 800
