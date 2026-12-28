from datetime import date

import pytest

from pipeline import albufeiras as a


def w(texto, x0, topo, altura=9.5):
    return {"texto": texto, "x0": x0, "x1": x0 + 5 * len(texto), "topo": topo, "altura": altura}


def capa(oeste_atual="67,9", titulo_dia="7", pct="76%"):
    """As palavras da primeira página de um boletim, com as posições do de 7/12/2026."""
    p = []
    p += [w(x, 218 + 40 * i, 56, 19) for i, x in enumerate("Boletim semanal de albufeiras".split())]
    p += [w(x, 217 + 30 * i, 88, 11.9) for i, x in enumerate(f"Disponibilidades hídricas a {titulo_dia} de dezembro de 2026".split())]
    p += [w(pct, 57, 172, 45.6), w("-0,86%", 178, 146, 17.2)]
    p += [w(x, 165 + 20 * i, 159, 7.6) for i, x in enumerate("Descida de 113 hm³".split())]
    for i, (n, c) in enumerate(zip(["0", "5", "3", "5", "35", "27"], a.CLASSES)):
        p += [w(n, 279 + 48 * i, 132, 21.8), w(c + "%", 274 + 48 * i, 154, 8.5)]
    p += [w("75", 275, 176, 19), w("em", 299, 175), w("80", 300, 183, 10.4)]
    p += [w(x, 49 + 25 * i, 201) for i, x in enumerate("Volume a 7 de dezembro: 9 989 hm³".split())]
    p += [w(x, 49 + 25 * i, 225) for i, x in enumerate("Capacidade total: 13 126 hm³".split())]
    esquerda = [("Lima", "50,0", "61,0"), ("Cávado", "63,2", "67,8"), ("Ave", "70,2", "71,5"),
                ("Oeste", oeste_atual, "60,6"), ("Sado", "58,0", "51,3"), ("Alentejo", "52,9", "50,4"),
                ("Mira", "90,1", "70,7"), ("Barlavento", "76,6", "61,4")]
    direita = [("Douro", "85,2", "86,8"), ("Vouga", "79,9", "82,6"), ("Mondego", "63,2", "69,6"),
               ("Tejo", "79,1", "71,6"), ("Guadiana", "78,2", "77,0"), ("Arade", "72,9", "51,2"),
               ("Sotavento", "69,9", "65,5")]
    for k, (nome, atual, media) in enumerate(esquerda):
        topo = 260 + 32 * k
        meio = 68
        p += [w(nome, meio - 2.5 * len(nome), topo), w(atual, meio - 2.5 * len(atual), topo + 10), w(media, 60, topo + 21)]
    for k, (nome, atual, media) in enumerate(direita, start=1):
        topo = 260 + 32 * k
        meio = 250
        p += [w(nome, meio - 2.5 * len(nome), topo), w(atual, 240, topo + 10), w(media, 240, topo + 21)]
    return p


def test_le_a_primeira_pagina():
    b = a.ler_capa(capa(), date(2026, 12, 7))
    assert b["data"] == "2026-12-07"
    assert b["volume_hm3"] == 9989 and b["capacidade_hm3"] == 13126 and b["percentagem"] == 76
    assert b["variacao_hm3"] == -113 and b["variacao_pct"] == -0.86
    assert b["classes"] == {"0-20": 0, "21-40": 5, "41-50": 3, "51-60": 5, "61-80": 35, "81-100": 27}
    assert b["albufeiras_com_dados"] == 75 and b["albufeiras_monitorizadas"] == 80
    assert set(b["bacias"]) == {i for i, _, _ in a.BACIAS}
    assert b["bacias"]["lima"] == {"atual": 50.0, "media": 61.0}
    assert b["bacias"]["sotavento"] == {"atual": 69.9, "media": 65.5}


def test_bacia_sem_dados_na_semana():
    b = a.ler_capa(capa(oeste_atual="-"), date(2026, 12, 7))
    assert b["bacias"]["oeste"] == {"atual": None, "media": 60.6}


def test_recusa_um_ficheiro_com_outra_data():
    with pytest.raises(a.BoletimInvalido):
        a.ler_capa(capa(titulo_dia="29"), date(2026, 12, 7))


def test_recusa_percentagem_que_nao_confere():
    with pytest.raises(a.BoletimInvalido):
        a.ler_capa(capa(pct="91%"), date(2026, 12, 7))


def test_enderecos_e_ano_hidrologico():
    assert a.ano_hidrologico(date(2026, 12, 7)) == "2026_2027"
    assert a.ano_hidrologico(date(2026, 9, 28)) == "2025_2026"
    urls = a.enderecos_provaveis(date(2026, 11, 9))
    assert urls[0].endswith("/2026_2027/Nov2026/20261109.pdf")
    assert urls[1].endswith("/2026_2027/nov2026/20261109.pdf")
    pagina = '<a href="/sites/default/files/_SNIAMB_Agua/DRH/MonitorizacaoAvaliacao/BoletimAlbufeiras/2026_2027/Dez2026/20261207.pdf">x</a>'
    assert a.ligacoes(pagina) == {"20261207": a.BASE + "/sites/default/files/_SNIAMB_Agua/DRH/MonitorizacaoAvaliacao/BoletimAlbufeiras/2026_2027/Dez2026/20261207.pdf"}
    assert a.paginas_dos_anos('<a href="https://apambiente.pt/agua/ano-hidrologico-20262027#">') == ["https://apambiente.pt/agua/ano-hidrologico-20262027"]
    assert [d.isoformat() for d in a._segundas(date(2026, 12, 1), date(2026, 12, 15))] == ["2026-12-07", "2026-12-14"]


def test_avisa_so_uma_vez_do_mesmo_boletim_errado(tmp_path, monkeypatch, capsys):
    """O endereço de um boletim pode ter o ficheiro de outra semana: o aviso sai na primeira vez, e nas seguintes só fica no registo."""
    from types import SimpleNamespace

    saida = tmp_path / "albufeiras.json"
    monkeypatch.setattr(a, "SAIDA", saida)
    monkeypatch.setattr(a, "paginas_dos_anos", lambda p: ["pagina"])
    monkeypatch.setattr(a, "ligacoes", lambda t: {"20260223": "a.pdf", "20260302": "b.pdf"})
    monkeypatch.setattr(a, "palavras_da_capa", lambda pdf: [])

    def ler(palavras, dia):
        if dia.isoformat() == "2026-02-23":
            raise a.BoletimInvalido("a data do título não é a do boletim")
        return {"data": dia.isoformat(), "bacias": {}}

    monkeypatch.setattr(a, "ler_capa", ler)
    cliente = SimpleNamespace(obter=lambda url, **k: SimpleNamespace(texto="", conteudo=b"%PDF-1.7"))
    hoje = date(2026, 3, 2)
    a.recolher(cliente=cliente, hoje=hoje)
    assert "::warning::Albufeiras: o boletim de 2026-02-23" in capsys.readouterr().out
    a.recolher(cliente=cliente, hoje=hoje)
    segunda = capsys.readouterr().out
    assert "o boletim de 2026-02-23 ficou de fora" in segunda and "::warning::" not in segunda
