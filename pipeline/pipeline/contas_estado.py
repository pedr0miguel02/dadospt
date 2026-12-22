"""As contas do Estado por dentro: de onde vem e para onde vai o dinheiro das administrações públicas (Eurostat).

- Despesa por função (COFOG), nos dois níveis, desde 1995: gov_10a_exp.
- Receita por impostos e contribuições (gov_10a_taxag) e as outras receitas (gov_10a_main).
- Os 27 e a média da UE, em percentagem do PIB, no último ano de cada um: para comparar função a função.

Valores do setor das administrações públicas (S13), sem alterações. Saída: data/temas/contas-estado.json.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "contas-estado.json"
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"

FUNCOES = {
    "GF01": "Serviços gerais", "GF02": "Defesa", "GF03": "Segurança e justiça", "GF04": "Economia e transportes", "GF05": "Ambiente",
    "GF06": "Habitação e serviços coletivos", "GF07": "Saúde", "GF08": "Cultura, desporto e religião", "GF09": "Educação", "GF10": "Proteção social",
}
SUB = {
    "GF0101": "Governo, finanças e negócios estrangeiros", "GF0102": "Ajuda externa", "GF0103": "Serviços gerais comuns", "GF0104": "Investigação fundamental",
    "GF0105": "Investigação em serviços gerais", "GF0106": "Outros serviços gerais", "GF0107": "Juros da dívida pública", "GF0108": "Transferências entre níveis da administração",
    "GF0201": "Forças Armadas", "GF0202": "Proteção civil", "GF0203": "Ajuda militar externa", "GF0204": "Investigação em defesa", "GF0205": "Outra despesa de defesa",
    "GF0301": "Polícia", "GF0302": "Bombeiros", "GF0303": "Tribunais", "GF0304": "Prisões", "GF0305": "Investigação em segurança", "GF0306": "Outra despesa de segurança",
    "GF0401": "Economia, comércio e trabalho", "GF0402": "Agricultura, florestas e pescas", "GF0403": "Combustíveis e energia", "GF0404": "Indústria e construção", "GF0405": "Transportes",
    "GF0406": "Comunicações", "GF0407": "Turismo e outros setores", "GF0408": "Investigação económica", "GF0409": "Outra despesa económica",
    "GF0501": "Resíduos", "GF0502": "Águas residuais", "GF0503": "Combate à poluição", "GF0504": "Natureza e paisagem", "GF0505": "Investigação em ambiente", "GF0506": "Outra despesa de ambiente",
    "GF0601": "Habitação", "GF0602": "Desenvolvimento local", "GF0603": "Abastecimento de água", "GF0604": "Iluminação pública", "GF0605": "Investigação em habitação", "GF0606": "Outra despesa de habitação",
    "GF0701": "Medicamentos e material médico", "GF0702": "Consultas e tratamentos fora do hospital", "GF0703": "Hospitais", "GF0704": "Saúde pública", "GF0705": "Investigação em saúde", "GF0706": "Outra despesa de saúde",
    "GF0801": "Desporto e lazer", "GF0802": "Cultura", "GF0803": "Rádio, televisão e edição", "GF0804": "Religião e associações", "GF0805": "Investigação em cultura", "GF0806": "Outra despesa de cultura",
    "GF0901": "Pré-escolar e básico", "GF0902": "Secundário", "GF0903": "Pós-secundário", "GF0904": "Superior", "GF0905": "Ensino sem nível definido", "GF0906": "Apoios à educação", "GF0907": "Investigação em educação", "GF0908": "Outra despesa de educação",
    "GF1001": "Doença e invalidez", "GF1002": "Pensões de velhice", "GF1003": "Pensões de sobrevivência", "GF1004": "Família e crianças", "GF1005": "Desemprego", "GF1006": "Apoio à habitação", "GF1007": "Exclusão social", "GF1008": "Investigação em proteção social", "GF1009": "Outra proteção social",
}
# Impostos e contribuições: as rubricas que se podem somar sem repetições (o resto de cada grupo calcula-se no site e diz-se)
IMPOSTOS = {
    "D211": "IVA", "D212": "Direitos aduaneiros", "D214A": "Impostos especiais de consumo", "D214C": "Imposto do selo e IMT", "D214D": "Imposto sobre veículos", "D214": "Outros impostos sobre produtos (total)",
    "D29": "Outros impostos sobre a produção (IMI das empresas, taxas)", "D51A_C1": "IRS", "D51B_C2": "IRC", "D51": "Impostos sobre o rendimento (total)", "D59": "Outros impostos correntes", "D91": "Impostos de capital",
    "D21": "Impostos sobre os produtos (total)", "D2": "Impostos sobre a produção e a importação (total)", "D5": "Impostos sobre o rendimento e o património (total)", "D61": "Contribuições sociais (total)",
    "D613": "Contribuições das famílias", "D611": "Contribuições dos empregadores", "D2_D5_D91_D61_M_D995": "Carga fiscal",
}
RECEITAS = {"TR": "Receita total", "TE": "Despesa total", "B9": "Saldo", "D4REC": "Juros e dividendos recebidos", "P11_P12_P131": "Taxas, propinas e vendas de serviços", "D7REC": "Transferências correntes recebidas", "D9REC": "Fundos e transferências de capital recebidos", "D2REC": "Impostos sobre a produção e a importação", "D5REC": "Impostos sobre o rendimento e o património", "D61REC": "Contribuições sociais", "D91REC": "Impostos de capital", "D39REC": "Subsídios recebidos"}


def _ler(http: Cliente, dataset: str, **filtros) -> dict[tuple, float]:
    """Uma tabela do Eurostat em {(categorias por ordem das dimensões pedidas…, período): valor}, sem as dimensões fixas."""
    q = [("format", "JSON"), ("lang", "en")]
    for k, v in filtros.items():
        q += [(k, x) for x in (v if isinstance(v, (list, tuple)) else [v])]
    j = json.loads(http.obter(API + dataset + "?" + urlencode(q)).texto)
    ids, tam = j["id"], j["size"]
    livres = [i for i, d in enumerate(ids) if isinstance(filtros.get(d), (list, tuple)) or d == "time" or (d not in filtros and tam[i] > 1)]
    nomes = [{v: k for k, v in j["dimension"][d]["category"]["index"].items()} for d in ids]
    out = {}
    for k, v in j["value"].items():
        n, c = int(k), []
        for i in range(len(ids) - 1, -1, -1):
            n, r = divmod(n, tam[i])
            c.append(r)
        c.reverse()
        if v is not None:
            out[tuple(nomes[i][c[i]] for i in livres)] = v
    return out


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=120)
    cods = ["TOTAL", *FUNCOES, *SUB]
    base = {"sector": "S13", "na_item": "TE", "geo": "PT"}
    eur = _ler(http, "gov_10a_exp", cofog99=cods, unit="MIO_EUR", **base)
    pib = _ler(http, "gov_10a_exp", cofog99=cods, unit="PC_GDP", **base)
    anos = sorted({k[-1] for k in eur if k[0] == "TOTAL"})
    serie = lambda d, c: [d.get((c, a)) for a in anos]  # noqa: E731
    despesa = {c: {"n": FUNCOES.get(c) or SUB.get(c) or "Total", "e": serie(eur, c), "p": serie(pib, c)} for c in cods if any(v is not None for v in serie(eur, c))}
    imp_e = _ler(http, "gov_10a_taxag", na_item=list(IMPOSTOS), sector="S13_S212", unit="MIO_EUR", geo="PT")
    imp_p = _ler(http, "gov_10a_taxag", na_item=list(IMPOSTOS), sector="S13_S212", unit="PC_GDP", geo="PT")
    impostos = {c: {"n": n, "e": serie(imp_e, c), "p": serie(imp_p, c)} for c, n in IMPOSTOS.items() if any(v is not None for v in serie(imp_e, c))}
    rec_e = _ler(http, "gov_10a_main", na_item=list(RECEITAS), sector="S13", unit="MIO_EUR", geo="PT")
    rec_p = _ler(http, "gov_10a_main", na_item=list(RECEITAS), sector="S13", unit="PC_GDP", geo="PT")
    receitas = {c: {"n": n, "e": serie(rec_e, c), "p": serie(rec_p, c)} for c, n in RECEITAS.items() if any(v is not None for v in serie(rec_e, c))}
    paises = _ler(http, "gov_10a_exp", cofog99=["TOTAL", *FUNCOES], unit="PC_GDP", sector="S13", na_item="TE", time=anos[-3:])
    # chave: (função, país, ano), pela ordem das dimensões da tabela
    ue: dict[str, dict[str, float]] = {}
    ano_ue = anos[-1]
    for (cof, geo, ano), v in paises.items():
        if ano == ano_ue and len(geo) == 2 and geo not in ("UK", "CH", "NO", "IS") or (geo == "EU27_2020" and ano == ano_ue):
            ue.setdefault("EU" if geo == "EU27_2020" else geo, {})[cof] = v
    dados = {
        "anos": anos, "despesa": despesa, "impostos": impostos, "receitas": receitas, "paises": {"ano": ano_ue, "valores": ue},
        "fonte": "Eurostat", "urls": {t: f"https://ec.europa.eu/eurostat/databrowser/view/{t}/default/table?lang=en" for t in ("gov_10a_exp", "gov_10a_taxag", "gov_10a_main")},
    }
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if {k: v for k, v in antes.items() if k != "atualizado"} == json.loads(json.dumps(dados)):
        print("Contas do Estado: sem alterações.")
        return False
    if len(anos) < 20 or len(ue) < 25:
        raise ValueError(f"tabelas incompletas: {len(anos)} anos, {len(ue)} países")
    dados["atualizado"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Contas do Estado: {anos[0]}-{anos[-1]}, {len(despesa)} rubricas de despesa, {len(impostos)} de impostos, {len(ue)} países.")
    return True
