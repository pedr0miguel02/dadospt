"""As recolhas de espera, estradas, lixo, turismo e campo, e os dados da História de Portugal."""
import json
import re
from pathlib import Path

import pytest

from pipeline import campo, espera, estradas, lixo, turismo

RAIZ = Path(__file__).resolve().parents[2]


def ler(nome):
    return json.loads((RAIZ / "data" / "temas" / f"{nome}.json").read_text(encoding="utf-8"))


def _r(g, v, **k):
    return {"geocod": g, "geodsg": g, "valor": v, **k}


def test_espera_nomes_curtos_e_ultimo_mes_de_cada_ano():
    assert espera.curto("Unidade Local de Saúde de Vila Nova de Gaia/Espinho, EPE") == "Gaia/Espinho"
    linhas = [{"tempo": "2025-01", "x": 5}, {"tempo": "2025-03", "x": 20}, {"tempo": "2025-03", "x": 4}, {"tempo": "2026-01", "x": 7}]
    assert espera.por_ano(linhas, ("x",)) == [[2025, 3, 24], [2026, 1, 7]]  # os valores vêm acumulados: vale o último mês


def test_estradas_valores_escondidos_e_pontos_negros():
    assert estradas.limpo(None) is None and estradas.limpo(-2) is None and estradas.limpo(0) == 0
    p = estradas.pontos({"campos": ["ano", "via", "troco", "ac", "vm", "fg", "fl", "concelho", "recorrentes", "lat", "lon"], "pontos": [[2025, "EN125", "x", 7, 0, 1, 9, "Loulé", "2023, 2024", "37.1", "-8.0"]]})
    assert p[0]["r"] == [2023, 2024] and p[0]["lat"] == 37.1


def test_lixo_junta_os_materiais_nos_contentores():
    nomes = [("Papel e cartão", 3), ("Vidro", 2), ("Plástico", 1), ("Metal", 1), ("Madeira", 4)]
    ano = lambda l: {"2024": l}
    d = lixo.concelhos(ano([_r("PT", "500", dim_3_t="T")]), ano([_r("PT", "100", dim_3_t="Total"), _r("PT", "80", dim_3_t="Recolha indiferenciada"), _r("PT", "20", dim_3_t="Recolha selectiva")]),
                       ano([_r("PT", "100", dim_3_t="Total"), _r("PT", "60", dim_3_t="Aterro")]), ano([_r("PT", str(v), dim_3_t=n) for n, v in nomes]))
    pt = d["concelhos"]["PT"]
    assert pt["kg"] == 500 and pt["i"] + pt["s"] == pt["t"] and pt["d"] == [60]
    assert dict(zip(d["contentores"], pt["m"]))["embalagens"] == 2


def test_turismo_meses_e_valores_escondidos():
    assert turismo.mes("Janeiro de 2022") == "2022-01" and turismo.mes("Dezembro de 2026") == "2026-12"
    d = turismo.origens({"2025": [_r("PT", "10", dim_3="T", dim_3_t="Total"), _r("PT", "6", dim_3="ES", dim_3_t="Espanha"), _r("PT", "4", dim_3="ZZ", dim_3_t="Outros")]})
    assert [c for c, _ in d["paises"]] == ["ES", "ZZ"] and d["nacional"] == [[6], [4]] and d["total"] == [10]


def test_campo_a_campanha_conta_no_ano_em_que_acaba():
    assert campo.ano_de("2024 / 2025") == 2025 and campo.ano_de("2025") == 2025
    # O total do queijo e uma das partes têm o mesmo nome: vale o código mais curto
    d = {"2025": [_r("PT", "30", dim_3="341", dim_3_t="Queijo"), _r("PT", "55", dim_3="34", dim_3_t="Queijo")]}
    assert campo.serie(d, "Queijo") == {2025: 55}


@pytest.mark.parametrize("modulo", [espera, estradas, lixo, turismo, campo])
def test_os_dados_guardados_passam_na_conferencia(modulo):
    modulo.conferir(ler(modulo.SAIDA.stem))


def test_historia_acontecimentos_por_ordem_e_com_imagens():
    t = (RAIZ / "web" / "lib" / "historia.ts").read_text(encoding="utf-8")
    bloco = t[t.index("export const ACONTECIMENTOS"):t.index("];", t.index("export const ACONTECIMENTOS"))]
    anos = [int(a) for a in re.findall(r"\{ a: (\d{4}), k:", bloco)]
    assert len(anos) > 100 and anos == sorted(set(anos))  # um acontecimento por ano, por ordem
    publico = RAIZ / "web" / "public" / "historia"
    for a in re.findall(r"\{ a: (\d{4}), t:", t[t.index("export const BANDEIRAS"):t.index("export const bandeiraDe")]):
        assert (publico / "bandeiras" / f"{a}.svg").exists(), a
    m = (RAIZ / "web" / "lib" / "historiaMoedas.ts").read_text(encoding="utf-8")
    linhas = [x for x in m.splitlines() if x.startswith("  { id: ")]
    assert len(linhas) > 25
    for x in linhas:
        i, nota, so = re.search(r'id: "([\w-]+)"', x)[1], "nota: true" in x or "...PD" in x, "so: true" in x or "...HIS" in x
        for v in ["", "-p"] + ([] if nota or so else ["-v"]):
            assert (publico / "dinheiro" / f"{i}{v}.webp").exists(), f"{i}{v}"
        assert "lic:" in x or re.search(r"\.\.\.(BNF|HIS|CGB|PD)", x), i


def test_historia_cada_rei_tem_retrato():
    t = (RAIZ / "web" / "lib" / "historia.ts").read_text(encoding="utf-8")
    import unicodedata
    slug = lambda n: re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", re.sub(r"^D\. ", "", n)).encode("ascii", "ignore").decode().lower())
    for bloco in (t[t.index("export const REIS"):t.index("export const PRESIDENTES")],):
        for n in re.findall(r'\{ n: "([^"]+)"', bloco):
            for v in ("", "-g"):
                assert (RAIZ / "web" / "public" / "historia" / "retratos" / f"{slug(n)}{v}.webp").exists(), n
