"""O texto oficial, em português, do que o Parlamento Europeu votou, para se poder procurar uma votação pelo que está escrito na proposta.

De cada relatório (A), proposta de resolução (B) ou proposta comum (RC) que foi a votos lê-se o documento
de sessão; dos textos tratados com urgência, que chegam sem relatório (C), lê-se o texto aprovado. Fica
só o que foi proposto e a exposição de motivos: saem a capa, o índice, os pareceres das outras
comissões, as listas de quem foi ouvido e a votação na comissão, que trazem nomes de pessoas e não
fazem parte da proposta.

Cada texto fica num ficheiro (data/parlamento/propostas/A10-0185-2026.txt.gz), que não volta a mudar: em
cada recolha só se pedem os que faltam. O índice da procura monta-se na compilação do site
(web/scripts/indice-propostas.mjs).

Fonte: Parlamento Europeu, portal de dados abertos (data.europarl.europa.eu), licença CC BY 4.0.
"""

from __future__ import annotations

import gzip
import html
import io
import json
import re
import zipfile
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

from .rede import Cliente, FonteIndisponivel, PedidoInvalido

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "data" / "parlamento" / "propostas"
BASE = "https://data.europarl.europa.eu/"
PASTAS = {"A": "reds_iPlRp", "B": "reds_iPlRe", "RC": "reds_iPlRc"}
INSISTIR = timedelta(days=90)       # um texto que ainda não existe em português volta a pedir-se durante este tempo
MAXIMO_XML = 80 * 1024 * 1024
_DOC = re.compile(r"(RC-)?([ABC])(\d+)-(\d{4})/(\d{4})")
_INICIO = re.compile(r"^(\d\. )?(PROJETO DE|PROPOSTA DE) (RESOLUÇÃO|DECISÃO|RECOMENDAÇÃO)[^a-z]*[^a-z\d]$|^(Resolução|Decisão|Recomendação|Posição) (comum |legislativa )?do Parlamento Europeu")
_FIM = re.compile(r"^(PARECER D|CARTA D|AVALIAÇÃO ORÇAMENTAL D|ANEXO:? (ENTIDADES|DECLARAÇÃO DE CONTRIBUTOS)|INFORMAÇÕES SOBRE A APROVAÇÃO|PROCESSO DA COMISSÃO|VOTAÇÃO NOMINAL FINAL|ANNEX: |(POSIÇÃO|OPINIÃO) MINORITÁRIA)[^a-z]*$")


def _codigo(doc: str) -> tuple[str, str] | None:
    """«A10-0185/2026» → («A», «A-10-2026-0185»)."""
    m = _DOC.fullmatch(doc)
    if not m:
        return None
    especie = "RC" if m[1] else m[2]
    return especie, f"{especie}-{m[3]}-{m[5]}-{m[4]}"


def ficheiro(doc: str) -> Path:
    return PASTA / f"{doc.replace('/', '-')}.txt.gz"


def paragrafos(docx: bytes) -> list[str]:
    """Os parágrafos de um documento Word, sem as marcas internas do Parlamento."""
    with zipfile.ZipFile(io.BytesIO(docx)) as z:
        if z.getinfo("word/document.xml").file_size > MAXIMO_XML:
            raise ValueError("documento demasiado grande")
        xml = z.read("word/document.xml").decode("utf-8")
    saida = []
    for p in re.findall(r"<w:p[ >].*?</w:p>", xml, re.S):
        p = re.sub(r"<w:noBreakHyphen\s*/>", "<w:t>-</w:t>", p)
        p = re.sub(r"<w:(?:tab|br)\b[^>]*/>", "<w:t> </w:t>", p)
        t = html.unescape("".join(re.findall(r"<w:t(?: [^>]*)?>([^<]*)</w:t>", p)))
        t = re.sub(r"</?[A-Za-z]{1,30}>", "", t).replace("\u2011", "-").replace("▌", "")
        t = re.sub(r"\s+", " ", t).strip()
        if t:
            saida.append(t)
    return saida


def corpo(linhas: list[str]) -> str:
    """Só a proposta e a exposição de motivos: do título da resolução até ao primeiro anexo que não lhe pertence."""
    inicio = next((i for i, t in enumerate(linhas) if _INICIO.match(t)), None)
    if inicio is None:
        inicio = next((i for i, t in enumerate(linhas) if t.startswith("O Parlamento Europeu,")), None)
    if inicio is None:
        return ""
    fim = next((i for i in range(inicio + 1, len(linhas)) if _FIM.match(linhas[i])), len(linhas))
    return "\n".join(linhas[inicio:fim]) + "\n"


def _aprovados(cliente: Cliente, anos: set[int]) -> tuple[dict[str, list[str]], dict[str, list[str]]]:
    """De cada documento aprovado, o texto aprovado que o traz («C-10-2026-0178» → «TA-10-2026-0266»), e os
    textos aprovados em cada dia a que falta essa ligação."""
    ligados, soltos = defaultdict(list), defaultdict(list)
    for ano in sorted(anos):
        r = cliente.obter(f"{BASE}api/v2/adopted-texts", params={"year": ano, "limit": 1000, "format": "application/ld+json"}, cabecalhos={"Accept": "application/ld+json"})
        for x in json.loads(r.texto).get("data", []):
            codigo, adota = x["id"].rsplit("/", 1)[-1], [a for a in x.get("adopts") or [] if isinstance(a, str)]
            for a in adota:
                ligados[a.rsplit("/", 1)[-1]].append(codigo)
            if not adota and re.fullmatch(r"TA-\d+-\d{4}-\d{4}", codigo):
                soltos[x.get("document_date")].append(codigo)
    return ligados, soltos


def recolher(votados: dict[str, set[str]], hoje: date, cliente: Cliente, tudo: bool = False) -> int:
    """`votados`: de cada documento, os dias em que foi a votos. Pede os textos que faltam; os que já têm mais
    de três meses e continuam sem versão portuguesa ficam por ler (`tudo` volta a tentá-los)."""
    faltam = [d for d, dias in sorted(votados.items()) if _codigo(d) and not ficheiro(d).exists() and (tudo or date.fromisoformat(max(dias)) >= hoje - INSISTIR)]
    if not faltam:
        return 0
    PASTA.mkdir(parents=True, exist_ok=True)
    ligados, soltos = _aprovados(cliente, {int(dia[:4]) for d in faltam for dia in votados[d]})
    novos, sem = 0, []
    for d in faltam:
        especie, codigo = _codigo(d)
        caminhos = [f"{PASTAS[especie]}/{codigo}/{codigo}"] if especie in PASTAS else []
        # Sem ligação, o texto aprovado do mesmo dia só serve se trouxer escrito o número do documento
        certos = caminhos + [f"doc/{t}" for t in ligados[codigo]]
        texto = ""
        for caminho in certos + sorted(f"doc/{t}" for dia in votados[d] for t in soltos[dia]):
            try:
                linhas = paragrafos(cliente.obter(f"{BASE}distribution/{caminho}_pt.docx").conteudo)
            except (PedidoInvalido, FonteIndisponivel, ValueError, KeyError, zipfile.BadZipFile):
                continue
            if caminho in certos or any(d in t for t in linhas):
                texto = corpo(linhas)
            if texto:
                break
        if not texto:
            sem.append(d)
            continue
        ficheiro(d).write_bytes(gzip.compress(texto.encode("utf-8"), 9, mtime=0))
        novos += 1
    print(f"Parlamento Europeu: {novos} textos novos para a procura{f'; sem texto em português: {len(sem)}' if sem else ''}.")
    return novos
