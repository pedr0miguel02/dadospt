"""Em janeiro, o ano novo aparece primeiro nos contratos lidos no portal e só meses depois num ficheiro anual: nada pode ficar parado à espera dele."""

import json

from pipeline import contratos_mandatos as m


def _preparar(pasta, monkeypatch, lidos, anos):
    (pasta / "camaras.json").write_text(json.dumps({"anos": {str(a): {"ate": f"{a}-12-26"} for a in lidos}, "camaras": {}}), encoding="utf-8")
    (pasta / "contratos.json").write_text(json.dumps({"anos": [{"ano": a} for a in anos]}), encoding="utf-8")
    monkeypatch.setattr(m, "eleicoes", lambda: [])
    monkeypatch.setattr(m, "calcular", lambda *_: ({"empresas": {}, "ate": ""}, {}, {}, {}))


def test_o_ano_novo_sem_ficheiro_nao_para_a_analise_dos_mandatos(tmp_path, monkeypatch):
    _preparar(tmp_path, monkeypatch, [2025, 2026], [2025, 2026, 2027])
    assert m.gravar(tmp_path)


def test_com_um_ano_antigo_por_ler_a_analise_dos_mandatos_espera(tmp_path, monkeypatch):
    _preparar(tmp_path, monkeypatch, [2025, 2026], [2024, 2025, 2026])
    assert not m.gravar(tmp_path)
    _preparar(tmp_path, monkeypatch, [], [2026])
    assert not m.gravar(tmp_path)
