"""Portugal no mundo: indicadores do Banco Mundial (World Development Indicators, CC BY 4.0).

Os mesmos indicadores para Portugal e um conjunto de países de fora da União Europeia (os de língua
portuguesa, as grandes economias e alguns vizinhos), com a média da União Europeia como referência.
Todos os valores vêm do Banco Mundial, também os de Portugal, para que os países se comparem com o
mesmo método. Os valores ficam como publicados; um indicador cujo último valor de Portugal tenha
mais de quatro anos não entra.

Lê-se no máximo uma vez por dia (o Banco Mundial atualiza os indicadores poucas vezes por ano).

Saída: data/paises/mundo.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "paises" / "mundo.json"
API = "https://api.worldbank.org/v2/country/{paises}/indicator/{codigo}"
PAGINA = "https://data.worldbank.org/indicator/{codigo}"
DESDE = 1990
HORAS = 2

# ISO 3 (pedido) → ISO 2 (resposta do Banco Mundial; "EU" é a União Europeia)
PAISES = [
    "PRT", "EUU",
    "AGO", "BRA", "CPV", "GNB", "MOZ", "STP", "TLS",
    "USA", "CAN", "MEX", "ARG", "CHL",
    "JPN", "CHN", "IND", "KOR", "AUS",
    "GBR", "CHE", "NOR", "TUR", "MAR", "ZAF",
]

# código, nome, unidade, casas, polaridade (mais_melhor / menos_melhor / neutra), descrição
INDICADORES = [
    ("NY.GDP.PCAP.PP.CD", "PIB por habitante", "dólares internacionais", 0, "mais_melhor",
     "O produto interno bruto a dividir pela população, em paridades de poder de compra: dólares internacionais que compram o mesmo em todos os países, o que permite comparar o nível de vida."),
    ("NY.GDP.MKTP.KD.ZG", "Crescimento do PIB", "%", 1, "mais_melhor",
     "A variação do produto interno bruto em volume (sem o efeito dos preços) face ao ano anterior."),
    ("FP.CPI.TOTL.ZG", "Inflação", "%", 1, "menos_melhor",
     "A variação média anual dos preços no consumidor."),
    ("SL.UEM.TOTL.NE.ZS", "Taxa de desemprego", "%", 1, "menos_melhor",
     "Os desempregados em percentagem da população ativa, como cada país a mede nas suas estatísticas oficiais."),
    ("SP.DYN.LE00.IN", "Esperança de vida à nascença", "anos", 1, "mais_melhor",
     "Os anos que um recém-nascido viveria, em média, com a mortalidade de cada idade nesse ano."),
    ("SP.POP.TOTL", "População", "habitantes", 0, "neutra",
     "Os habitantes a meio do ano."),
    ("SP.POP.65UP.TO.ZS", "População com 65 ou mais anos", "% da população", 1, "neutra",
     "As pessoas com 65 ou mais anos em percentagem da população."),
    ("SP.DYN.TFRT.IN", "Filhos por mulher", "filhos", 2, "neutra",
     "O número médio de filhos que uma mulher teria ao longo da vida, com a fecundidade de cada idade nesse ano."),
    ("SP.URB.TOTL.IN.ZS", "População urbana", "% da população", 1, "neutra",
     "As pessoas que vivem em áreas urbanas, como cada país as define, em percentagem da população."),
    ("SH.XPD.CHEX.GD.ZS", "Despesa em saúde", "% do PIB", 1, "neutra",
     "A despesa corrente em saúde, pública e privada, em percentagem do PIB."),
    ("SE.XPD.TOTL.GD.ZS", "Despesa pública em educação", "% do PIB", 1, "neutra",
     "A despesa das administrações públicas em educação, em percentagem do PIB."),
    ("IT.NET.USER.ZS", "Pessoas que usam a internet", "% da população", 1, "mais_melhor",
     "As pessoas que usaram a internet nos últimos três meses, em percentagem da população."),
    ("EN.GHG.CO2.PC.CE.AR5", "Emissões de CO2 por habitante", "toneladas", 2, "menos_melhor",
     "O dióxido de carbono emitido por pessoa, sem as emissões e remoções do uso do solo e das florestas."),
    ("NE.EXP.GNFS.ZS", "Exportações de bens e serviços", "% do PIB", 1, "neutra",
     "O valor das exportações de bens e serviços em percentagem do PIB."),
    ("BX.TRF.PWKR.DT.GD.ZS", "Remessas recebidas", "% do PIB", 2, "neutra",
     "O dinheiro que os emigrantes e os trabalhadores no estrangeiro enviam para o país, em percentagem do PIB."),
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


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    agora = datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("atualizado"):
        lido = datetime.strptime(antigo["atualizado"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        if agora - lido < timedelta(hours=HORAS):
            print(f"Portugal no mundo: lido há menos de {HORAS} horas.")
            return False
    cliente = cliente or Cliente(tempo_limite=90)
    nomes: dict[str, str] = {}
    indicadores = []
    for codigo, nome, unidade, casas, polaridade, descricao in INDICADORES:
        url = API.format(paises=";".join(PAISES), codigo=codigo)
        resposta = json.loads(cliente.obter(url, params={"format": "json", "per_page": 20000, "date": f"{DESDE}:{agora.year}"}).texto)
        if not isinstance(resposta, list) or len(resposta) < 2:
            print(f"  {codigo}: sem dados")
            continue
        meta, linhas = resposta[0], resposta[1] or []
        if int(meta.get("pages") or 1) > 1:
            raise ValueError(f"{codigo}: resposta em várias páginas")
        for r in linhas:
            iso = ((r.get("country") or {}).get("id") or "").strip()
            if iso:
                nomes[iso] = (r.get("country") or {}).get("value") or iso
        valores = ler([linhas])
        pt = valores.get("PT") or {}
        if not pt or int(max(pt)) < agora.year - 4:
            print(f"  {codigo}: sem valores recentes de Portugal, fica de fora")
            continue
        indicadores.append({
            "id": codigo, "nome": nome, "unidade": unidade, "casas": casas, "polaridade": polaridade,
            "descricao": descricao, "url": PAGINA.format(codigo=codigo), "valores": valores,
        })
    if len(indicadores) < 8:
        raise ValueError(f"Portugal no mundo: só {len(indicadores)} indicadores")
    _gravar(SAIDA, {
        "paises": nomes,
        "indicadores": indicadores,
        "fonte": "Banco Mundial, World Development Indicators",
        "licenca": "CC BY 4.0",
        "url": "https://datacatalog.worldbank.org/search/dataset/0037712/world-development-indicators",
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Portugal no mundo: {len(indicadores)} indicadores, {len(nomes)} países.")
    return True
