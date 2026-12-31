"""Pessoas em situação de sem-abrigo no continente (indicador pessoas-em-situacao-de-sem-abrigo).

ENIPSSA, a Estratégia Nacional para a Integração das Pessoas em Situação de Sem-Abrigo: o inquérito anual aos 278 concelhos do continente, com a
situação a 31 de dezembro. Não há API: cada ano sai um relatório em PDF, a «Síntese de resultados», quase sempre em dezembro do ano seguinte.
Os relatórios já publicados estão em RELATORIOS; os novos procuram-se na página inicial da ENIPSSA. De cada um lê-se o quadro por região, que só
se aceita se as cinco regiões somarem o total e se, em cada linha, sem teto e sem casa somarem a primeira coluna, e quantos concelhos responderam.

O que o relatório diz em texto corrido (respostas excluídas, concelhos que não contaram toda a gente) está em NOTAS, copiado à mão: ver
catalogo/atualizacoes-manuais.json. Também à mão: SAIDAS, as pessoas que passaram a ter habitação permanente em cada ano (nos relatórios de 2019
a 2021 vem só nos «Quadros», em imagem de gráfico).
Saída: data/temas/sem-abrigo.json. A série do indicador lê este ficheiro (adapters/enipssa.py).
"""

from __future__ import annotations

import html
import io
import json
import re
from email.utils import parsedate_to_datetime
from pathlib import Path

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
SAIDAS: dict[int, int] = {2018: 232, 2019: 350, 2020: 485, 2021: 713, 2022: 717, 2023: 987, 2024: 1345}
# Pessoas em situação de sem-abrigo por mil residentes, calculadas pela ENIPSSA com a população do INE
POR_MIL: dict[int, dict[str, float]] = {2024: {"continente": 1.41, "norte": 0.79, "centro": 1.01, "aml": 1.57, "alentejo": 4.45, "algarve": 2.55}}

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
        "variacao": list(variacao) if variacao else None, "saidas": SAIDAS.get(ano), "porMil": POR_MIL.get(ano),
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


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    if not forcar and recente(SAIDA, 3):
        return False
    guardados = {a["ano"]: a for a in json.loads(SAIDA.read_text(encoding="utf-8"))["anos"]} if SAIDA.exists() and not forcar else {}
    cliente = http or Cliente()
    ligacoes = {**novos(cliente.obter(PAGINA).texto), **RELATORIOS}
    for ano, url in sorted(ligacoes.items()):
        if ano not in guardados:
            r = cliente.obter(url)
            posto = next((v for k, v in r.cabecalhos.items() if k.lower() == "last-modified"), None)  # o dia em que o PDF foi posto no site
            guardados[ano] = {**ler_relatorio(texto_do_pdf(r.conteudo), ano), "publicado": parsedate_to_datetime(posto).date().isoformat() if posto else None, "url": url}
    return guardar(SAIDA, {"fonte": "ENIPSSA, Inquérito de Caracterização das Pessoas em Situação de Sem-Abrigo", "pagina": PAGINA, "concelhos": CONCELHOS,
                           "anos": [guardados[a] for a in sorted(guardados)]}, conferir)
