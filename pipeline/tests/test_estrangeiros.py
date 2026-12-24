"""Os estrangeiros por concelho: as contas fecham e um ano novo entra sem reler os outros."""

import json
from pathlib import Path

import pytest

from pipeline import estrangeiros as e

DADOS = json.loads(e.SAIDA.read_text(encoding="utf-8"))


def test_os_concelhos_somam_o_pais():
    assert DADOS["anos"][:10] == list(range(2014, 2024)) and len(DADOS["lugares"]) == 309
    for i in range(len(DADOS["anos"])):
        pais = DADOS["lugares"]["PT"][i]
        soma = [sum(v[i][n] for k, v in DADOS["lugares"].items() if k != "PT") for n in range(len(e.ORDEM))]
        assert soma == pais
    assert sum(DADOS["lugares"]["PT"][9]) == 1044238          # Fim de 2023, como se publicou em setembro de 2024


class Falso:
    def __init__(self, linhas):
        self.linhas, self.pedidos = linhas, []

    def ler(self, codigo, ano=None):
        self.pedidos.append((codigo, ano))
        if self.linhas is None:
            raise ValueError("sem dados")
        return {str(ano): self.linhas}


def linhas(total=30):
    l = []
    for i in range(309):
        g = "PT" if i == 308 else f"111{1000 + i}"
        for n, v in (("Total", total), ("Brasil", 10), ("Índia", 5), ("Outros países", 15)):
            l.append({"geocod": g, "dim_3_t": n, "valor": str(v)})
    return l


def test_uma_nacionalidade_nova_conta_nos_outros_paises():
    f = Falso(linhas())
    t = e.ler_ano(f, 2024)
    assert f.pedidos == [("0013219", 2024)] and t["PT"][0] == 10 and t["PT"][-1] == 20


def test_contas_que_nao_fecham_sao_recusadas():
    with pytest.raises(ValueError):
        e.ler_ano(Falso(linhas(total=60)), 2024)


def test_sem_ano_novo_fica_tudo_igual(tmp_path: Path, monkeypatch):
    antes = {**DADOS, "atualizado": "2026-01-01T00:00Z"}
    f = tmp_path / "e.json"
    f.write_text(json.dumps(antes), encoding="utf-8")
    monkeypatch.setattr(e, "SAIDA", f)
    assert e.recolher(ine=Falso(None)) is True
    depois = json.loads(f.read_text(encoding="utf-8"))
    assert depois["anos"] == DADOS["anos"] and depois["lugares"] == DADOS["lugares"] and depois["atualizado"] > "2026-01-01T00:00Z"
