"""Pessoas em situação de sem-abrigo no continente (indicador pessoas-em-situacao-de-sem-abrigo).

ENIPSSA, a Estratégia Nacional para a Integração das Pessoas em Situação de Sem-Abrigo: o inquérito anual aos 278 concelhos do continente, com a
situação a 31 de dezembro. Não há API: cada ano sai um relatório em PDF, a «Síntese de resultados», quase sempre em dezembro do ano seguinte.
Os relatórios já publicados estão em RELATORIOS; os novos procuram-se na página inicial da ENIPSSA. De cada um lê-se o quadro por região, que só
se aceita se as cinco regiões somarem o total e se, em cada linha, sem teto e sem casa somarem a primeira coluna, e quantos concelhos responderam.

Do texto do relatório leem-se também a variação nos concelhos comparáveis, as pessoas que passaram a ter habitação permanente e as pessoas por mil
residentes. Nos relatórios em que isso só vem em gráfico ou noutro documento (até 2021), os valores estão em SAIDAS e POR_MIL. À mão ficam as NOTAS:
que concelhos não responderam ou não contaram toda a gente (ver catalogo/atualizacoes-manuais.json).
Saída: data/temas/sem-abrigo.json. A série do indicador lê este ficheiro (adapters/enipssa.py).

Por concelho: a ENIPSSA publica também, em Excel, os «Dados» de cada ano com os 278 concelhos (total, sem teto e sem casa). Os números mais
pequenos vêm tapados («…», dado confidencial) e há concelhos sem valor («x»). Só se aceita o ficheiro se os concelhos com número somarem, em cada
região, um pouco menos do que o relatório diz, na medida dos que estão tapados. A ENIPSSA não costuma pôr estes ficheiros na página inicial: se não
houver ligação, junta-se o endereço a DADOS, à mão. Saída: data/temas/sem-abrigo-concelhos.json.
"""

from __future__ import annotations

import html
import io
import json
import re
from email.utils import parsedate_to_datetime
from pathlib import Path

from .eleicoes.comum import _chave_nome, concelhos_referencia
from .folhas import Livro
from .ine_dados import guardar, recente
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "sem-abrigo.json"
PAGINA = "https://www.enipssa.pt/enipssa"
_D = "https://www.enipssa.pt/documents/10180/"
_SINTESE = "+-+Inqu%C3%A9rito+de+caracteriza%C3%A7%C3%A3o+das+pessoas+em+situa%C3%A7%C3%A3o+de+sem-abrigo/"
RELATORIOS: dict[int, str] = {
    2018: _D + "11876/Inqu%C3%A9rito+de+caracteriza%C3%A7%C3%A3o+das+pessoas+em+situa%C3%A7%C3%A3o+de+sem-abrigo+-+31+dezembro+2018+%E2%80%93+S%C3%ADntese+de+resultados/c982bee2-475e-42e4-9be6-756c09a2ed9f",
    2019: _D + "11746/S%C3%ADntese+de+Resultados+31dez2019/84d79df8-f7a9-4080-9f21-1434ca700ccb",
    2020: _D + "11876/S%C3%ADntese+de+resultados+2020" + _SINTESE + "94f523e8-88c7-4b0e-89c8-f14711feb94d",
    2021: _D + "11876/ENIPSSA+s%C3%ADntese+resultados+31dez2021_v+280722.pdf/983812db-ef1e-4238-96c8-2ef4f472e9f1",
    2022: _D + "11876/S%C3%ADntese+de+resultados+2022" + _SINTESE + "0485efbb-0839-46c3-81cc-43e054bc20a0",
    2023: _D + "11876/S%C3%ADntese+de+resultados+2023" + _SINTESE + "6fef4b31-d76c-4c20-a80a-4e2725956b65",
    2024: _D + "11876/S%C3%ADntese+de+resultados+2024" + _SINTESE + "b9db6b38-3edf-4f8c-bce6-ad02c9a55534",
}
_DADOS = _D + "11876/Inqu%C3%A9rito+de+caracteriza%C3%A7%C3%A3o+das+pessoas+em+situa%C3%A7%C3%A3o+de+sem+abrigo+-+31+dezembro+"
DADOS: dict[int, str] = {
    2018: _DADOS + "2018+-+Dados/c9405752-6eb5-43c4-9156-2090842e3a77",
    2019: _DADOS + "2019+-+Dados/aeab4417-c9b1-4b30-8379-6531275f5b8b",
    2020: _DADOS + "2020+-+Dados/70ca7399-4728-4487-acd1-e9dd9f5baee2",
    2021: _DADOS + "2021+-+Dados.xlsx/12f8f9fb-4c98-4d86-944b-d817acbdaba8",
    2022: _D + "11876/Inqu%C3%A9rito+de+caracteriza%C3%A7%C3%A3o+das+pessoas+em+situa%C3%A7%C3%A3o+de+sem-abrigo+%E2%80%93+31+de+dezembro+2022+%E2%80%93+Dados/5e03395e-b4e7-47b3-a4f5-7cf231405a8e",
    2023: _DADOS + "2023+-+Dados/ecfece17-0e1d-4423-8714-9a5137b369ed",
    2024: _DADOS + "2024+-+Dados/4255db4a-3c5f-4242-a271-3b7305011753",
}
SAIDA_CONCELHOS = SAIDA.with_name("sem-abrigo-concelhos.json")
TAPADO, SEM_VALOR = -1, -2  # «…» (dado confidencial) e «x» (valor não disponível)
CONCELHOS = 278
REGIOES = ("norte", "centro", "aml", "alentejo", "algarve")
# Os concelhos sem resposta ou com a contagem incompleta, como cada relatório os descreve; `excluidas`: respostas que a ENIPSSA não contou
NOTAS: dict[int, dict] = {
    2018: {"texto": "Sem resposta de sete concelhos: Sintra, Felgueiras, Montalegre, Paços de Ferreira, Sabrosa, Santa Marta de Penaguião e Tabuaço."},
    2019: {"texto": "Sem resposta de 24 concelhos, entre eles Setúbal, Seixal, Santa Maria da Feira, Moita e Olhão."},
    2020: {"texto": "Sem resposta de Cantanhede, Santiago do Cacém e Sesimbra."},
    2021: {"texto": "Sem resposta de Sesimbra."},
    2022: {"excluidas": 4, "texto": "Responderam todos, mas a ENIPSSA não contou as respostas de Estremoz (400 pessoas), Faro (113), Olhão (86) e Portimão (119), por não seguirem o conceito oficial."},
    2023: {"texto": "Sem resposta de Santa Comba Dão. Os valores de Estremoz (0), Faro (127) e Portimão (83) não incluem todas as pessoas abrangidas pelo conceito oficial."},
    2024: {"texto": "Responderam todos. Os valores de Faro (111), Albufeira (108) e Portimão (163) não incluem todas as pessoas abrangidas pelo conceito oficial."},
}
# A variação nos concelhos com resposta nos dois anos (total, sem teto, sem casa), em percentagem. No relatório de 2019 vem sem os valores
VARIACAO: dict[int, tuple[int, int, int]] = {2019: (21, 20, 22)}
# Pessoas que passaram a ter habitação permanente: 2018 no relatório; 2019 a 2021 nos «Quadros» de cada ano
SAIDAS: dict[int, int] = {2018: 232, 2019: 350, 2020: 485, 2021: 713}
# Pessoas em situação de sem-abrigo por mil residentes, calculadas pela ENIPSSA com a população do INE. Em 2020 e 2021 vêm num gráfico
POR_MIL: dict[int, dict[str, float]] = {
    2020: {"continente": 0.84, "norte": 0.45, "centro": 0.31, "aml": 1.67, "alentejo": 0.74, "algarve": 1.39},
    2021: {"continente": 0.97, "norte": 0.56, "centro": 0.54, "aml": 1.57, "alentejo": 1.74, "algarve": 1.45},
}

_NUMERO = re.compile(r"(?<![\d,.])\d{1,3}(?:[ .]\d{3})+(?![\d,])|(?<![\d,.])\d+(?![\d,])")
_COM_SINAL = re.compile(r"(?:[-–−] ?)?(?<![\d,.])\d+(?![\d,])")


def texto_do_pdf(conteudo: bytes) -> str:
    from pypdf import PdfReader

    return "\n".join(p.extract_text(extraction_mode="layout") for p in PdfReader(io.BytesIO(conteudo)).pages)


def ler_quadro(texto: str) -> list[list[int]]:
    """As seis linhas do quadro por região (Norte, Centro, Lisboa, Alentejo, Algarve e total): [total, sem teto, sem casa]."""
    linhas: list[list[int]] = []
    for linha in texto.splitlines():
        v = [int(re.sub(r"[ .]", "", x)) for x in _NUMERO.findall(linha)]
        # As linhas das percentagens também somam: 100 = 60 + 40
        certo = next((v[i:i + 3] for i in range(len(v) - 2) if v[i] not in (0, 100) and v[i] == v[i + 1] + v[i + 2]), None)
        if certo:
            linhas.append(certo)
    for i in range(len(linhas) - 5):
        seis = linhas[i:i + 6]
        if all(sum(r[k] for r in seis[:5]) == seis[5][k] for k in range(3)):
            return seis
    raise ValueError("sem-abrigo: não encontrei no relatório o quadro por região com as contas certas")


def ler_variacao(texto: str, total: int) -> list[int] | None:
    """A variação no continente, contando só os concelhos com resposta nos dois anos: [total, sem teto, sem casa], em percentagem.

    A linha do quadro tem, para cada um dos três, o valor do ano anterior, o deste ano e a variação. Há um quadro igual só com as mulheres: o
    certo é aquele em que o valor deste ano fica perto do total do inquérito."""
    for linha in texto.splitlines():
        if "TOTAL" not in linha:
            continue
        v = [int(re.sub(r"[–−-] ?", "-", x)) for x in _COM_SINAL.findall(linha)]
        if len(v) != 9:
            continue
        antes, agora, var = v[0::3], v[1::3], v[2::3]
        if antes[0] == antes[1] + antes[2] and agora[0] == agora[1] + agora[2] and 0.9 * total <= agora[0] <= total and all(
                abs(x - 100 * (n / a - 1)) < 1 for a, n, x in zip(antes, agora, var, strict=True)):
            return var
    return None


def ler_saidas(texto: str, ano: int) -> int | None:
    """As pessoas que nesse ano deixaram a situação de sem-abrigo e obtiveram uma habitação permanente."""
    m = re.search(rf"em {ano}, (\d[\d .]*?) pessoas(?: - [^-]*? -)? deixaram a situação de sem-abrigo e obtiveram uma habitação permanente", re.sub(r" -(?=\w)", "-", " ".join(texto.split())))
    return int(re.sub(r"\D", "", m[1])) if m else None


def ler_por_mil(texto: str, quadro: list[list[int]]) -> dict[str, float] | None:
    """As pessoas por mil residentes no continente e em cada região, do parágrafo que compara com a população do INE.

    O texto diz primeiro as três regiões com mais e depois as duas com menos, pela ordem dos valores. Só se aceita se a população que resulta de
    cada valor for a de uma região portuguesa: assim, uma troca de regiões não passa."""
    t = " ".join(re.sub(r"Área Metropolitana de Lisboa(?: \(AML\))?", "AML", " ".join(texto.split())).split())
    m = re.search(r"por 1 ?000 residentes é de (\d,\d+) ?‰?\. ?(.{40,900}?) por 1 ?000 residentes", t)
    if not m:
        return None
    nomes = [n.lower() for n in re.findall(r"\b(Norte|Centro|AML|Alentejo|Algarve)\b", m[2])]
    valores = [float(v.replace(",", ".")) for v in re.findall(r"(?<!\d)\d,\d+", m[2])]
    if sorted(nomes) != sorted(REGIOES) or len(valores) != 5:
        return None
    por = {"continente": float(m[1].replace(",", ".")), **dict(zip(nomes, valores, strict=True))}
    return {k: por[k] for k in ("continente", *REGIOES)} if populacoes_certas(por, quadro) else None


# A população de cada região em 2021 (Censos), em milhares: uma medida larga, só para conferir a que região pertence cada valor
_POPULACAO = {"norte": 3587, "centro": 2227, "aml": 2871, "alentejo": 705, "algarve": 467, "continente": 9857}


def populacoes_certas(por: dict[str, float], quadro: list[list[int]]) -> bool:
    totais = dict(zip((*REGIOES, "continente"), (x[0] for x in quadro), strict=True))
    return all(0.93 < totais[k] / v / _POPULACAO[k] < 1.12 for k, v in por.items())


def ler_relatorio(texto: str, ano: int) -> dict:
    if not re.search(rf"31[ .]+(?:de )?dez(?:embro)?(?:[ .]+de)?[ .]*{ano}", texto, re.I):
        raise ValueError(f"sem-abrigo: o relatório não é o de {ano}")
    q = ler_quadro(texto)
    m = re.search(r"obtido\s+(\d+)\s+respostas", texto)
    if not m:
        raise ValueError(f"sem-abrigo {ano}: não encontrei quantos concelhos responderam")
    variacao = ler_variacao(texto, q[5][0]) or VARIACAO.get(ano)
    nota = NOTAS.get(ano, {})
    return {
        "ano": ano, "total": q[5][0], "semTeto": q[5][1], "semCasa": q[5][2],
        "respostas": int(m[1]), "contadas": int(m[1]) - nota.get("excluidas", 0), "nota": nota.get("texto"),
        "variacao": list(variacao) if variacao else None, "saidas": ler_saidas(texto, ano) or SAIDAS.get(ano), "porMil": ler_por_mil(texto, q) or POR_MIL.get(ano),
        "regioes": dict(zip(REGIOES, q[:5], strict=True)),
    }


def novos(pagina: str) -> dict[int, str]:
    """As sínteses de resultados com ligação na página inicial da ENIPSSA: ano → endereço."""
    achados: dict[int, str] = {}
    for destino, rotulo in re.findall(r'<a\b[^>]*?href="([^"]+)"[^>]*>(.*?)</a>', pagina, re.S):
        nome = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", rotulo)).split())
        m = re.match(r"S[ií]ntese de resultados (20\d\d)\b", nome, re.I)
        url = re.sub(r"^(?:https?://www\.enipssa\.pt)?/", "https://www.enipssa.pt/", html.unescape(destino))
        if m and url.startswith(_D):
            achados[int(m[1])] = url
    return achados


def conferir(d: dict) -> None:
    anos = [a["ano"] for a in d["anos"]]
    if anos != list(range(2018, anos[-1] + 1)) or len(anos) < 7:
        raise ValueError(f"sem-abrigo: faltam anos ({anos})")
    for a in d["anos"]:
        if a["total"] != a["semTeto"] + a["semCasa"] or not 3_000 < a["total"] < 60_000 or not 200 <= a["contadas"] <= a["respostas"] <= CONCELHOS:
            raise ValueError(f"sem-abrigo {a['ano']}: valores fora do esperado")


def ler_concelhos(conteudo: bytes, ano: int, regioes: dict[str, list[int]]) -> dict[str, list[int]]:
    """Os 278 concelhos do Excel de um ano: código → [total, sem teto, sem casa], conferidos com os totais do relatório."""
    livro = Livro(conteudo)
    folha = next((f for f in livro.folhas if f == f"{ano}_Concelhos"), None)
    if not folha:
        raise ValueError(f"sem-abrigo {ano}: o ficheiro não tem a folha dos concelhos")
    codigos: dict[str, list[str]] = {}
    for c, n in concelhos_referencia().items():
        if c[0] not in "34":  # só o continente
            codigos.setdefault(_chave_nome(n), []).append(c)
    regiao = {"NORTE": "norte", "CENTRO": "centro", "AML": "aml", "AREA METROPOLITANA DE LISBOA": "aml", "ALENTEJO": "alentejo", "ALGARVE": "algarve"}

    def valor(x: object) -> int:
        if isinstance(x, float) and x == int(x) and x >= 0:
            return int(x)
        t = str(x or "").strip().lower()
        if t in ("…", "..."):
            return TAPADO
        if t == "x":
            return SEM_VALOR
        raise ValueError(f"sem-abrigo {ano}: valor inesperado {x!r}")

    saida: dict[str, list[int]] = {}
    somas = {r: [[0, 0] for _ in range(3)] for r in REGIOES}
    for linha in livro.linhas(folha):
        if len(linha) < 5 or not linha[1] or str(linha[1]).strip() == "Concelho":
            continue
        c, v = codigos.get(_chave_nome(str(linha[1]))), [valor(x) for x in linha[2:5]]
        if not c or len(c) != 1 or c[0] in saida:
            raise ValueError(f"sem-abrigo {ano}: concelho desconhecido ou repetido: {linha[1]!r}")
        if min(v) >= 0 and v[0] != v[1] + v[2]:
            raise ValueError(f"sem-abrigo {ano}: em {linha[1]}, sem teto e sem casa não somam o total")
        chave = _chave_nome(str(linha[0])).upper()
        r = somas["aml" if chave.replace(" ", "") == "AREAMETROPOLITANADELISBOA" else regiao[chave]]
        for i, x in enumerate(v):
            r[i][0] += max(0, x)
            r[i][1] += x == TAPADO
        saida[c[0]] = v
    if len(saida) != CONCELHOS:
        raise ValueError(f"sem-abrigo {ano}: {len(saida)} concelhos em vez de {CONCELHOS}")
    for nome, tres in somas.items():
        for i, (soma, tapados) in enumerate(tres):
            falta = regioes[nome][i] - soma
            # Nos totais só se tapam números pequenos; sem teto ou sem casa pode tapar-se um número grande, para não se descobrir o outro
            if falta < tapados or (i == 0 and falta > 9 * tapados) or (not tapados and falta):
                raise ValueError(f"sem-abrigo {ano}: os concelhos de {nome} não batem certo com o relatório (faltam {falta}, com {tapados} tapados)")
    return saida


def novos_dados(pagina: str) -> dict[int, str]:
    """Os ficheiros «Dados» com ligação na página inicial da ENIPSSA: ano → endereço."""
    achados: dict[int, str] = {}
    for destino in re.findall(r'href="([^"]+)"', pagina):
        url = re.sub(r"^(?:https?://www\.enipssa\.pt)?/", "https://www.enipssa.pt/", html.unescape(destino))
        m = re.search(r"dezembro\+(20\d\d)\+(?:-|%E2%80%93)\+Dados", url)
        if m and url.startswith(_D):
            achados[int(m[1])] = url
    return achados


def recolher_concelhos(anos: list[dict], cliente: Cliente, pagina: str, forcar: bool = False) -> bool:
    velho = json.loads(SAIDA_CONCELHOS.read_text(encoding="utf-8")) if SAIDA_CONCELHOS.exists() and not forcar else {"anos": [], "concelhos": {}}
    ja = {a: {c: v[i] for c, v in velho["concelhos"].items()} for i, a in enumerate(velho["anos"])}
    regioes = {a["ano"]: a["regioes"] for a in anos}
    ligacoes = {**novos_dados(pagina), **{int(a): u for a, u in velho.get("ficheiros", {}).items()}, **DADOS}
    for ano, url in sorted(ligacoes.items()):
        if ano not in ja and ano in regioes:
            ja[ano] = ler_concelhos(cliente.obter(url).conteudo, ano, regioes[ano])
    com = sorted(ja)
    return guardar(SAIDA_CONCELHOS, {"fonte": "ENIPSSA, Inquérito de Caracterização das Pessoas em Situação de Sem-Abrigo (Dados)", "ficheiros": {str(a): ligacoes[a] for a in com}, "anos": com,
                                     "concelhos": {c: [ja[a][c] for a in com] for c in sorted(ja[com[-1]])}}, conferir_concelhos)


def conferir_concelhos(d: dict) -> None:
    if d["anos"] != list(range(2018, d["anos"][-1] + 1)) or len(d["concelhos"]) != CONCELHOS or any(len(v) != len(d["anos"]) for v in d["concelhos"].values()):
        raise ValueError("sem-abrigo: faltam concelhos ou anos no ficheiro dos concelhos")


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    if not forcar and recente(SAIDA, 3) and SAIDA_CONCELHOS.exists():
        return False
    guardados = {a["ano"]: a for a in json.loads(SAIDA.read_text(encoding="utf-8"))["anos"]} if SAIDA.exists() and not forcar else {}
    cliente = http or Cliente()
    pagina = cliente.obter(PAGINA).texto
    ligacoes = {**novos(pagina), **RELATORIOS}
    for ano, url in sorted(ligacoes.items()):
        if ano not in guardados:
            r = cliente.obter(url)
            posto = next((v for k, v in r.cabecalhos.items() if k.lower() == "last-modified"), None)  # o dia em que o PDF foi posto no site
            guardados[ano] = {**ler_relatorio(texto_do_pdf(r.conteudo), ano), "publicado": parsedate_to_datetime(posto).date().isoformat() if posto else None, "url": url}
    mudou = guardar(SAIDA, {"fonte": "ENIPSSA, Inquérito de Caracterização das Pessoas em Situação de Sem-Abrigo", "pagina": PAGINA, "concelhos": CONCELHOS,
                            "anos": [guardados[a] for a in sorted(guardados)]}, conferir)
    return recolher_concelhos([guardados[a] for a in sorted(guardados)], cliente, pagina, forcar) or mudou
