"""A água nas albufeiras de Portugal continental, do boletim semanal da Agência Portuguesa do Ambiente.

Todas as semanas (à segunda-feira) a APA publica o Boletim semanal de albufeiras, em PDF, com os dados
do Sistema Nacional de Informação de Recursos Hídricos (SNIRH). Da primeira página lê-se:

- o volume armazenado e a capacidade total das albufeiras monitorizadas (hm³) e a percentagem;
- a variação face ao boletim anterior (hm³ e %);
- quantas albufeiras estão em cada classe de armazenamento (0-20 %, 21-40 %, ..., 81-100 %) e
  quantas tinham dados;
- para cada uma das 15 bacias hidrográficas, a percentagem armazenada e a média de armazenamento
  do mesmo mês desde 1990/91 (o mapa da primeira página).

Os valores entram tal como publicados. Cada leitura junta os boletins novos aos que já cá estavam
(a página de cada ano hidrológico lista os PDF, mas às vezes falta algum: as segundas-feiras sem
ligação experimentam-se pelo endereço habitual). Se a primeira página mudar de forma e a leitura
não bater certo com as verificações, o boletim fica de fora e a recolha avisa.

Fonte: Agência Portuguesa do Ambiente, SNIRH. Os boletins não indicam uma licença própria e são
reutilizados com indicação da fonte, ao abrigo do regime de acesso e reutilização da informação do
setor público (Lei n.º 26/2016).

Saída: data/meteorologia/albufeiras.json.
"""

from __future__ import annotations

import io
import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "meteorologia" / "albufeiras.json"
BASE = "https://apambiente.pt"
PAGINA = f"{BASE}/agua/boletim-de-armazenamento-de-albufeiras"
PASTA = f"{BASE}/sites/default/files/_SNIAMB_Agua/DRH/MonitorizacaoAvaliacao/BoletimAlbufeiras"
# Boletins lidos numa recolha, no máximo (os PDF têm uns 4 MB)
MAXIMO_POR_RECOLHA = 8
# Desde quando se guardam boletins (o início do ano hidrológico de 2025/26)
INICIO = date(2025, 10, 1)

# As bacias do mapa da primeira página, de norte para sul: id, nome no boletim, nome no site
BACIAS = [
    ("lima", "Lima", "Lima"),
    ("cavado", "Cávado", "Cávado e ribeiras costeiras"),
    ("ave", "Ave", "Ave"),
    ("douro", "Douro", "Douro"),
    ("vouga", "Vouga", "Vouga"),
    ("mondego", "Mondego", "Mondego"),
    ("oeste", "Oeste", "Ribeiras do Oeste"),
    ("tejo", "Tejo", "Tejo"),
    ("sado", "Sado", "Sado"),
    ("alentejo", "Alentejo", "Ribeiras do Alentejo"),
    ("mira", "Mira", "Mira"),
    ("guadiana", "Guadiana", "Guadiana"),
    ("arade", "Arade", "Arade"),
    ("barlavento", "Barlavento", "Ribeiras do Barlavento"),
    ("sotavento", "Sotavento", "Ribeiras do Sotavento"),
]
CLASSES = ["0-20", "21-40", "41-50", "51-60", "61-80", "81-100"]
MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro",
                "outubro", "novembro", "dezembro"]
RE_PDF = re.compile(r'href="([^"]*BoletimAlbufeiras/[^"]*?/(\d{8})\.pdf)"', re.I)
RE_ANO = re.compile(r'href="((?:https://apambiente\.pt)?/agua/ano-hidrologico-[^"#]+)', re.I)


class BoletimInvalido(ValueError):
    """A primeira página não tem a forma esperada."""


def _num(s: str) -> float:
    return float(s.replace(" ", "").replace(" ", "").replace(".", "").replace(",", "."))


def ano_hidrologico(d: date) -> str:
    """O ano hidrológico começa a 1 de outubro: 2026-12-07 → "2026_2027"."""
    a = d.year if d.month >= 10 else d.year - 1
    return f"{a}_{a + 1}"


def enderecos_provaveis(d: date) -> list[str]:
    """Onde costuma estar o PDF de um dia (a pasta do mês ora tem maiúscula, ora não)."""
    mes = MESES[d.month - 1]
    pastas = [f"{mes.capitalize()}{d.year}", f"{mes}{d.year}"]
    return [f"{PASTA}/{ano_hidrologico(d)}/{p}/{d:%Y%m%d}.pdf" for p in pastas]


def ligacoes(pagina: str) -> dict[str, str]:
    """{AAAAMMDD: endereço} dos PDF de uma página."""
    out = {}
    for href, dia in RE_PDF.findall(pagina):
        out[dia] = href if href.startswith("http") else BASE + href
    return out


def paginas_dos_anos(pagina: str) -> list[str]:
    vistos: list[str] = []
    for href in RE_ANO.findall(pagina):
        url = href if href.startswith("http") else BASE + href
        if url not in vistos:
            vistos.append(url)
    return vistos


def palavras_da_capa(pdf: bytes) -> list[dict]:
    """As palavras da primeira página, com a posição (em pontos, a contar de cima) e a altura das letras."""
    from pdfminer.high_level import extract_pages
    from pdfminer.layout import LAParams, LTChar, LTTextContainer, LTTextLine

    paginas = extract_pages(io.BytesIO(pdf), page_numbers=[0], laparams=LAParams())
    pagina = next(iter(paginas), None)
    if pagina is None:
        return []
    altura_pagina = pagina.height
    out: list[dict] = []

    def linhas(objeto):
        if isinstance(objeto, LTTextLine):
            yield objeto
        elif isinstance(objeto, LTTextContainer) or hasattr(objeto, "__iter__"):
            for filho in objeto:
                yield from linhas(filho)

    for linha in linhas(pagina):
        atual: list[LTChar] = []
        for c in list(linha) + [None]:
            if isinstance(c, LTChar) and c.get_text().strip():
                atual.append(c)
                continue
            if atual:
                out.append({
                    "texto": "".join(x.get_text() for x in atual),
                    "x0": atual[0].x0, "x1": atual[-1].x1,
                    "topo": altura_pagina - max(x.y1 for x in atual),
                    "altura": max(x.size for x in atual),
                })
                atual = []
    return out


def ler_capa(palavras: list[dict], dia: date) -> dict:
    """Os números da primeira página a partir das palavras e das suas posições."""
    texto = " ".join(p["texto"] for p in palavras)
    texto = re.sub(r"\s+", " ", texto)

    # Data no título: "Disponibilidades hídricas a 7 de dezembro de 2026"
    m = re.search(r"Disponibilidades h[íi]dricas a (\d{1,2}) de (\w+) de (\d{4})", texto)
    if not m or m.group(2).lower() not in MESES_LONGOS:
        raise BoletimInvalido("sem a data no título")
    data_titulo = date(int(m.group(3)), MESES_LONGOS.index(m.group(2).lower()) + 1, int(m.group(1)))
    if abs((data_titulo - dia).days) > 3:
        raise BoletimInvalido(f"a data do título ({data_titulo}) não é a do ficheiro ({dia})")

    m_vol = re.search(r"Volume a \d{1,2} (?:de )?\w+: ([\d ]+(?:,\d+)?) hm³", texto)
    m_cap = re.search(r"Capacidade total: ([\d ]+(?:,\d+)?) hm³", texto)
    if not m_vol or not m_cap:
        raise BoletimInvalido("sem o volume ou a capacidade")
    volume, capacidade = _num(m_vol.group(1)), _num(m_cap.group(1))

    # A percentagem total: a palavra "NN%" maior da página
    grandes = [p for p in palavras if re.fullmatch(r"\d{1,3}%", p["texto"])]
    if not grandes:
        raise BoletimInvalido("sem a percentagem total")
    pct = float(max(grandes, key=lambda p: p["altura"])["texto"].rstrip("%"))
    if abs(pct - 100 * volume / capacidade) > 1.5:
        raise BoletimInvalido(f"a percentagem ({pct}) não confere com o volume e a capacidade")

    variacao_hm3 = None
    m_var = re.search(r"(Descida|Subida|Aumento|Diminuição) de ([\d ]+(?:,\d+)?) hm³", texto)
    if m_var:
        variacao_hm3 = _num(m_var.group(2)) * (-1 if m_var.group(1) in ("Descida", "Diminuição") else 1)
    variacao_pct = None
    var_pct = [p for p in palavras if re.fullmatch(r"[-+−]?\d+,\d+%", p["texto"]) and p["altura"] > 12]
    if var_pct:
        variacao_pct = _num(var_pct[0]["texto"].rstrip("%").replace("−", "-"))

    # Classes: os seis números grandes na linha logo acima das etiquetas 0-20%, 21-40%, ...
    etiquetas = {p["texto"].rstrip("%"): p for p in palavras if p["texto"].rstrip("%") in CLASSES and p["texto"].endswith("%")}
    classes: dict[str, int] | None = None
    if len(etiquetas) == len(CLASSES):
        classes = {}
        for c in CLASSES:
            e = etiquetas[c]
            meio = (e["x0"] + e["x1"]) / 2
            cand = [p for p in palavras if re.fullmatch(r"\d{1,2}", p["texto"]) and p["altura"] > 14
                    and 0 < e["topo"] - p["topo"] < 40 and abs((p["x0"] + p["x1"]) / 2 - meio) < 30]
            if not cand:
                classes = None
                break
            classes[c] = int(min(cand, key=lambda p: e["topo"] - p["topo"])["texto"])
    com_dados = monitorizadas = None
    if classes:
        com_dados = sum(classes.values())
        # "75 em 80": as albufeiras com dados em todas as monitorizadas (dois números grandes, lado a lado)
        numeros = [p for p in palavras if re.fullmatch(r"\d{2,3}", p["texto"])]
        for p in numeros:
            if int(p["texto"]) != com_dados or p["altura"] < 12:
                continue
            vizinhos = [q for q in numeros if q is not p and abs(q["topo"] - p["topo"]) < 25
                        and 0 < q["x0"] - p["x0"] < 70 and int(q["texto"]) >= com_dados]
            if vizinhos:
                monitorizadas = int(min(vizinhos, key=lambda q: q["x0"] - p["x0"])["texto"])
                break

    # Bacias: o nome no mapa e, logo abaixo, a percentagem atual e a média do mês
    bacias: dict[str, dict] = {}
    for ident, nome, _ in BACIAS:
        rotulos = [p for p in palavras if p["texto"] == nome and p["x0"] < 300]
        if not rotulos:
            raise BoletimInvalido(f"sem a bacia {nome} no mapa")
        r = rotulos[0]
        meio = (r["x0"] + r["x1"]) / 2
        # Sem dados nessa semana, o boletim põe um traço no lugar do valor
        nums = sorted(
            (p for p in palavras if re.fullmatch(r"\d{1,3},\d|[-–]|n/d", p["texto"])
             and 0 < p["topo"] - r["topo"] < 30 and abs((p["x0"] + p["x1"]) / 2 - meio) < 22),
            key=lambda p: p["topo"],
        )
        if len(nums) < 2:
            raise BoletimInvalido(f"sem os valores da bacia {nome}")
        valores = [_num(n["texto"]) if re.fullmatch(r"\d{1,3},\d", n["texto"]) else None for n in nums[:2]]
        atual, media = valores
        if media is None or any(v is not None and not 0 <= v <= 100 for v in valores):
            raise BoletimInvalido(f"valores fora do intervalo na bacia {nome}")
        bacias[ident] = {"atual": atual, "media": media}

    return {
        "data": dia.isoformat(),
        "volume_hm3": volume,
        "capacidade_hm3": capacidade,
        "percentagem": pct,
        "variacao_hm3": variacao_hm3,
        "variacao_pct": variacao_pct,
        "classes": classes,
        "albufeiras_com_dados": com_dados,
        "albufeiras_monitorizadas": monitorizadas,
        "bacias": bacias,
    }


def _segundas(desde: date, ate: date) -> list[date]:
    d = desde + timedelta(days=(7 - desde.weekday()) % 7)
    out = []
    while d <= ate:
        out.append(d)
        d += timedelta(days=7)
    return out


def recolher(forcar: bool = False, cliente: Cliente | None = None, hoje: date | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=90)
    hoje = hoje or datetime.now(timezone.utc).date()
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    boletins = {b["data"]: b for b in antigo.get("boletins", [])}
    recusados: dict[str, str] = dict(antigo.get("recusados", {}))

    principal = cliente.obter(PAGINA).texto
    conhecidos: dict[str, str] = {}
    for url in paginas_dos_anos(principal):
        try:
            conhecidos.update(ligacoes(cliente.obter(url).texto))
        except PedidoInvalido:
            continue

    # O que falta, do mais recente para o mais antigo
    em_falta: list[tuple[date, list[str]]] = []
    for dia_s, url in conhecidos.items():
        dia = datetime.strptime(dia_s, "%Y%m%d").date()
        if dia >= INICIO and (forcar or dia.isoformat() not in boletins):
            em_falta.append((dia, [url]))
    ja = {d for d, _ in em_falta} | {date.fromisoformat(d) for d in boletins}
    ultimo = max(ja) if ja else INICIO
    for dia in _segundas(max(INICIO, ultimo + timedelta(days=1)), hoje):
        if dia not in ja and f"{dia:%Y%m%d}" not in conhecidos:
            em_falta.append((dia, enderecos_provaveis(dia)))
    em_falta.sort(key=lambda t: t[0], reverse=True)

    novos = 0
    for dia, urls in em_falta[:MAXIMO_POR_RECOLHA]:
        pdf = origem = None
        for url in urls:
            try:
                r = cliente.obter(url)
            except PedidoInvalido:
                continue
            if r.conteudo[:4] == b"%PDF":
                pdf, origem = r.conteudo, url
                break
        if pdf is None:
            continue
        try:
            b = ler_capa(palavras_da_capa(pdf), dia)
        except BoletimInvalido as e:
            # A Agência pode ter posto outro ficheiro no endereço do boletim: avisa-se uma vez, e nas recolhas seguintes só se escreve no registo.
            repetido = recusados.get(dia.isoformat()) == str(e)
            print(f"{'' if repetido else '::warning::'}Albufeiras: o boletim de {dia} ficou de fora ({e}).")
            recusados[dia.isoformat()] = str(e)
            continue
        recusados.pop(dia.isoformat(), None)
        b["url"] = origem
        boletins[b["data"]] = b
        novos += 1

    if not boletins:
        raise BoletimInvalido("nenhum boletim lido")
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    lista = sorted(boletins.values(), key=lambda b: b["data"])
    _gravar(SAIDA, {
        "fonte": "Agência Portuguesa do Ambiente, SNIRH — Boletim semanal de albufeiras",
        "pagina": PAGINA,
        "bacias": [{"id": i, "nome": n} for i, _, n in BACIAS],
        "boletins": lista,
        **({"recusados": dict(sorted(recusados.items()))} if recusados else {}),
        "atualizado": agora if novos or not antigo.get("atualizado") else antigo["atualizado"],
        "lido": agora,
    })
    print(f"Albufeiras: {len(lista)} boletins ({novos} novos), o último de {lista[-1]['data']}.")
    return novos > 0
