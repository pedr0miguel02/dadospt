"""Os dados que a recolha automática lê têm de ser também entregues, aceites e gravados: basta faltar a pasta num dos sítios para uma página parar no tempo."""
import re
from pathlib import Path

FLUXOS = Path(__file__).resolve().parents[2] / ".github" / "workflows"


def test_tudo_o_que_se_vigia_e_gravado():
    dados, resumo = ((FLUXOS / f"{n}.yml").read_text(encoding="utf-8") for n in ("dados", "resumo-falhas"))
    ficheiros = re.findall(r'^\s+\("([a-z]+/[\w-]+\.json)", "', resumo, re.M)
    assert len(ficheiros) > 25
    detetar = re.search(r"git status --porcelain -- ([^)]+)\)", dados)[1]
    gravar = re.search(r"git add -A (data/series[^\n]+)", dados)[1]
    aceitar = re.search(r"\\\./\(([a-z|]+)\)/\[a-z0-9\]", dados)[1].split("|")
    entregar = dados[dados.index("Entregar os dados ao passo seguinte"):dados.index("if-no-files-found: error")]
    for f in ficheiros:
        pasta = f.split("/")[0]
        assert f"../data/{pasta} " in detetar, f"{pasta}: a mudança não se deteta"
        assert f"data/{pasta} " in gravar and f'"$NOVOS/{pasta}"' in dados, f"{pasta}: não se grava"
        assert pasta in aceitar, f"{pasta}: não se aceita"
        assert f"data/{pasta}/*.json" in entregar or f"data/{f}" in entregar, f"{f}: não se entrega"
        assert re.search(rf"^\s+data/{pasta}$", resumo, re.M), f"{pasta}: a vigilância não o lê"


def test_as_organizacoes_entregam_so_o_que_a_recolha_escreve():
    dados = (FLUXOS / "dados.yml").read_text(encoding="utf-8")
    # Os ficheiros feitos à mão (títulos em português, NATO antes de 2014) não viajam: uma recolha a meio podia repor uma versão antiga
    assert set(re.findall(r"^\s+data/organizacoes/([\w-]+)\.json$", dados, re.M)) == {"nato", "onu", "onu-assembleia", "onu-conselho", "votacoes-onu"}
