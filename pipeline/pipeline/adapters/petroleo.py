"""Comissão Europeia — Weekly Oil Bulletin (preços dos combustíveis ao consumidor).

Página: https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en
A Comissão publica um ficheiro Excel com o histórico semanal desde 2005 ("Prices History"),
com uma folha para os preços com impostos e outra para os preços sem impostos. Cada linha é
uma segunda-feira; cada coluna é um país e um produto ("PT_price_with_tax_euro95"), em euros
por 1000 litros. O endereço do ficheiro muda quando é atualizado, por isso o adaptador lê
primeiro a página e segue a ligação que lá estiver.

Não tem parâmetros: um só descarregamento serve todas as séries (as duas folhas são lidas).
Dimensões das linhas: impostos (com, sem), pais (código da Comissão: PT, ES, EU, EUR, GR...)
e produto (euro95, diesel, LPG: GPL auto, heating_oil: gasóleo de aquecimento). O Excel lê-se com a biblioteca padrão (é um zip de XML): sem dependências novas.
"""

from __future__ import annotations

import io
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import date, timedelta
from urllib.parse import urljoin

from ..rede import Cliente
from . import Contexto, Linha, RespostaInesperada, Tabela, para_numero

PAGINA = "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en"
RE_HISTORICO = re.compile(r'href="([^"]*/document/download/[^"]*Prices_History[^"]*\.xlsx[^"]*)"', re.I)
FOLHAS = {"com": "Prices with taxes", "sem": "Prices wo taxes"}
RE_COLUNA = re.compile(r"^([A-Z]+)_price_(?:with|wo)_tax_(euro95|diesel|LPG|heating_oil)$")
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
EXCEL_DIA_ZERO = date(1899, 12, 30)


def obter(cliente: Cliente, parametros: dict, contexto: Contexto) -> Tabela:
    pagina = cliente.obter(PAGINA)
    m = RE_HISTORICO.search(pagina.texto)
    if not m:
        raise RespostaInesperada("a página do Weekly Oil Bulletin já não tem a ligação para o histórico de preços")
    url = urljoin(PAGINA, m.group(1).replace("&amp;", "&"))
    r = cliente.obter(url)
    linhas: list[Linha] = []
    for impostos, folha in FOLHAS.items():
        for l in ler_folha(r.conteudo, folha):
            l.dimensoes["impostos"] = impostos
            linhas.append(l)
    return Tabela(linhas=linhas, url=r.url)


def ler_folha(conteudo: bytes, nome_folha: str) -> list[Linha]:
    try:
        z = zipfile.ZipFile(io.BytesIO(conteudo))
    except zipfile.BadZipFile as e:
        raise RespostaInesperada("o histórico do Weekly Oil Bulletin não é um ficheiro Excel") from e
    textos = _textos_partilhados(z)
    caminho = _caminho_da_folha(z, nome_folha)
    colunas: dict[str, tuple[str, str]] = {}
    linhas: list[Linha] = []
    for _, el in ET.iterparse(z.open(caminho)):
        if not el.tag.endswith("}row"):
            continue
        celulas = {}
        for c in el.findall("m:c", NS):
            col = re.sub(r"\d+", "", c.get("r", ""))
            if c.get("t") == "inlineStr":  # texto guardado na própria célula
                celulas[col] = "".join(t.text or "" for t in c.iter(f"{{{NS['m']}}}t"))
                continue
            v = c.find("m:v", NS)
            if v is None or v.text is None:
                continue
            celulas[col] = textos[int(v.text)] if c.get("t") == "s" else v.text
        el.clear()
        if not colunas:
            # A primeira linha diz que país e produto está em cada coluna.
            colunas = {col: (m.group(1), m.group(2)) for col, txt in celulas.items() if (m := RE_COLUNA.match(str(txt).strip()))}
            if not colunas:
                raise RespostaInesperada(f"folha '{nome_folha}' sem colunas de preços reconhecíveis")
            continue
        dia = celulas.get("A")
        if dia is None or not re.fullmatch(r"\d+(\.0+)?", str(dia)):
            continue  # linhas de títulos e unidades
        periodo = (EXCEL_DIA_ZERO + timedelta(days=int(float(dia)))).isoformat()
        for col, (pais, produto) in colunas.items():
            if col in celulas:
                linhas.append(Linha(dimensoes={"pais": pais, "produto": produto}, periodo_bruto=periodo, valor=para_numero(celulas[col])))
    if not linhas:
        raise RespostaInesperada(f"folha '{nome_folha}' sem valores")
    return linhas


def _textos_partilhados(z: zipfile.ZipFile) -> list[str]:
    try:
        raiz = ET.fromstring(z.read("xl/sharedStrings.xml"))
    except KeyError:
        return []
    return ["".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")) for si in raiz.findall("m:si", NS)]


def _caminho_da_folha(z: zipfile.ZipFile, nome: str) -> str:
    livro = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    alvo = {r.get("Id"): r.get("Target") for r in rels}
    for folha in livro.iter(f"{{{NS['m']}}}sheet"):
        if (folha.get("name") or "").strip() == nome:
            t = alvo.get(folha.get(f"{{{NS_REL}}}id"), "")
            return t.lstrip("/") if t.startswith("/xl/") else f"xl/{t}"
    raise RespostaInesperada(f"o histórico do Weekly Oil Bulletin já não tem a folha '{nome}'")
