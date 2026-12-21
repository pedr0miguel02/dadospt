"""Dados abertos da Assembleia da República (pipeline/parlamento.py).

As páginas e os registos abaixo são versões reduzidas dos da AR, com a mesma estrutura; os nomes,
números e votações são FICTÍCIOS.
"""

from __future__ import annotations

import json

import pytest

from pipeline import parlamento
from pipeline.rede import PedidoInvalido

PAGINA = """
<div class="archive-item"><a title="Pasta XVII Legislatura" class="TextoRegular" href="/Cidadania/Paginas/DAIniciativas.aspx?t=1&amp;Path=aaa">XVII Legislatura</a></div>
<div class="archive-item"><a title="Pasta XVI Legislatura" class="TextoRegular" href="/Cidadania/Paginas/DAIniciativas.aspx?t=1&amp;Path=bbb">XVI Legislatura</a></div>
<div class="archive-item"><a title="Pasta IX Legislatura" class="TextoRegular" href="/Cidadania/Paginas/DAIniciativas.aspx?t=1&amp;Path=ccc">IX Legislatura</a></div>
"""

PASTA = """
<a href="https://app.parlamento.pt/webutils/docs/doc.xml?path=x&amp;fich=IniciativasXVII.xml&amp;Inline=true">IniciativasXVII.xml</a>
<a href="https://app.parlamento.pt/webutils/docs/doc.txt?path=y&amp;fich=IniciativasXVII_json.txt&amp;Inline=true">IniciativasXVII_json.txt</a>
"""


def test_romano():
    assert [parlamento.romano(x) for x in ("I", "IV", "IX", "XIV", "XVII")] == [1, 4, 9, 14, 17]


def test_pasta_mais_recente():
    sigla, url = parlamento.pasta_mais_recente(PAGINA)
    assert sigla == "XVII"
    assert url == "https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx?t=1&Path=aaa"


def test_pasta_mais_recente_sem_pastas():
    with pytest.raises(ValueError):
        parlamento.pasta_mais_recente("<p>nada</p>")


def test_endereco_json():
    url = parlamento.endereco_json(PASTA, "Iniciativas", "XVII")
    assert url == "https://app.parlamento.pt/webutils/docs/doc.txt?path=y&fich=IniciativasXVII_json.txt&Inline=true"
    with pytest.raises(ValueError):
        parlamento.endereco_json(PASTA, "InformacaoBase", "XVII")


def test_endereco_json_fora_da_ar():
    with pytest.raises(ValueError):
        parlamento.endereco_json('<a href="https://exemplo.com/?fich=IniciativasXVII_json.txt">x</a>', "Iniciativas", "XVII")


def test_posicoes():
    detalhe = "A Favor: <I>6-PSD</I>, <I> CH</I>, <I> Ana Silva (PSD)</I><BR>Contra:<I>PSD</I>, <I> CDS-PP</I><BR>Abstenção:<I>PS</I>"
    assert parlamento.posicoes(detalhe) == {
        "favor": ["PSD:6", "CH"], "contra": ["PSD", "CDS-PP"], "abstencao": ["PS"], "nominais": [["favor", "Ana Silva", "PSD"]],
    }
    assert parlamento.posicoes("Ausência: <I>PAN</I>") == {"ausentes": ["PAN"]}
    assert parlamento.posicoes(None) == {}


def test_lugares():
    base = {"Deputados": [
        {"DepSituacao": [{"sioDes": "Efetivo", "sioDtFim": None, "sioDtInicio": "2025-06-03"}], "DepGP": [{"gpSigla": "AA", "gpDtInicio": "2025-06-03"}]},
        {"DepSituacao": [{"sioDes": "Suplente", "sioDtFim": None, "sioDtInicio": "2025-06-03"}], "DepGP": [{"gpSigla": "AA", "gpDtInicio": "2025-06-03"}]},
        # Passou de suplente a efetivo temporário: conta a situação mais recente
        {"DepSituacao": [{"sioDes": "Suplente", "sioDtFim": None, "sioDtInicio": "2025-06-03"},
                         {"sioDes": "Efetivo Temporário", "sioDtFim": None, "sioDtInicio": "2026-01-10"}],
         "DepGP": [{"gpSigla": "BB", "gpDtInicio": "2025-06-03"}]},
        {"DepSituacao": [{"sioDes": "Efetivo", "sioDtFim": "2025-12-01", "sioDtInicio": "2025-06-03"}], "DepGP": [{"gpSigla": "AA", "gpDtInicio": "2025-06-03"}]},
    ]}
    assert parlamento.lugares(base) == {"AA": 1, "BB": 1}
    assert [d["grupo"] for d in parlamento.em_funcoes(base)] == ["AA", "BB"]


def test_iniciativa():
    ini = {
        "IniId": "123", "IniDescTipo": "Projeto de Lei", "IniNr": "45", "IniTitulo": "Altera\n a lei  X\n",
        "IniAutorGruposParlamentares": [{"GP": "AA"}, {"GP": "BB"}],
        "IniEventos": [
            {"Fase": "Entrada", "DataFase": "2025-07-01", "Votacao": None},
            {"Fase": "Votação na generalidade", "DataFase": "2025-09-20", "Votacao": [
                {"data": "2025-09-20", "resultado": "Aprovado", "tipoReuniao": "RP", "unanime": None,
                 "detalhe": "A Favor: <I>AA</I>, <I> BB</I><BR>Contra:<I>CC</I>"}]},
            {"Fase": "Requerimento", "DataFase": "2025-09-21", "Votacao": [{"data": "2025-09-21", "resultado": "Aprovado", "tipoReuniao": "RP"}]},
            {"Fase": "Votação final global", "DataFase": "2025-10-05", "Votacao": [
                {"data": "2025-10-05", "resultado": "Aprovado", "tipoReuniao": "RP", "unanime": "unanime", "detalhe": "Ausência: <I>DD</I>"}]},
            {"Fase": "Lei (Publicação DR)", "DataFase": "2025-11-02", "Votacao": None},
        ],
    }
    r = parlamento.iniciativa(ini)
    assert r == {
        "id": "123", "tipo": "Projeto de Lei", "nr": "45", "titulo": "Altera a lei X", "autores": ["AA", "BB"],
        "entrada": "2025-07-01",
        "votos": [
            {"fase": "generalidade", "data": "2025-09-20", "resultado": "Aprovado", "favor": ["AA", "BB"], "contra": ["CC"]},
            {"fase": "final global", "data": "2025-10-05", "resultado": "Aprovado", "unanime": True, "ausentes": ["DD"]},
        ],
        "publicada": "2025-11-02",
    }


def test_autores_governo_e_deputados():
    assert parlamento.autores({"IniAutorOutros": {"nome": "Governo", "sigla": "V"}}) == ["Governo"]
    assert parlamento.autores({"IniAutorOutros": {"nome": "Deputados"}, "IniAutorDeputados": [{"GP": "AA"}, {"GP": "BB"}, {"GP": "AA"}]}) == ["Deputados (AA, BB)"]


def _intervencao(data, cargo, nome, governo="XXV GOVERNO CONSTITUCIONAL"):
    return {"DataReuniaoPlenaria": data, "MembrosGoverno": {"cargo": cargo, "governo": governo, "nome": nome}}


def _png(largura: int = 400, altura: int = 600) -> bytes:
    import io
    from PIL import Image
    saida = io.BytesIO()
    Image.new("RGB", (largura, altura), (120, 80, 40)).save(saida, "PNG")
    return saida.getvalue()


def test_foto_pequena():
    import io
    from PIL import Image
    pequena = parlamento.foto_pequena(_png())
    assert pequena is not None and pequena[:4] == b"RIFF" and pequena[8:12] == b"WEBP"
    with Image.open(io.BytesIO(pequena)) as im:
        assert im.size == (160, 240)
    assert parlamento.foto_pequena(b"<html>erro</html>") is None
    # A silhueta que a AR devolve quando não há fotografia (90 × 90)
    assert parlamento.foto_pequena(_png(90, 90)) is None
    assert parlamento.foto_pequena(b"\x89PNG\r\n\x1a\n" + bytes(20)) is None


def test_recolher_fotos(tmp_path):
    png = _png()

    class Cliente:
        pedidos: list[str] = []

        def obter(self, url, tamanho_maximo=None):
            self.pedidos.append(url)
            if "id=2&" in url:
                raise RuntimeError("falhou")
            from pipeline.rede import Resposta
            return Resposta(200, "", {}, url, png if "id=1&" in url else b"<html></html>")

    (tmp_path / "3.webp").write_bytes(b"RIFF")
    c = Cliente()
    assert parlamento.recolher_fotos({"1", "2", "3", "4"}, c, tmp_path) == 1
    assert sorted(p.name for p in tmp_path.iterdir()) == ["1.webp", "3.webp"]
    assert not any("id=3&" in u for u in c.pedidos)




def test_em_funcoes_cargo_na_mesa():
    base = {"Deputados": [
        {"DepCadId": 1.0, "DepNomeParlamentar": "Ana Exemplo", "DepCPDes": "Lisboa",
         "DepSituacao": [{"sioDes": "Efetivo", "sioDtInicio": "2025-06-03"}], "DepGP": [{"gpSigla": "AA", "gpDtInicio": "2025-06-03"}],
         "DepCargo": [{"carDes": "Secretário", "carDtInicio": "2025-06-03", "carDtFim": "2025-09-21"},
                      {"carDes": "Vice-Presidente", "carDtInicio": "2025-09-22", "carDtFim": None}]},
        {"DepCadId": 2.0, "DepNomeParlamentar": "Rui Fictício", "DepCPDes": "Porto",
         "DepSituacao": [{"sioDes": "Efetivo", "sioDtInicio": "2025-06-03"}], "DepGP": [{"gpSigla": "BB", "gpDtInicio": "2025-06-03"}],
         "DepCargo": [{"carDes": "Secretário", "carDtInicio": "2025-06-03", "carDtFim": "2025-09-21"}]},
    ]}
    a, b = parlamento.em_funcoes(base)
    assert (a["cargo"], a["cargo_desde"]) == ("Vice-Presidente", "2025-09-22")
    assert "cargo" not in b


def _cliente_falso(paginas):
    class C:
        pedidos = []
        def obter(self, url, **_):
            self.pedidos.append(url)
            r = paginas.get(url)
            if r is None:
                raise PedidoInvalido(f"HTTP 403 em {url}")
            return type("R", (), {"texto": r})()
    return C()


def test_recolher_usa_o_endereco_guardado_quando_a_pagina_recusa(tmp_path, monkeypatch):
    """Se a página que lista os ficheiros recusar o pedido, lê-se o ficheiro pelo endereço guardado."""
    saida = tmp_path / "legislatura.json"
    fich = {"base": "https://app.parlamento.pt/b", "iniciativas": "https://app.parlamento.pt/i"}
    saida.write_text(json.dumps({"legislatura": {"sigla": "XVII"}, "enderecos": fich}), encoding="utf-8")
    monkeypatch.setattr(parlamento, "SAIDA", saida)
    monkeypatch.setattr(parlamento, "atualizar_governo", lambda *a: None)
    vistos = {}
    def compor(base, ini):
        vistos.update(base=base, ini=ini)
        raise RuntimeError("chega")
    monkeypatch.setattr(parlamento, "compor", compor)
    with pytest.raises(RuntimeError, match="chega"):
        parlamento.recolher(forcar=True, cliente=_cliente_falso({fich["base"]: '{"a": 1}', fich["iniciativas"]: "[2]"}))
    assert vistos == {"base": {"a": 1}, "ini": [2]}


def test_recolher_sem_endereco_guardado_falha(tmp_path, monkeypatch):
    monkeypatch.setattr(parlamento, "SAIDA", tmp_path / "legislatura.json")
    monkeypatch.setattr(parlamento, "atualizar_governo", lambda *a: None)
    with pytest.raises(PedidoInvalido):
        parlamento.recolher(forcar=True, cliente=_cliente_falso({}))
