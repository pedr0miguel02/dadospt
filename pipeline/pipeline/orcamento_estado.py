"""O Orçamento do Estado aprovado, em números: a despesa por função e os principais saldos.

A Entidade Orçamental (Direção-Geral do Orçamento) publica em dados.gov.pt, com licença CC BY 4.0,
um ficheiro por ano de cada conjunto, depois de o Orçamento ser aprovado e promulgado:

- "Orçamento do Estado - Despesa por classificação funcional": a despesa consolidada por função
  (saúde, educação, defesa…), em milhões de euros, em contabilidade pública;
- "Orçamento do Estado - Indicadores da Administração Central em Contabilidade Pública": receita,
  despesa e saldos da Administração Central;
- "Orçamento do Estado - Indicadores das Administrações Públicas em contabilidade nacional": o saldo
  e a dívida previstos para as Administrações Públicas (em milhões e em percentagem do PIB).

Os valores entram tal como publicados (o orçamento aprovado é uma previsão oficial, não uma
estimativa do site). Só se lê de novo quando a lista de ficheiros de algum conjunto muda.

Saída: data/parlamento/orcamento-estado.json.
"""

from __future__ import annotations

import io
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "parlamento" / "orcamento-estado.json"
API = "https://dados.gov.pt/api/1/datasets/{}/"
PAGINA = "https://dados.gov.pt/pt/datasets/{}/"
TAMANHO = 5 * 1024 * 1024
CONJUNTOS = {
    "funcional": "orcamento-do-estado-despesa-por-classificacao-funcional",
    "ac": "orcamento-do-estado-indicadores-da-administracao-central-em-contabilidade-publica",
    "ap": "orcamento-do-estado-indicadores-das-administracoes-publicas-em-contabilidade-nacional",
}


def _linhas(conteudo: bytes, formato: str) -> list[list]:
    """As linhas da primeira folha com dados (xls ou xlsx), como listas de valores."""
    if formato == "xlsx":
        # O leitor de XLSX do pipeline (só a biblioteca padrão)
        import tempfile

        from .fundos import linhas_xlsx

        with tempfile.NamedTemporaryFile(suffix=".xlsx") as f:
            f.write(conteudo)
            f.flush()
            return [list(r) for r in linhas_xlsx(Path(f.name))]
    import xlrd

    b = xlrd.open_workbook(file_contents=conteudo)
    for sh in b.sheets():
        if sh.nrows:
            return [[c.value for c in sh.row(i)] for i in range(sh.nrows)]
    return []


def _numero(v) -> float | None:
    if isinstance(v, (int, float)):
        return float(v)
    t = str(v or "").strip().replace(" ", "").replace(" ", "")
    if not t:
        return None
    if "," in t:
        t = t.replace(".", "").replace(",", ".")
    try:
        return float(t)
    except ValueError:
        return None


def ler(linhas: list[list], tipo: str) -> tuple[int, list | dict]:
    """(ano, valores): na funcional, [{c, n, v}]; nos indicadores, {nome: valor}."""
    cab = [str(c or "").strip().lower() for c in linhas[0]]
    i_ano = cab.index("ano")
    i_val = next(i for i, c in enumerate(cab) if "orçamento" in c or "orcamento" in c)
    anos = set()
    if tipo == "funcional":
        i_cod = cab.index("código") if "código" in cab else cab.index("codigo")
        i_nome = next(i for i, c in enumerate(cab) if c.startswith("descri"))
        out = []
        for r in linhas[1:]:
            v = _numero(r[i_val]) if len(r) > i_val else None
            cod = str(r[i_cod] or "").strip()
            if v is None or not cod:
                continue
            anos.add(int(float(r[i_ano])))
            cod = cod.split(".")[0].zfill(2)
            out.append({"c": cod, "n": re.sub(r"\s+", " ", str(r[i_nome])).strip(), "v": round(v, 1)})
        if len(anos) != 1 or len(out) < 8:
            raise ValueError(f"funcional: {len(out)} funções, anos {sorted(anos)}")
        return anos.pop(), out
    i_ind = cab.index("indicador")
    out = {}
    for r in linhas[1:]:
        v = _numero(r[i_val]) if len(r) > i_val else None
        nome = re.sub(r"\s+", " ", str(r[i_ind] or "")).strip()
        if v is None or not nome:
            continue
        anos.add(int(float(r[i_ano])))
        out[nome] = v
    if len(anos) != 1 or len(out) < 2:
        raise ValueError(f"{tipo}: {len(out)} indicadores, anos {sorted(anos)}")
    return anos.pop(), out


SALDO, SALDO_PIB = "SALDO GLOBAL (CN)", "SALDO GLOBAL (CN) (%PIB)"
DIVIDA, DIVIDA_PIB = "DÍVIDA DE MAASTRICHT", "DÍVIDA DE MAASTRICHT (% PIB)"


def percentagens(ap: dict) -> dict:
    """As percentagens do PIB sempre em percentagem: a Entidade Orçamental publica-as umas vezes em
    percentagem (-4,3) e outras em fração (-0,019). A dívida acima de 3 é percentagem; no saldo, a
    escala é a que bate com o saldo em milhões e o PIB que a dívida implica (o valor guardado é
    sempre o publicado, só mudado de escala)."""
    r = dict(ap)
    d, dp = ap.get(DIVIDA), ap.get(DIVIDA_PIB)
    if dp is not None and abs(dp) < 3:
        r[DIVIDA_PIB] = dp * 100
    s, sp = ap.get(SALDO), ap.get(SALDO_PIB)
    if s is not None and sp is not None and d and r.get(DIVIDA_PIB):
        pib = d / (r[DIVIDA_PIB] / 100)
        esperado = s / pib * 100
        if abs(sp * 100 - esperado) < abs(sp - esperado):
            r[SALDO_PIB] = sp * 100
    return {k: round(v, 1) for k, v in r.items()}


def recursos(cliente: Cliente, conjunto: str) -> list[dict]:
    meta = json.loads(cliente.obter(API.format(conjunto)).texto)
    r = []
    for x in meta.get("resources") or []:
        url = x.get("url") or ""
        fmt = (x.get("format") or "").lower()
        if fmt in ("xls", "xlsx") and url.startswith("https://dados.gov.pt/"):
            r.append({"url": url, "formato": fmt, "titulo": (x.get("title") or "").strip()})
    if not r:
        raise ValueError(f"{conjunto}: sem ficheiros")
    return sorted(r, key=lambda x: x["url"])


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    """Atualiza data/parlamento/orcamento-estado.json quando a Entidade Orçamental publica ficheiros novos."""
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=120)
    rec = {k: recursos(cliente, c) for k, c in CONJUNTOS.items()}
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("recursos") == rec:
        print("Orçamento do Estado (DGO): sem alterações.")
        return False
    anos: dict[str, dict] = {}
    for k, lista in rec.items():
        for x in lista:
            conteudo = cliente.obter(x["url"], tamanho_maximo=TAMANHO).conteudo or b""
            ano, valores = ler(_linhas(conteudo, x["formato"]), k)
            anos.setdefault(str(ano), {})[k] = valores
    for v in anos.values():
        if "ap" in v:
            v["ap"] = percentagens(v["ap"])
    completos = {a: v for a, v in sorted(anos.items()) if "funcional" in v}
    if not completos:
        raise ValueError("orçamento do Estado: nenhum ano com a despesa por função")
    _gravar(SAIDA, {
        "anos": completos,
        "unidade": "milhões de euros",
        "recursos": rec,
        "fonte": "Entidade Orçamental (Direção-Geral do Orçamento), em dados.gov.pt",
        "licenca": "CC BY 4.0",
        "urls": {k: PAGINA.format(c) for k, c in CONJUNTOS.items()},
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Orçamento do Estado (DGO): anos {', '.join(completos)}.")
    return True
