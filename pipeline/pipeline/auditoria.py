"""Auditoria: o último valor de cada indicador é o que a fonte mostra hoje?

Para cada indicador com página, pede à fonte só essa série, já filtrada, com o último valor
publicado (a mesma ligação "Ver este valor na fonte" da ficha técnica) e compara com o último
valor guardado no site. É um caminho independente da recolha: outro pedido, outra leitura da
resposta. Encontra séries desatualizadas (a fonte já tem um período mais recente), valores
diferentes (revisões por apanhar ou filtros errados) e ligações que não abrem a série certa.

    python -m pipeline auditar                  # INE e Eurostat
    python -m pipeline auditar --fonte eurostat # só uma fonte
"""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from . import armazenamento, catalogo
from .adapters import para_numero
from .modelos import Definicao, url_do_valor
from .rede import Cliente

MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]


@dataclass
class Linha:
    slug: str
    id: str
    fonte: str
    url: str
    periodo_site: str | None
    valor_site: float | None
    periodo_fonte: str | None = None
    valor_fonte: float | None = None
    resultado: str = "ok"       # ok | a_recolher | desatualizado | diferente | ambiguo | erro
    nota: str = ""


# Um valor que a fonte publicou há menos do que isto ainda pode não ter sido recolhido (a recolha
# corre de hora a hora nos dias úteis, das 6h às 20h): fica "a_recolher" e não "desatualizado".
# Ex.: o Eurostat publica às 23h e a auditoria das 4h da manhã seguinte não é falha da recolha.
TOLERANCIA_RECOLHA = timedelta(hours=36)
FALHAS_SEGUIDAS = 4


def _atualizado_na_fonte(texto: str, adaptador: str) -> datetime | None:
    """Quando a fonte atualizou a série, se a resposta o disser (Eurostat: "updated"; INE:
    "DataUltimoAtualizacao")."""
    try:
        doc = json.loads(texto)
        bruto = doc.get("updated") if adaptador == "eurostat" else (doc[0] if isinstance(doc, list) and doc else {}).get("DataUltimoAtualizacao")
        if not bruto:
            return None
        d = datetime.fromisoformat(str(bruto).replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except (ValueError, TypeError, AttributeError):
        return None


def _igual(a: float | None, b: float | None) -> bool:
    if a is None or b is None:
        return a is b
    return abs(a - b) <= 1e-9 * max(1.0, abs(a), abs(b))


def _periodo_ine(rotulo: str) -> str | None:
    """'Outubro de 2026' -> '2026-10'; '3.º Trimestre de 2026' -> '2026-Q3'; '2025' -> '2025'."""
    t = rotulo.strip().lower()
    if t.isdigit() and len(t) == 4:
        return t
    for i, m in enumerate(MESES, 1):
        if t.startswith(m + " de "):
            return f"{t[-4:]}-{i:02d}"
    if "trimestre" in t and t[:1].isdigit():
        return f"{t[-4:]}-Q{t[0]}"
    if "semestre" in t and t[:1].isdigit():
        return f"{t[-4:]}-S{t[0]}"
    return None


def _periodo_eurostat(cod: str, periodo_site: str | None) -> str:
    """O período do Eurostat escrito como no site: 2026M09 → 2026-09; e, nas séries semanais, cuja data
    no site é a segunda-feira da semana, 2026W40 (ou 2026-W40) → 2026-09-28."""
    if len(cod) == 7 and cod[4] == "M":
        return cod.replace("M", "-")
    semana = re.fullmatch(r"(\d{4})-?W(\d{2})", cod)
    if semana and periodo_site and re.fullmatch(r"\d{4}-\d{2}-\d{2}", periodo_site):
        return date.fromisocalendar(int(semana.group(1)), int(semana.group(2)), 1).isoformat()
    return cod


def _eurostat(texto: str, periodo_site: str | None) -> tuple[str | None, float | None, str]:
    """Valor da fonte para o período do site; ou a nota de que há um período mais recente."""
    doc = json.loads(texto)
    valores = doc.get("value") or {}
    estados = doc.get("status") or {}
    ids, tamanhos = doc.get("id") or [], doc.get("size") or []
    outras = [t for d, t in zip(ids, tamanhos) if d != "time" and t != 1]
    if outras:
        return None, None, f"a ligação abre {len(valores)} valores (falta uma escolha)"
    tempo = sorted(((doc.get("dimension") or {}).get("time") or {}).get("category", {}).get("index", {}).items(), key=lambda kv: kv[1])
    if not valores:
        return None, None, "a ligação não mostra nenhum valor"
    serie = []
    for cod, i in tempo:
        v = valores.get(str(i))
        if v is None:
            continue
        estado = str(estados.get(str(i), "") or "")
        serie.append((_periodo_eurostat(cod, periodo_site), float(v), estado))
    oficiais = [x for x in serie if "e" not in x[2]]
    novos = [x for x in oficiais if periodo_site and x[0] > periodo_site]
    if novos:
        return novos[-1][0], novos[-1][1], ""
    no_site = [x for x in serie if x[0] == periodo_site]
    if no_site:
        nota = ""
        estimativas = [x for x in serie if periodo_site and x[0] > periodo_site and "e" in x[2]]
        if estimativas:
            nota = ""  # só estimativas mais recentes: não entram no site (regra das estimativas)
        return no_site[0][0], no_site[0][1], nota
    return serie[-1][0], serie[-1][1], ""


def _ine(texto: str) -> tuple[str | None, float | None, str]:
    doc = json.loads(texto)
    item = doc[0] if isinstance(doc, list) and doc else {}
    dados = item.get("Dados") or {}
    if len(dados) != 1:
        return None, None, f"a fonte devolveu {len(dados)} períodos"
    rotulo, linhas = next(iter(dados.items()))
    if len(linhas) != 1:
        return _periodo_ine(rotulo), None, f"a fonte devolveu {len(linhas)} linhas (falta uma escolha na ligação)"
    return _periodo_ine(rotulo), para_numero(linhas[0].get("valor")), ""


def auditar(raiz: Path, fontes: set[str], cliente: Cliente | None = None) -> list[Linha]:
    definicoes = catalogo.carregar(raiz / "catalogo" / "series.yaml")
    proprio = cliente is None
    cliente = cliente or Cliente()
    res: list[Linha] = []
    # Uma fonte que falhou várias vezes seguidas não volta a ser perguntada: cada pedido sem resposta demora minutos, e a auditoria
    # inteira esgotava o tempo sem dizer nada.
    seguidas: dict[str, int] = {}

    def uma(d: Definicao, origem: Definicao | None = None) -> Linha:
        fonte = (origem or d).fonte.adaptador
        if seguidas.get(fonte, 0) >= FALHAS_SEGUIDAS:
            return Linha(slug=d.slug or "", id=d.id, fonte=fonte, url="", periodo_site=None, valor_site=None, resultado="erro", nota="a fonte não está a responder; não se perguntou")
        linha = _auditar_uma(d, raiz, cliente, origem)
        seguidas[fonte] = seguidas.get(fonte, 0) + 1 if linha.resultado == "erro" else 0
        return linha

    try:
        por_id = {d.id: d for d in definicoes}
        for d in definicoes:
            if not d.slug or d.por_confirmar:
                continue
            if d.fonte.adaptador == "derivada" and d.fonte.parametros.get("metodo") == "encadear":
                # O último valor de uma série encadeada vem da série mais recente da cadeia.
                origem = por_id.get((d.fonte.parametros.get("series") or [""])[-1])
                if origem is not None and origem.fonte.adaptador in fontes:
                    res.append(uma(d, origem))
                continue
            if d.fonte.adaptador not in fontes:
                continue
            res.append(uma(d))
    finally:
        if proprio:
            cliente.fechar()
    return res


def _auditar_uma(d: Definicao, raiz: Path, cliente: Cliente, origem: Definicao | None = None, agora: datetime | None = None) -> Linha:
    """`origem`: numa série encadeada, a série da fonte de onde vem o último valor."""
    fonte = origem or d
    f = armazenamento.ler(raiz / "data", d.id)
    url = url_do_valor(fonte, f.datas.ultimo_periodo if f else None) or ""
    obs = [o for o in (f.observacoes if f else []) if o.valor is not None]
    ultimo = obs[-1] if obs else None
    escala = fonte.fonte.escala or 1.0
    linha = Linha(
        slug=d.slug or "", id=d.id, fonte=fonte.fonte.adaptador, url=url,
        periodo_site=ultimo.periodo if ultimo else None,
        valor_site=(float(f"{ultimo.valor / escala:.12g}") if ultimo and ultimo.valor is not None else None),
    )
    if not url:
        linha.resultado, linha.nota = "erro", "sem ligação para o valor"
        return linha
    try:
        texto = cliente.obter(url).texto
        if fonte.fonte.adaptador == "eurostat":
            periodo, valor, nota = _eurostat(texto, linha.periodo_site)
        else:
            periodo, valor, nota = _ine(texto)
    except Exception as e:  # noqa: BLE001
        linha.resultado, linha.nota = "erro", f"{type(e).__name__}: {e}"[:300]
        return linha
    # Indicadores com "trimestres terminados em cada mês" (mes_para_trimestre): o INE mostra o mês
    # (2026-09) e o site o trimestre civil correspondente (2026-Q3).
    if periodo and linha.periodo_site and fonte.fonte.parametros.get("mes_para_trimestre") and len(periodo) == 7 and "-Q" in linha.periodo_site:
        ano, mes = periodo.split("-")
        if mes in ("03", "06", "09", "12"):
            periodo = f"{ano}-Q{int(mes) // 3}"
    linha.periodo_fonte, linha.valor_fonte = periodo, valor
    if nota:
        linha.resultado, linha.nota = "ambiguo", nota
    elif periodo and linha.periodo_site and periodo > linha.periodo_site:
        atualizado = _atualizado_na_fonte(texto, fonte.fonte.adaptador)
        if atualizado and (agora or datetime.now(timezone.utc)) - atualizado < TOLERANCIA_RECOLHA:
            linha.resultado, linha.nota = "a_recolher", f"a fonte publicou {periodo} em {atualizado:%Y-%m-%d %H:%M}; a recolha seguinte apanha-o"
        else:
            linha.resultado, linha.nota = "desatualizado", f"a fonte já tem {periodo}"
    elif periodo and periodo != linha.periodo_site:
        linha.resultado, linha.nota = "diferente", f"período da fonte {periodo}, no site {linha.periodo_site}"
    elif not _igual(valor, linha.valor_site):
        # Um valor revisto pela fonte há pouco tempo também só entra na recolha seguinte
        atualizado = _atualizado_na_fonte(texto, fonte.fonte.adaptador)
        if atualizado and (agora or datetime.now(timezone.utc)) - atualizado < TOLERANCIA_RECOLHA:
            linha.resultado, linha.nota = "a_recolher", f"a fonte reviu o valor ({valor}) em {atualizado:%Y-%m-%d %H:%M}; a recolha seguinte apanha-o"
        else:
            linha.resultado, linha.nota = "diferente", f"valor da fonte {valor}, no site {linha.valor_site}"
    return linha


def resumo(linhas: list[Linha]) -> str:
    from collections import Counter

    c = Counter(l.resultado for l in linhas)
    out = [f"Auditoria: {len(linhas)} indicadores; " + ", ".join(f"{k}: {v}" for k, v in sorted(c.items()))]
    for l in linhas:
        if l.resultado != "ok":
            out.append(f"  [{l.resultado}] {l.slug} ({l.id}): {l.nota} | site {l.periodo_site} = {l.valor_site} | fonte {l.periodo_fonte} = {l.valor_fonte}")
    return "\n".join(out)


def como_json(linhas: list[Linha]) -> str:
    return json.dumps([asdict(l) for l in linhas], ensure_ascii=False, indent=1)


# ---------------------------------------------------------------------------------------------
# Escalas do INE: o mesmo valor, na mesma unidade, com potências de 10 diferentes


def _totais_do_pais(d: dict) -> dict[str, float]:
    """O valor do país em cada período (o primeiro de cada um, que é o da categoria mais geral)."""
    r: dict[str, float] = {}
    for bloco in d.get("valores") or []:
        for periodo, linhas in (bloco.get("Dados") or {}).items():
            for x in linhas if isinstance(linhas, list) else []:
                v = para_numero(x.get("valor"))
                if x.get("geocod") in ("PT", "T") and v and periodo not in r:
                    r[periodo] = v
    return r


def escalas_ine(raiz: Path) -> list[str]:
    """Indicadores do INE com os mesmos valores de outra versão do mesmo indicador, mas com outra escala nos metadados.

    O INE às vezes muda de versão um indicador em milhares de euros e deixa de indicar a escala: o site mostraria mil vezes menos.
    Os casos conhecidos estão em web/lib/ine-correcoes.json; os novos aparecem aqui.
    """
    from .mapas_ine import CORRECOES

    grupos: dict[tuple[str, str], list[tuple[str, int, dict[str, float]]]] = {}
    for f in sorted((raiz / "data" / "ine").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        meta = d.get("meta") or {}
        unidade = re.sub(r"\s+", " ", str(meta.get("UnidadeMedida", ""))).strip()
        if not meta.get("IndicadorNome") or "%" in unidade or "‰" in unidade:
            continue
        nome = re.sub(r"\([^)]*\)", "", str(meta["IndicadorNome"]).split(";")[0]).split(" por Local")[0]
        potencia = CORRECOES.get(d["codigo"], {}).get("potencia", int(para_numero(meta.get("Potencia10")) or 0))
        grupos.setdefault((re.sub(r"\s+", " ", nome).strip().lower(), unidade.lower()), []).append((d["codigo"], potencia, _totais_do_pais(d)))
    avisos = []
    for (nome, unidade), lista in grupos.items():
        for i, (ca, pa, a) in enumerate(lista):
            for cb, pb, b in lista[i + 1:]:
                comuns = a.keys() & b.keys()
                if pa != pb and comuns and all(abs(a[p] - b[p]) <= 0.01 * abs(a[p]) for p in comuns):
                    avisos.append(f"{ca} (10^{pa}) e {cb} (10^{pb}): os mesmos valores com escalas diferentes, «{nome}», {unidade}")
    return avisos
