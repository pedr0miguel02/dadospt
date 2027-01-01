"""Os dados que a recolha automática lê têm de ser também entregues, aceites e gravados: basta faltar a pasta num dos sítios para uma página parar no tempo."""
import re
from pathlib import Path

FLUXOS = Path(__file__).resolve().parents[2] / ".github" / "workflows"


def test_tudo_o_que_se_vigia_e_gravado():
    dados, resumo = ((FLUXOS / f"{n}.yml").read_text(encoding="utf-8") for n in ("recolha", "resumo-falhas"))
    ficheiros = re.findall(r'^\s+\("([a-z]+/[\w-]+\.json)", "', resumo, re.M)
    assert len(ficheiros) > 25
    detetar = re.findall(r"git status --porcelain -- ([^)]+)\)", dados)[-1]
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


def test_os_contratos_que_nao_batem_certo_nao_sao_gravados():
    dados = (FLUXOS / "recolha.yml").read_text(encoding="utf-8")
    ler, conferir, repor, detetar = (dados.index(x) for x in ('wait "$PORTAL_BASE"', "pipeline contratos-conferir", "git checkout -q -- ../data/contratos && git clean -fdq -- ../data/contratos", 'echo "mudou=true"'))
    assert ler < conferir < repor < detetar


def test_as_organizacoes_entregam_so_o_que_a_recolha_escreve():
    dados = (FLUXOS / "recolha.yml").read_text(encoding="utf-8")
    # Os ficheiros feitos à mão (títulos em português, NATO antes de 2014) não viajam: uma recolha a meio podia repor uma versão antiga
    assert set(re.findall(r"^\s+data/organizacoes/([\w-]+)\.json$", dados, re.M)) == {"nato", "onu", "onu-assembleia", "onu-conselho", "votacoes-onu"}


def test_o_resumo_das_falhas_descarrega_tudo_o_que_le():
    # De 26 a 28 de dezembro de 2026 falhou todas as manhãs: lia a lista do que se atualiza à mão, mas não a descarregava
    resumo = (FLUXOS / "resumo-falhas.yml").read_text(encoding="utf-8")
    descarregados = re.search(r"sparse-checkout: \|\n((?:\s{12}\S+\n)+)", resumo)[1].split()
    lidos = set(re.findall(r'open\("((?:data|catalogo)/[^"{]+)"', resumo)) | {f"data/{f}" for f in re.findall(r'^\s+\("([a-z]+/[\w-]+\.json)", "', resumo, re.M)}
    assert {"catalogo/atualizacoes-manuais.json", "data/recolhas.json"} <= lidos
    for f in lidos:
        assert any(f == d or f.startswith(f"{d}/") for d in descarregados), f"{f}: o resumo lê-o, mas não o descarrega"


def test_so_uma_recolha_de_cada_vez_e_sem_cancelar_a_que_espera():
    # A fila tem de estar no trabalho que chama a recolha, e não no ficheiro inteiro: assim a verificação de cada hora não ocupa o lugar de espera
    dados = (FLUXOS / "dados.yml").read_text(encoding="utf-8")
    assert not re.search(r"^concurrency:", dados, re.M)
    trabalho = dados[dados.index("\n  recolha:"):]
    assert "group: dados" in trabalho and "cancel-in-progress: false" in trabalho and "uses: ./.github/workflows/recolha.yml" in trabalho
