import json
from datetime import datetime, timezone

import httpx

from pipeline.rede import Cliente
from pipeline.resumos_ine import _categorias, _outra_categoria, anteriores, atualizar, categoria_por_omissao, codigos_do_site, encadear, fim_do_periodo, no_site, tarefas

HOJE = datetime(2026, 12, 10, 12, tzinfo=timezone.utc)

CATALOGO = {
    "periodicidades": ["Anual", "Mensal", "Decenal"],
    "subtemas": [["População", "Casamentos"]],
    "indicadores": [
        ["0000001", "Taxa bruta de nupcialidade (‰)", 0, 0, 0, "S7A2025", "2026-06-01", 0, ""],
        ["0000002", "Casamentos (N.º)", 0, 0, 0, "S7A2022", "2023-06-01", 0, ""],  # anual parado desde 2022
        ["0000003", "Taxa de analfabetismo (%)", 0, 2, 0, "S7A2021", "2022-11-23", 0, "Sexo"],  # Censos: fica
        ["0000004", "Óbitos (projeções 2018 - 2080)", 0, 0, 0, "S7A2080", "2020-03-01", 0, ""],  # projeção: sai
    ],
}

META = {
    "IndicadorCod": "0000001",
    "IndicadorNome": "Taxa bruta de nupcialidade (‰) por Local de registo e Sexo; Anual - INE, Estatísticas vitais",
    "Periodic": "Anual", "UnidadeMedida": "Permilagem (‰)", "Potencia10": "0", "PrecisaoDecimal": "1",
    "DataUltimaAtualizacao": "2026-06-01", "Lingua": "PT", "DataExtracao": "2026-12-10",
    "Dimensoes": {
        "Descricao_Dim": [{"dim_num": "1", "abrv": "Período"}, {"dim_num": "2", "abrv": "Local de registo"}, {"dim_num": "3", "abrv": "Sexo"}],
        "Categoria_Dim": [
            {"Dim_Num1_S7A2024": [{"dim_num": "1", "categ_cod": "S7A2024", "categ_dsg": "2024", "categ_ord": "1", "categ_nivel": "1"}]},
            {"Dim_Num1_S7A2025": [{"dim_num": "1", "categ_cod": "S7A2025", "categ_dsg": "2025", "categ_ord": "2", "categ_nivel": "1"}]},
            {"Dim_Num2_PT": [{"dim_num": "2", "categ_cod": "PT", "categ_dsg": "Portugal", "categ_ord": "1", "categ_nivel": "1"}]},
            {"Dim_Num2_11": [{"dim_num": "2", "categ_cod": "11", "categ_dsg": "Norte", "categ_ord": "2", "categ_nivel": "2", "extra": "x"}]},
            {"Dim_Num3_T": [{"dim_num": "3", "categ_cod": "T", "categ_dsg": "Total", "categ_ord": "1", "categ_nivel": "1"}]},
            {"Dim_Num3_1": [{"dim_num": "3", "categ_cod": "1", "categ_dsg": "Homens", "categ_ord": "2", "categ_nivel": "2"}]},
        ],
    },
}
VALORES = {"IndicadorCod": "0000001", "Dados": {
    "2024": [{"geocod": "PT", "geodsg": "Portugal", "dim_3": "T", "dim_3_t": "Total", "valor": "3.3", "ind_string": "3,3"}],
    "2025": [{"geocod": "PT", "geodsg": "Portugal", "dim_3": "T", "dim_3_t": "Total", "valor": "3.4", "ind_string": "3,4", "sinal_conv": "&", "sinal_conv_desc": "Dado provisório"}],
}, "Sucesso": {"Verdadeiro": [{"Msg": "OK"}]}}


def test_fim_do_periodo():
    assert fim_do_periodo("S7A2025") == (2025, 12)
    assert fim_do_periodo("S3A202610") == (2026, 10)
    assert fim_do_periodo("S5A20263") == (2026, 9)
    assert fim_do_periodo("S6A20261") == (2026, 6)


def test_no_site_tira_parados_e_projecoes():
    vivos = [i[0] for i in CATALOGO["indicadores"] if no_site(CATALOGO, i, HOJE)]
    assert vivos == ["0000001", "0000003"]


def test_categoria_por_omissao():
    assert categoria_por_omissao(2, [{"categ_cod": "11", "categ_nivel": "2"}, {"categ_cod": "PT", "categ_nivel": "1"}]) == "PT"
    assert categoria_por_omissao(3, [{"categ_cod": "1"}, {"categ_cod": "T"}]) == "T"
    assert categoria_por_omissao(3, [{"categ_cod": "B", "categ_nivel": "2", "categ_ord": "1"},
                                     {"categ_cod": "A", "categ_nivel": "1", "categ_ord": "2"}]) == "A"


def test_a_seccao_t_das_atividades_nao_e_o_total():
    # Nas atividades económicas, «T» é a secção das famílias empregadoras e o total chama-se «TOT»
    cae = [{"categ_cod": "TOT", "categ_dsg": "Total", "categ_nivel": "1"}, {"categ_cod": "A", "categ_dsg": "Agricultura", "categ_nivel": "2"},
           {"categ_cod": "T", "categ_dsg": "Atividades das famílias empregadoras", "categ_nivel": "2"}]
    assert categoria_por_omissao(3, cae) == "TOT"
    copia = {"meta": {"Dimensoes": {"Categoria_Dim": [{"Dim_Num3": [{**cae[2], "dim_num": "3"}]}]}}}
    assert _outra_categoria(copia)
    assert not _outra_categoria({"meta": {"Dimensoes": {"Categoria_Dim": [{"Dim_Num3": [{**cae[0], "dim_num": "3"}]}]}}})


def test_nos_quartis_fica_a_mediana():
    quartis = [{"categ_cod": str(n), "categ_dsg": f"{n}.º quartil", "categ_nivel": "1"} for n in (1, 2, 3)]
    assert categoria_por_omissao(3, quartis) == "2"
    assert _outra_categoria({"meta": {"Dimensoes": {"Categoria_Dim": [{"Dim_Num3": [{**quartis[0], "dim_num": "3"}]}]}}})


def test_categorias_usa_o_codigo_sem_pontos_que_o_ine_aceita():
    # 0010849: os metadados dizem «7112.1», mas o pedido de valores só aceita «71121» (o do nome do grupo)
    meta = {"Dimensoes": {"Categoria_Dim": [
        {"Dim_Num1_S3A202607": [{"dim_num": "1", "categ_cod": "S3A202607"}]},
        {"Dim_Num3_T": [{"dim_num": "3", "categ_cod": "T", "categ_nivel": "1"}]},
        {"Dim_Num3_71121": [{"dim_num": "3", "categ_cod": "7112.1", "categ_dsg": "Pedreiro", "categ_nivel": "2"}]},
    ]}}
    assert [c["categ_cod"] for c in _categorias(meta)[3]] == ["T", "71121"]
    # Como o pipeline guarda as cópias (grupos sem sufixo), o código fica como está
    assert [c["categ_cod"] for c in _categorias({"Dimensoes": {"Categoria_Dim": [
        {"Dim_Num3": [{"dim_num": "3", "categ_cod": "T"}]}]}})[3]] == ["T"]


def _fabrica(pedidos):
    def tratar(r: httpx.Request):
        pedidos.append(r.url)
        if "pindicaMeta" in r.url.path:
            if r.url.params["varcd"] == "0000003":
                return httpx.Response(200, json=[{"Sucesso": {"Falso": [{"Msg": "Indicador inexistente"}]}}])
            return httpx.Response(200, json=[META])
        return httpx.Response(200, json=[VALORES])
    return lambda: Cliente(transporte=httpx.MockTransport(tratar), dormir=lambda s: None)


def test_atualizar_grava_copias_e_retira_as_que_sairam(tmp_path):
    (tmp_path / "catalogo").mkdir()
    (tmp_path / "catalogo" / "ine-indicadores.json").write_text(json.dumps(CATALOGO), encoding="utf-8")
    pasta = tmp_path / "data" / "ine"
    pasta.mkdir(parents=True)
    (pasta / "0000002.json").write_text("{}", encoding="utf-8")  # deixou de ser atualizado
    pedidos = []
    contas = atualizar(tmp_path, minutos=1, trabalhadores=1, cliente_fabrica=_fabrica(pedidos))
    assert contas["gravados"] == 1 and contas["recusados"] == 1 and contas["retirados"] == 1
    assert not (pasta / "0000002.json").exists()
    g = json.loads((pasta / "0000001.json").read_text(encoding="utf-8"))
    assert g["atualizado_catalogo"] == "2026-06-01"
    # Só a categoria por omissão nas outras dimensões; todos os períodos; sem campos a mais
    cats = [c for grupo in g["meta"]["Dimensoes"]["Categoria_Dim"] for lista in grupo.values() for c in lista]
    assert {(c["dim_num"], c["categ_cod"]) for c in cats} == {("1", "S7A2024"), ("1", "S7A2025"), ("2", "PT"), ("3", "T")}
    assert all("extra" not in c for c in cats)
    pedido_valores = [u for u in pedidos if "pindica.jsp" in u.path][0]
    assert pedido_valores.params["Dim2"] == "PT" and pedido_valores.params["Dim3"] == "T"
    assert pedido_valores.params["Dim1"] == "S7A2024,S7A2025"
    linha = g["valores"][0]["Dados"]["2025"][0]
    assert linha == {"geocod": "PT", "dim_3": "T", "valor": "3.4", "ind_string": "3,4", "sinal_conv": "&", "sinal_conv_desc": "Dado provisório"}
    assert json.loads((pasta / "0000003.json").read_text(encoding="utf-8"))["erro"].startswith("INE recusou")
    # Na volta seguinte não há nada para pedir: as cópias são recentes e o recusado espera uma semana
    fila, retirar = tarefas(CATALOGO, pasta, datetime.now(timezone.utc))
    assert fila == [] and retirar == []


def test_tarefas_pede_primeiro_os_sem_copia_e_depois_os_atualizados(tmp_path):
    pasta = tmp_path
    (pasta / "0000001.json").write_text(json.dumps({"lido": "2026-12-09T00:00:00Z", "atualizado_catalogo": "2026-05-01"}), encoding="utf-8")
    fila, _ = tarefas(CATALOGO, pasta, HOJE)
    assert fila == ["0000003", "0000001"]


def test_tarefas_pede_primeiro_os_das_listas_do_site(tmp_path):
    catalogo = {**CATALOGO, "indicadores": CATALOGO["indicadores"] + [["0000005", "Divórcios (N.º)", 0, 0, 0, "S7A2025", "2026-06-01", 0, ""]]}
    fila, _ = tarefas(catalogo, tmp_path, HOJE, frozenset({"0000005"}))
    assert fila == ["0000005", "0000001", "0000003"]
    # Sem prioridade, a ordem do catálogo
    fila, _ = tarefas(catalogo, tmp_path, HOJE)
    assert fila == ["0000001", "0000003", "0000005"]


def test_tarefas_so_copia_os_que_o_site_mostra_e_retira_os_outros(tmp_path):
    (tmp_path / "0000003.json").write_text(json.dumps({"lido": "2026-12-09T00:00:00Z", "atualizado_catalogo": "2022-11-23"}), encoding="utf-8")
    fila, retirar = tarefas(CATALOGO, tmp_path, HOJE, frozenset(), frozenset({"0000001"}))
    assert fila == ["0000001"]
    assert [f.name for f in retirar] == ["0000003.json"]


def test_codigos_do_site_mantem_as_copias_dos_que_tem_poucos_valores():
    # Os que só ficam de fora por terem poucos valores continuam a ser copiados: sem a cópia, o site
    # voltava a mostrá-los no dia seguinte e o número de indicadores oscilava.
    codigos = {"lista": ["0000001"], "todos": [f"{k:07d}" for k in range(1, 120)], "poucos_valores": ["0000900"]}
    fabrica = lambda: Cliente(transporte=httpx.MockTransport(lambda r: httpx.Response(200, json=codigos)), dormir=lambda s: None)
    lista, todos = codigos_do_site(fabrica)
    assert lista == {"0000001"}
    assert "0000900" in todos and "0000119" in todos
    # Um site ainda sem o campo novo continua a funcionar
    sem = {k: v for k, v in codigos.items() if k != "poucos_valores"}
    fabrica = lambda: Cliente(transporte=httpx.MockTransport(lambda r: httpx.Response(200, json=sem)), dormir=lambda s: None)
    assert "0000900" not in codigos_do_site(fabrica)[1]


# --- O mesmo indicador com um código novo ---------------------------------------------------------

def _copia(codigo: str, valores: dict[int, float], regiao: str = "NUTS - 2013", **meta) -> dict:
    return {
        "codigo": codigo, "lido": "2026-12-10T10:00:00Z", "atualizado_catalogo": "2026-12-01",
        "meta": {
            "IndicadorNome": "Internamentos (N.º)", "Periodic": "Anual", "UnidadeMedida": "Número (N.º)", "Potencia10": "0", **meta,
            "Dimensoes": {"Descricao_Dim": [{"dim_num": "2", "abrv": f"Localização geográfica ({regiao})"}], "Categoria_Dim": [{
                "Dim_Num1": [{"dim_num": "1", "categ_cod": f"S7A{a}", "categ_dsg": str(a), "categ_ord": f"{a}0101", "categ_nivel": "1"} for a in valores],
                "Dim_Num2": [{"dim_num": "2", "categ_cod": "PT", "categ_dsg": "Portugal", "categ_ord": "1", "categ_nivel": "1"}]}]},
        },
        "valores": [{"Dados": {str(a): [{"geocod": "PT", "valor": str(v), "ind_string": str(v)}] for a, v in valores.items()}}],
    }


def test_os_periodos_do_codigo_antigo_juntam_se_ao_novo_quando_os_valores_em_comum_coincidem():
    antigo, novo = _copia("0008103", {2020: 10, 2021: 11, 2022: 12, 2023: 13}), _copia("0012862", {2022: 12, 2023: 13, 2024: 14, 2025: 15}, "NUTS - 2024")
    r = anteriores(novo, antigo)
    assert r["codigo"] == "0008103"
    assert [c["categ_dsg"] for c in r["periodos"]] == ["2020", "2021"]
    assert {p: regs[0]["valor"] for p, regs in r["valores"][0]["Dados"].items()} == {"2020": "10", "2021": "11"}


def test_nao_se_juntam_series_com_outros_valores_outra_escala_ou_sem_periodos_em_comum():
    antigo = _copia("0008103", {2021: 11, 2022: 12, 2023: 13})
    assert anteriores(_copia("0012862", {2022: 20, 2023: 13, 2024: 14}), antigo) is None
    assert anteriores(_copia("0012862", {2024: 14, 2025: 15}), antigo) is None
    assert anteriores(_copia("0012862", {2022: 12, 2023: 13, 2024: 14}, Potencia10="3"), antigo) is None
    # Com a escala do INE corrigida em web/lib/ine-correcoes.json, já são o mesmo
    assert anteriores(_copia("0013798", {2022: 12, 2023: 13, 2024: 14}), _copia("0010250", {2021: 11, 2022: 12, 2023: 13}, Potencia10="3"))


def test_encadear_grava_na_copia_do_codigo_novo_e_nao_repete(tmp_path):
    (tmp_path / "catalogo").mkdir()
    (tmp_path / "data" / "ine").mkdir(parents=True)
    (tmp_path / "catalogo" / "ine-indicadores.json").write_text(json.dumps({"periodicidades": ["Anual"], "subtemas": [], "indicadores": [
        ["0008103", "Internamentos (N.º)", 0, 0, 0, "S7A2023", "2025-12-18", 0, "Localização geográfica (NUTS - 2013)"],
        ["0012862", "Internamentos (N.º)", 0, 0, 0, "S7A2025", "2026-12-14", 0, "Localização geográfica (NUTS - 2024)"],
    ]}), encoding="utf-8")
    pasta = tmp_path / "data" / "ine"
    for g in (_copia("0008103", {2021: 11, 2022: 12, 2023: 13}), _copia("0012862", {2022: 12, 2023: 13, 2024: 14, 2025: 15}, "NUTS - 2024")):
        (pasta / f"{g['codigo']}.json").write_text(json.dumps(g), encoding="utf-8")
    assert encadear(tmp_path) == 1
    assert json.loads((pasta / "0012862.json").read_text(encoding="utf-8"))["antes"]["codigo"] == "0008103"
    assert "antes" not in json.loads((pasta / "0008103.json").read_text(encoding="utf-8"))
    assert encadear(tmp_path) == 0
    # A cópia do antigo sai do site: o que o novo herdou fica
    (pasta / "0008103.json").unlink()
    assert encadear(tmp_path) == 0
    assert "antes" in json.loads((pasta / "0012862.json").read_text(encoding="utf-8"))
