"""O registo do último sucesso de cada recolha e os presidentes de câmara."""
import json
from datetime import date, datetime, timezone
from types import SimpleNamespace

from pipeline import extras, presidentes_camaras, registo


def test_guarda_o_ultimo_sucesso_e_desde_quando_falha(tmp_path):
    f = tmp_path / "recolhas.json"
    dia = lambda d: datetime(2026, 12, d, 6, 20, tzinfo=timezone.utc)  # noqa: E731
    registo.regista("imi", "IMI", ficheiro=f, agora=dia(20))
    registo.regista("imi", "IMI", "tempo\nesgotado", ficheiro=f, agora=dia(21))
    registo.regista("imi", "IMI", "HTTP 500", ficheiro=f, agora=dia(22))
    x = json.loads(f.read_text(encoding="utf-8"))["imi"]
    assert x == {"descricao": "IMI", "sucesso": "2026-12-20T06:20Z", "falha_desde": "2026-12-21T06:20Z", "erro": "HTTP 500"}
    registo.regista("imi", "IMI", ficheiro=f, agora=dia(23))
    assert json.loads(f.read_text(encoding="utf-8"))["imi"] == {"descricao": "IMI", "sucesso": "2026-12-23T06:20Z"}


def test_as_extras_registam_se_uma_a_uma(monkeypatch):
    def cai(forcar=False):
        raise ValueError("sem resposta")

    modulos = {"boa": SimpleNamespace(recolher=lambda forcar=False: False), "ma": SimpleNamespace(recolher=cai)}
    monkeypatch.setattr(extras, "RECOLHAS", {"boa": "Boa", "ma": "Má"})
    monkeypatch.setattr(extras, "import_module", lambda nome, _: modulos[nome[1:]])
    visto = []
    extras.recolher(forcar=True, registar=lambda *a: visto.append(a))
    assert visto == [("boa", "Boa", None), ("ma", "Má", "sem resposta")]


def test_um_nome_que_nao_se_le_fica_como_estava():
    antes = {"0101": {"nome": "A", "pagina": "p"}, "0102": {"nome": "B", "pagina": "q"}}
    juntos, mudancas = presidentes_camaras.juntar(antes, {"0102": {"nome": "C", "pagina": "q"}})
    assert juntos["0101"]["nome"] == "A" and juntos["0102"]["nome"] == "C" and mudancas == ["0102: B → C"]


def test_nao_se_leem_todos_os_dias(tmp_path, monkeypatch):
    f = tmp_path / "presidentes.json"
    f.write_text('{"verificado": "2026-12-20", "municipios": {}}', encoding="utf-8")
    monkeypatch.setattr(presidentes_camaras, "SAIDA", f)
    assert presidentes_camaras.recolher(hoje=date(2026, 12, 28)) is False
