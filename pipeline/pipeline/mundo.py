"""Portugal no mundo: indicadores do Banco Mundial (World Development Indicators, CC BY 4.0).

Para cada indicador, o valor mais recente de todos os países do mundo (com a União Europeia e o
mundo como referências) e, para um conjunto de países (os de língua portuguesa, as grandes
economias e alguns vizinhos), a série desde 1990. Todos os valores vêm do Banco Mundial, também os
de Portugal, para que os países se comparem com o mesmo método. Os valores ficam como publicados;
um indicador cujo último valor de Portugal tenha mais de quatro anos não entra, e ficam de fora os
indicadores que o Banco Mundial marca como estimativas de modelos (por exemplo, a população ativa
estimada pela OIT ou a poluição do ar modelada).

Lê-se em todas as recolhas.

Saída: data/paises/mundo.json (os valores mais recentes e a classificação de cada país) e
data/paises/mundo-series.json (as séries, pedidas pelo navegador só quando é preciso).
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "paises" / "mundo.json"
SAIDA_SERIES = RAIZ / "data" / "paises" / "mundo-series.json"
API = "https://api.worldbank.org/v2/country/{paises}/indicator/{codigo}"
API_PAISES = "https://api.worldbank.org/v2/country"
PAGINA = "https://data.worldbank.org/indicator/{codigo}"
DESDE = 1990
HORAS = 2
# Referências que não são países: a União Europeia ("EU") e o mundo ("1W")
REFERENCIAS = {"EU", "1W"}

# Países com a série completa (ISO 3 no pedido; a resposta traz o ISO 2)
HISTORIA = [
    "PRT", "EUU", "WLD",
    "AGO", "BRA", "CPV", "GNB", "GNQ", "MOZ", "STP", "TLS",
    "DEU", "ESP", "FRA", "IRL", "ITA", "NLD", "POL", "SWE",
    "CHE", "GBR", "ISL", "NOR", "TUR", "RUS",
    "USA", "CAN", "MEX", "ARG", "CHL",
    "CHN", "JPN", "KOR", "IND", "IDN", "SAU", "AUS",
    "MAR", "EGY", "NGA", "ZAF",
]

# código, nome, tema, unidade, casas, polaridade (mais_melhor / menos_melhor / neutra), escala (lin / log), descrição
INDICADORES = [
    # Economia e trabalho
    ("NY.GDP.PCAP.PP.CD", "PIB por habitante em poder de compra", "economia", "dólares internacionais", 0, "mais_melhor", "log",
     "O produto interno bruto a dividir pela população, em paridades de poder de compra: dólares internacionais que compram o mesmo em todos os países, o que permite comparar o nível de vida. Não é o PIB por habitante em dólares ao câmbio do mercado, que não conta com os preços mais baixos nuns países do que noutros e dá valores muito mais baixos nos países onde a vida é mais barata."),
    ("NY.GDP.MKTP.KD.ZG", "Crescimento do PIB", "economia", "%", 1, "mais_melhor", "lin",
     "A variação do produto interno bruto em volume (sem o efeito dos preços) face ao ano anterior."),
    ("FP.CPI.TOTL.ZG", "Inflação", "economia", "%", 1, "menos_melhor", "lin",
     "A variação média anual dos preços no consumidor."),
    ("SL.UEM.TOTL.NE.ZS", "Taxa de desemprego", "economia", "%", 1, "menos_melhor", "lin",
     "Os desempregados em percentagem da população ativa, como cada país a mede nas suas estatísticas oficiais."),
    ("SL.UEM.1524.NE.ZS", "Desemprego dos jovens", "economia", "%", 1, "menos_melhor", "lin",
     "Os desempregados dos 15 aos 24 anos em percentagem da população ativa dessa idade, como cada país a mede."),
    ("NE.EXP.GNFS.ZS", "Exportações de bens e serviços", "economia", "% do PIB", 1, "neutra", "lin",
     "O valor das exportações de bens e serviços em percentagem do PIB."),
    ("TX.VAL.TECH.MF.ZS", "Exportações de alta tecnologia", "economia", "% das exportações industriais", 1, "mais_melhor", "lin",
     "Os produtos de alta tecnologia (aeronáutica, computadores, farmacêutica, instrumentos científicos, maquinaria elétrica) em percentagem das exportações de produtos industriais."),
    ("NV.IND.MANF.ZS", "Indústria transformadora", "economia", "% do PIB", 1, "neutra", "lin",
     "O valor acrescentado pela indústria transformadora em percentagem do PIB."),
    ("BX.KLT.DINV.WD.GD.ZS", "Investimento direto estrangeiro", "economia", "% do PIB", 1, "neutra", "lin",
     "As entradas líquidas de investimento direto do estrangeiro (empresas de fora que compram ou criam empresas no país), em percentagem do PIB."),
    ("GB.XPD.RSDV.GD.ZS", "Despesa em investigação e desenvolvimento", "economia", "% do PIB", 2, "mais_melhor", "lin",
     "A despesa pública e privada em investigação e desenvolvimento experimental, em percentagem do PIB."),
    ("GC.TAX.TOTL.GD.ZS", "Receita fiscal", "economia", "% do PIB", 1, "neutra", "lin",
     "Os impostos cobrados pela administração central em percentagem do PIB."),
    ("BX.TRF.PWKR.DT.GD.ZS", "Remessas recebidas", "economia", "% do PIB", 2, "neutra", "log",
     "O dinheiro que os emigrantes e os trabalhadores no estrangeiro enviam para o país, em percentagem do PIB."),
    ("SI.POV.GINI", "Desigualdade de rendimentos", "economia", "índice de Gini", 1, "menos_melhor", "lin",
     "O índice de Gini do rendimento ou do consumo: 0 se todos tivessem o mesmo, 100 se uma só pessoa tivesse tudo."),
    ("NE.GDI.TOTL.ZS", "Investimento", "economia", "% do PIB", 1, "neutra", "lin",
     "O que as empresas, as famílias e o Estado investem em máquinas, edifícios e infraestruturas, com a variação das existências, em percentagem do PIB."),
    ("BN.CAB.XOKA.GD.ZS", "Saldo das contas com o exterior", "economia", "% do PIB", 1, "neutra", "lin",
     "O saldo da balança corrente: o que o país recebe do estrangeiro em exportações, rendimentos e transferências, menos o que paga, em percentagem do PIB."),
    ("NY.GNP.PCAP.CD", "Rendimento nacional por habitante", "economia", "dólares", 0, "mais_melhor", "log",
     "O rendimento que fica com quem vive no país, a dividir pela população: o PIB mais o que se recebe do estrangeiro menos o que se paga. Em dólares, com uma média de três anos do câmbio."),
    ("NV.SRV.TOTL.ZS", "Serviços", "economia", "% do PIB", 1, "neutra", "lin",
     "O valor acrescentado pelos serviços (comércio, turismo, transportes, banca, saúde, educação e outros) em percentagem do PIB."),
    ("NV.AGR.TOTL.ZS", "Agricultura, floresta e pesca", "economia", "% do PIB", 1, "neutra", "log",
     "O valor acrescentado pela agricultura, pela floresta e pela pesca em percentagem do PIB."),
    ("NE.IMP.GNFS.ZS", "Importações de bens e serviços", "economia", "% do PIB", 1, "neutra", "lin",
     "O valor das importações de bens e serviços em percentagem do PIB."),
    ("NE.CON.PRVT.ZS", "Consumo das famílias", "economia", "% do PIB", 1, "neutra", "lin",
     "O que as famílias e as instituições sem fins lucrativos gastam em bens e serviços, em percentagem do PIB."),
    ("NY.GNS.ICTR.ZS", "Poupança do país", "economia", "% do PIB", 1, "neutra", "lin",
     "O rendimento das famílias, das empresas e do Estado que não é consumido, em percentagem do PIB."),
    ("FS.AST.PRVT.GD.ZS", "Crédito às famílias e às empresas", "economia", "% do PIB", 1, "neutra", "log",
     "Os empréstimos, os títulos e os créditos comerciais do sistema financeiro ao setor privado, em percentagem do PIB."),
    ("TX.VAL.FOOD.ZS.UN", "Alimentos nas exportações", "economia", "% das exportações de bens", 1, "neutra", "lin",
     "Os produtos alimentares, as bebidas, o tabaco e as oleaginosas em percentagem das exportações de bens."),
    ("BX.GSR.CCIS.ZS", "Tecnologias de informação nas exportações de serviços", "economia", "% das exportações de serviços", 1, "mais_melhor", "lin",
     "Os serviços de informática, de telecomunicações e de informação em percentagem das exportações de serviços."),
    ("SI.DST.10TH.10", "Rendimento dos 10 % mais ricos", "economia", "% do rendimento", 1, "menos_melhor", "lin",
     "A parte do rendimento ou do consumo de todo o país que cabe aos 10 % que mais têm."),
    ("SL.TLF.CACT.FE.NE.ZS", "Mulheres que trabalham ou procuram trabalho", "economia", "% das mulheres com 15 ou mais anos", 1, "mais_melhor", "lin",
     "As mulheres empregadas ou à procura de emprego em percentagem das que têm 15 ou mais anos, como cada país as conta."),
    # Pessoas
    ("SP.POP.TOTL", "População", "pessoas", "habitantes", 0, "neutra", "log",
     "Os habitantes a meio do ano."),
    ("SP.POP.GROW", "Crescimento da população", "pessoas", "%", 2, "neutra", "lin",
     "A variação da população face ao ano anterior, com os nascimentos, os óbitos e as migrações."),
    ("EN.POP.DNST", "Densidade populacional", "pessoas", "habitantes por km²", 1, "neutra", "log",
     "Os habitantes por quilómetro quadrado de terra."),
    ("SP.POP.65UP.TO.ZS", "População com 65 ou mais anos", "pessoas", "% da população", 1, "neutra", "lin",
     "As pessoas com 65 ou mais anos em percentagem da população."),
    ("SP.DYN.TFRT.IN", "Filhos por mulher", "pessoas", "filhos", 2, "neutra", "lin",
     "O número médio de filhos que uma mulher teria ao longo da vida, com a fecundidade de cada idade nesse ano."),
    ("SP.URB.TOTL.IN.ZS", "População urbana", "pessoas", "% da população", 1, "neutra", "lin",
     "As pessoas que vivem em áreas urbanas, como cada país as define, em percentagem da população."),
    ("SP.DYN.LE00.IN", "Esperança de vida à nascença", "pessoas", "anos", 1, "mais_melhor", "lin",
     "Os anos que um recém-nascido viveria, em média, com a mortalidade de cada idade nesse ano."),
    ("SP.DYN.IMRT.IN", "Mortalidade infantil", "pessoas", "por 1000 nados-vivos", 1, "menos_melhor", "log",
     "As crianças que morrem antes de fazer um ano, por cada 1000 nascidas vivas."),
    ("SE.TER.ENRR", "Inscritos no ensino superior", "pessoas", "% da idade", 1, "mais_melhor", "lin",
     "Os inscritos no ensino superior, de qualquer idade, em percentagem da população com a idade normal de o frequentar (por isso pode passar dos 100 %)."),
    ("IT.NET.USER.ZS", "Pessoas que usam a internet", "pessoas", "% da população", 1, "mais_melhor", "lin",
     "As pessoas que usaram a internet nos últimos três meses, em percentagem da população."),
    ("SG.GEN.PARL.ZS", "Mulheres no parlamento", "pessoas", "% dos deputados", 1, "neutra", "lin",
     "Os lugares ocupados por mulheres no parlamento nacional (na câmara baixa, onde há duas), em percentagem do total."),
    ("SP.DYN.CBRT.IN", "Nascimentos", "pessoas", "por 1000 habitantes", 1, "neutra", "lin",
     "Os nados-vivos do ano por cada 1000 habitantes."),
    ("IT.NET.BBND.P2", "Internet fixa de banda larga", "pessoas", "contratos por 100 habitantes", 1, "mais_melhor", "lin",
     "Os contratos de internet fixa com velocidade de 256 kbit/s ou mais, por cada 100 habitantes."),
    ("SP.POP.0014.TO.ZS", "Crianças até aos 14 anos", "pessoas", "% da população", 1, "neutra", "lin",
     "As pessoas com menos de 15 anos em percentagem da população."),
    ("SP.DYN.CDRT.IN", "Óbitos", "pessoas", "por 1000 habitantes", 1, "neutra", "lin",
     "Os óbitos do ano por cada 1000 habitantes. Sobe com o envelhecimento da população."),
    ("SP.DYN.LE00.FE.IN", "Esperança de vida das mulheres", "pessoas", "anos", 1, "mais_melhor", "lin",
     "Os anos que uma recém-nascida viveria, em média, com a mortalidade de cada idade nesse ano."),
    ("SP.DYN.LE00.MA.IN", "Esperança de vida dos homens", "pessoas", "anos", 1, "mais_melhor", "lin",
     "Os anos que um recém-nascido viveria, em média, com a mortalidade de cada idade nesse ano."),
    ("SP.ADO.TFRT", "Mães adolescentes", "pessoas", "nascimentos por 1000 raparigas", 1, "menos_melhor", "log",
     "Os nascimentos por cada 1000 raparigas dos 15 aos 19 anos."),
    ("SE.TER.CUAT.BA.ZS", "População com licenciatura", "pessoas", "% com 25 ou mais anos", 1, "mais_melhor", "lin",
     "As pessoas com 25 ou mais anos que têm pelo menos uma licenciatura."),
    ("SE.SEC.CUAT.UP.ZS", "População com o ensino secundário", "pessoas", "% com 25 ou mais anos", 1, "mais_melhor", "lin",
     "As pessoas com 25 ou mais anos que concluíram pelo menos o ensino secundário."),
    ("SP.POP.SCIE.RD.P6", "Investigadores", "pessoas", "por milhão de habitantes", 0, "mais_melhor", "log",
     "As pessoas que trabalham em investigação e desenvolvimento, em equivalente a tempo completo, por milhão de habitantes."),
    ("IT.CEL.SETS.P2", "Telemóveis", "pessoas", "cartões por 100 habitantes", 0, "neutra", "lin",
     "Os cartões de telemóvel ativos por cada 100 habitantes."),
    ("EN.URB.LCTY.UR.ZS", "População na maior cidade", "pessoas", "% da população urbana", 1, "neutra", "lin",
     "A parte da população urbana que vive na maior área metropolitana do país."),
    # Estado e saúde, energia e ambiente
    ("SH.XPD.CHEX.GD.ZS", "Despesa em saúde", "estado", "% do PIB", 1, "neutra", "lin",
     "A despesa corrente em saúde, pública e privada, em percentagem do PIB."),
    ("SH.XPD.OOPC.CH.ZS", "Despesa em saúde paga pelas famílias", "estado", "% da despesa em saúde", 1, "menos_melhor", "lin",
     "O que as famílias pagam diretamente quando usam serviços de saúde e compram medicamentos, em percentagem da despesa corrente em saúde."),
    ("SH.MED.PHYS.ZS", "Médicos", "estado", "por 1000 habitantes", 2, "mais_melhor", "lin",
     "Os médicos, de clínica geral e especialistas, por cada 1000 habitantes."),
    ("SE.XPD.TOTL.GD.ZS", "Despesa pública em educação", "estado", "% do PIB", 1, "neutra", "lin",
     "A despesa das administrações públicas em educação, em percentagem do PIB."),
    ("VC.IHR.PSRC.P5", "Homicídios", "estado", "por 100 000 habitantes", 2, "menos_melhor", "log",
     "Os homicídios voluntários registados pela polícia, por cada 100 000 habitantes."),
    ("EN.GHG.CO2.PC.CE.AR5", "Emissões de CO₂ por habitante", "ambiente", "toneladas", 2, "menos_melhor", "log",
     "O dióxido de carbono (CO₂) emitido por pessoa, sem as emissões e remoções do uso do solo e das florestas."),
    ("EG.ELC.FOSL.ZS", "Eletricidade de petróleo, gás e carvão", "ambiente", "% da eletricidade produzida", 1, "menos_melhor", "lin",
     "A eletricidade produzida em centrais a petróleo, gás natural e carvão, em percentagem de toda a eletricidade produzida."),
    ("MS.MIL.XPND.GD.ZS", "Despesa militar", "estado", "% do PIB", 1, "neutra", "lin",
     "A despesa com as forças armadas e a defesa, segundo o SIPRI (Instituto Internacional de Estudos para a Paz de Estocolmo), em percentagem do PIB."),
    ("EG.FEC.RNEW.ZS", "Energia de fontes renováveis", "ambiente", "% do consumo final de energia", 1, "mais_melhor", "lin",
     "A parte do consumo final de energia que vem de fontes renováveis: água, vento, sol, biomassa e outras."),
    ("ER.PTD.TOTL.ZS", "Áreas protegidas", "ambiente", "% do território em terra e no mar", 1, "neutra", "lin",
     "As áreas protegidas em terra e no mar, em percentagem da área total do território."),
    ("AG.LND.FRST.ZS", "Floresta", "ambiente", "% do território", 1, "neutra", "lin",
     "A área de floresta em percentagem da área de terra."),
    ("SH.XPD.CHEX.PP.CD", "Despesa em saúde por habitante", "estado", "dólares internacionais", 0, "neutra", "log",
     "A despesa corrente em saúde, pública e privada, por habitante, em paridades de poder de compra."),
    ("SH.MED.BEDS.ZS", "Camas de hospital", "estado", "por 1000 habitantes", 2, "mais_melhor", "log",
     "As camas de internamento em hospitais públicos e privados por cada 1000 habitantes."),
    ("SH.MED.NUMW.P3", "Enfermeiros e parteiras", "estado", "por 1000 habitantes", 1, "mais_melhor", "log",
     "Os enfermeiros e as parteiras por cada 1000 habitantes."),
    ("SG.GEN.MNST.ZS", "Mulheres no governo", "estado", "% dos ministros", 1, "neutra", "lin",
     "As ministras em percentagem dos membros do governo com pasta, a 1 de janeiro."),
    ("EN.GHG.ALL.PC.CE.AR5", "Gases com efeito de estufa por habitante", "ambiente", "toneladas de CO₂ equivalente", 1, "menos_melhor", "log",
     "Todos os gases com efeito de estufa emitidos por pessoa, sem o uso do solo e as florestas."),
    ("EG.USE.PCAP.KG.OE", "Consumo de energia por habitante", "ambiente", "kg equivalentes de petróleo", 0, "neutra", "log",
     "Toda a energia primária usada no país a dividir pela população."),
    ("EG.USE.ELEC.KH.PC", "Consumo de eletricidade por habitante", "ambiente", "kWh", 0, "neutra", "log",
     "A eletricidade produzida, mais a importada e menos a exportada e as perdas, a dividir pela população."),
    ("EG.IMP.CONS.ZS", "Energia importada", "ambiente", "% da energia usada", 1, "menos_melhor", "lin",
     "As importações líquidas de energia em percentagem da energia usada. Um valor negativo é de um país que exporta mais do que importa."),
    ("EG.ELC.HYRO.ZS", "Eletricidade das barragens", "ambiente", "% da eletricidade produzida", 1, "neutra", "lin",
     "A eletricidade produzida em centrais hidroelétricas em percentagem de toda a eletricidade produzida."),
    ("ER.H2O.FWTL.ZS", "Água doce captada", "ambiente", "% dos recursos internos", 1, "menos_melhor", "log",
     "A água doce captada num ano em percentagem da que se renova dentro do país. Passa dos 100 % quando se usa água que vem de fora, aquíferos que não se renovam ou água dessalinizada."),
    ("AG.LND.AGRI.ZS", "Área agrícola", "ambiente", "% do território", 1, "neutra", "lin",
     "As terras aráveis, as culturas permanentes e as pastagens em percentagem da área de terra."),
    ("AG.YLD.CREL.KG", "Produção de cereais por hectare", "ambiente", "kg", 0, "mais_melhor", "log",
     "Os quilos de cereais colhidos em cada hectare semeado."),
]


def ler(paginas: list) -> dict[str, dict[str, float]]:
    """{país ISO 2: {ano: valor}} das linhas do Banco Mundial (sem valores vazios)."""
    out: dict[str, dict[str, float]] = {}
    for p in paginas:
        for r in p or []:
            v = r.get("value")
            if v is None:
                continue
            iso = ((r.get("country") or {}).get("id") or "").strip()
            ano = str(r.get("date") or "").strip()
            if not iso or not ano.isdigit():
                continue
            out.setdefault(iso, {})[ano] = float(v)
    return {k: dict(sorted(v.items())) for k, v in sorted(out.items())}


def ultimos(linhas: list, paises: set[str]) -> dict[str, list]:
    """{país ISO 2: [ano, valor]} do valor mais recente de cada país (e das referências)."""
    out: dict[str, list] = {}
    for iso, anos in ler([linhas]).items():
        if iso in paises or iso in REFERENCIAS:
            ano = max(anos)
            out[iso] = [ano, anos[ano]]
    return dict(sorted(out.items()))


def classificar(linhas: list) -> dict[str, dict[str, str]]:
    """{país ISO 2: {"r": região, "i": rendimento}} dos países (sem os agregados) da lista do Banco Mundial."""
    out: dict[str, dict[str, str]] = {}
    for c in linhas or []:
        regiao = (c.get("region") or {})
        if (regiao.get("value") or "").strip() == "Aggregates":
            continue
        iso = (c.get("iso2Code") or "").strip()
        if len(iso) == 2 and iso.isalpha():
            out[iso] = {"r": (regiao.get("id") or "").strip(), "i": ((c.get("incomeLevel") or {}).get("id") or "").strip()}
    return dict(sorted(out.items()))


def _pedir(cliente: Cliente, url: str, params: dict) -> list:
    resposta = json.loads(cliente.obter(url, params={"format": "json", **params}, tamanho_maximo=32 * 1024 * 1024).texto)
    if not isinstance(resposta, list) or len(resposta) < 2:
        return []
    if int((resposta[0] or {}).get("pages") or 1) > 1:
        raise ValueError(f"{url}: resposta em várias páginas")
    return resposta[1] or []


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    agora = datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("atualizado") and antigo.get("paises") and "ultimos" in (antigo.get("indicadores") or [{}])[0]:
        lido = datetime.strptime(antigo["atualizado"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        if agora - lido < timedelta(hours=HORAS):
            print(f"Portugal no mundo: lido há menos de {HORAS} horas.")
            return False
    cliente = cliente or Cliente(tempo_limite=90)
    paises = classificar(_pedir(cliente, API_PAISES, {"per_page": 400}))
    if len(paises) < 190:
        raise ValueError(f"Portugal no mundo: só {len(paises)} países na lista do Banco Mundial")
    indicadores, series = [], {}
    for codigo, nome, tema, unidade, casas, polaridade, escala, descricao in INDICADORES:
        recentes = ultimos(_pedir(cliente, API.format(paises="all", codigo=codigo), {"mrnev": 1, "per_page": 400}), set(paises))
        pt = recentes.get("PT")
        if not pt or int(pt[0]) < agora.year - 4:
            print(f"  {codigo}: sem valores recentes de Portugal, fica de fora")
            continue
        historia = ler([_pedir(cliente, API.format(paises=";".join(HISTORIA), codigo=codigo), {"per_page": 20000, "date": f"{DESDE}:{agora.year}"})])
        indicadores.append({
            "id": codigo, "nome": nome, "tema": tema, "unidade": unidade, "casas": casas, "polaridade": polaridade,
            "escala": escala, "descricao": descricao, "url": PAGINA.format(codigo=codigo), "ultimos": recentes,
        })
        series[codigo] = historia
    if len(indicadores) < 15:
        raise ValueError(f"Portugal no mundo: só {len(indicadores)} indicadores")
    comum = {
        "fonte": "Banco Mundial, World Development Indicators",
        "licenca": "CC BY 4.0",
        "url": "https://datacatalog.worldbank.org/search/dataset/0037712/world-development-indicators",
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    _gravar(SAIDA_SERIES, {"series": series, **comum})
    _gravar(SAIDA, {"paises": paises, "indicadores": indicadores, **comum})
    print(f"Portugal no mundo: {len(indicadores)} indicadores, {len(paises)} países.")
    return True
