"""Índices de atualização das fontes: quando é que cada conjunto de dados mudou pela última vez.

Em vez de adivinhar quando sai o valor seguinte (a "janela de publicação"), pergunta-se no início
de cada execução, com um ou poucos pedidos, o que mudou em cada fonte:

- Eurostat: o índice de conteúdos (table of contents) tem, para cada dataset, o dia da última
  atualização dos dados. O Eurostat atualiza às 11h e às 23h de Bruxelas; com o dia e essas duas
  horas sabe-se se houve uma atualização depois da última verificação. Um pedido de ~2 MB.
- Banco de Portugal (BPstat): os metadados das séries têm a data e hora da última atualização
  das observações de cada série (obs_updated_at). Um pedido por cada 100 séries.

Assim todas as séries destas fontes são, na prática, verificadas em todas as execuções (de hora a
hora), e só se descarregam os dados das que mudaram. Se um índice falhar, usa-se a regra antiga
(janela de publicação) para essa fonte nessa execução.
"""

from __future__ import annotations

import csv
import io
import json
from dataclasses import dataclass, field
from datetime import date, datetime

from .rede import Cliente

TOC_EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/catalogue/toc/txt?lang=en"
SERIES_BPSTAT = "https://bpstat.bportugal.pt/data/v1/series/"
LOTE_BPSTAT = 100


@dataclass
class Indice:
    # Dataset do Eurostat (minúsculas) -> dia da última atualização dos dados (hora de Bruxelas)
    eurostat: dict[str, date] | None = None
    # Série do BPstat -> momento da última atualização das observações
    bpstat: dict[str, datetime] | None = None
    erros: list[str] = field(default_factory=list)


def ler_toc_eurostat(texto: str) -> dict[str, date]:
    """Lê o índice de conteúdos do Eurostat (texto separado por tabulações, com aspas)."""
    res: dict[str, date] = {}
    leitor = csv.reader(io.StringIO(texto), delimiter="\t", quotechar='"')
    cab = next(leitor, None)
    if not cab or "code" not in cab or "last update of data" not in cab:
        raise ValueError("índice do Eurostat sem as colunas esperadas")
    i_cod, i_data = cab.index("code"), cab.index("last update of data")
    for linha in leitor:
        if len(linha) <= max(i_cod, i_data):
            continue
        cod, data_txt = linha[i_cod].strip().lower(), linha[i_data].strip()
        if not cod or not data_txt:
            continue
        try:
            d = datetime.strptime(data_txt, "%d.%m.%Y").date()
        except ValueError:
            continue
        # O mesmo dataset aparece em várias pastas do índice: fica a data mais recente.
        if cod not in res or d > res[cod]:
            res[cod] = d
    if len(res) < 1000:
        raise ValueError(f"índice do Eurostat com só {len(res)} datasets")
    return res


def ler_series_bpstat(texto: str) -> dict[str, datetime]:
    doc = json.loads(texto)
    if not isinstance(doc, list):
        raise ValueError("metadados do BPstat em formato inesperado")
    res = {}
    for s in doc:
        if isinstance(s, dict) and s.get("id") is not None and s.get("obs_updated_at"):
            res[str(s["id"])] = datetime.fromisoformat(str(s["obs_updated_at"]).replace("Z", "+00:00"))
    return res


def obter(cliente: Cliente, adaptadores: set[str], series_bpstat: list[str]) -> Indice:
    """Pede os índices das fontes usadas nesta execução. Nunca falha: os erros ficam registados."""
    ind = Indice()
    if "eurostat" in adaptadores:
        try:
            ind.eurostat = ler_toc_eurostat(cliente.obter(TOC_EUROSTAT).texto)
        except Exception as e:  # noqa: BLE001 - sem índice, usa-se a regra antiga
            ind.erros.append(f"Eurostat: {type(e).__name__}: {e}")
    if "bpstat" in adaptadores and series_bpstat:
        try:
            todas: dict[str, datetime] = {}
            unicas = sorted(set(series_bpstat))
            for i in range(0, len(unicas), LOTE_BPSTAT):
                lote = unicas[i:i + LOTE_BPSTAT]
                r = cliente.obter(SERIES_BPSTAT, params={"lang": "PT", "series_ids": ",".join(lote)})
                todas.update(ler_series_bpstat(r.texto))
            ind.bpstat = todas
        except Exception as e:  # noqa: BLE001
            ind.erros.append(f"BPstat: {type(e).__name__}: {e}")
    return ind
