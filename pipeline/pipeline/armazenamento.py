"""Leitura e escrita dos ficheiros de dados, e junção de dados novos com antigos.

Regras:
- Cada valor é identificado por (série, período). Um período nunca aparece duas vezes.
- Se a fonte rever um valor, o novo substitui o antigo e a revisão fica registada. Se a
  diferença vier de uma mudança nossa no catálogo (outro pedido, seletor ou escala), o valor
  é substituído, mas não fica registado como revisão da fonte (ver `assinatura`).
- A escrita é atómica: escreve-se para um ficheiro temporário e só depois se troca,
  para que uma falha a meio nunca deixe um ficheiro corrompido.
"""

from __future__ import annotations

import hashlib
import json
import os
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

from .modelos import Definicao, FicheiroSerie, Observacao, Revisao

MAX_REVISOES_GUARDADAS = 200
TOLERANCIA = 1e-9


def caminho_serie(pasta_dados: Path, serie_id: str) -> Path:
    return pasta_dados / "series" / f"{serie_id}.json"


def ler(pasta_dados: Path, serie_id: str) -> FicheiroSerie | None:
    caminho = caminho_serie(pasta_dados, serie_id)
    if not caminho.exists():
        return None
    return FicheiroSerie.model_validate_json(caminho.read_text(encoding="utf-8"))


def escrever_json(caminho: Path, conteudo: dict) -> bool:
    """Escreve só se o conteúdo mudou. Devolve True se escreveu."""
    return _escrever_texto(caminho, json.dumps(conteudo, ensure_ascii=False, indent=2) + "\n")


def escrever_json_por_linhas(caminho: Path, chave: str, linhas: list[dict]) -> bool:
    """Um objeto com uma lista, um elemento por linha: ocupa muito menos do que com avanços e as
    diferenças entre versões continuam a ler-se linha a linha (estado.json, com milhares de séries)."""
    corpo = ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in linhas)
    return _escrever_texto(caminho, f"{{{json.dumps(chave)}: [\n{corpo}\n]}}\n")


def _escrever_texto(caminho: Path, texto: str) -> bool:
    if caminho.exists() and caminho.read_text(encoding="utf-8") == texto:
        return False
    caminho.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=caminho.parent, prefix=".tmp-", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(texto)
        os.replace(tmp, caminho)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise
    return True


def gravar(pasta_dados: Path, ficheiro: FicheiroSerie) -> bool:
    ficheiro.ordenar()
    return escrever_json(caminho_serie(pasta_dados, ficheiro.id), ficheiro.model_dump(mode="json"))


@dataclass
class ResultadoJuncao:
    observacoes: list[Observacao]
    novos_periodos: list[str] = field(default_factory=list)
    revisoes: list[Revisao] = field(default_factory=list)
    retirados: list[str] = field(default_factory=list)
    """Períodos que a fonte passou a publicar só como estimativa."""

    @property
    def mudou(self) -> bool:
        return bool(self.novos_periodos or self.revisoes or self.retirados)


def _iguais(a: float | None, b: float | None) -> bool:
    if a is None or b is None:
        return a is b
    return abs(a - b) <= TOLERANCIA * max(1.0, abs(a), abs(b))


def juntar(antigas: list[Observacao], novas: list[Observacao], momento: str) -> ResultadoJuncao:
    """Junta as observações novas às antigas, período a período.

    - período novo → acrescenta, com `visto_pela_1a_vez = momento`
    - período existente com valor diferente → substitui e regista a revisão
    - período que a fonte deixou de enviar → mantém-se (a validação decide se
      uma resposta encolheu demasiado)
    """
    por_periodo = {o.periodo: o.model_copy() for o in antigas}
    resultado = ResultadoJuncao(observacoes=[])

    for nova in novas:
        antiga = por_periodo.get(nova.periodo)
        if antiga is None:
            por_periodo[nova.periodo] = nova.model_copy(update={"visto_pela_1a_vez": momento})
            resultado.novos_periodos.append(nova.periodo)
            continue
        if not _iguais(antiga.valor, nova.valor):
            resultado.revisoes.append(
                Revisao(
                    periodo=nova.periodo,
                    valor_anterior=antiga.valor,
                    valor_novo=nova.valor,
                    detetada_em=momento,
                )
            )
        por_periodo[nova.periodo] = nova.model_copy(
            update={"visto_pela_1a_vez": antiga.visto_pela_1a_vez or momento}
        )

    resultado.observacoes = list(por_periodo.values())
    return resultado


def assinatura(d: Definicao) -> str:
    """Impressão digital do que se pede à fonte para esta série.

    Muda quando o catálogo muda o pedido, o seletor, a escala ou a frequência: nesse caso,
    as diferenças nos valores são nossas e não revisões da fonte.
    """
    base = {
        "adaptador": d.fonte.adaptador,
        "parametros": d.fonte.parametros,
        "seletor": d.fonte.seletor,
        "escala": d.fonte.escala,
        "frequencia": d.frequencia,
    }
    if d.fonte.aceitar_estimativas:
        base["aceitar_estimativas"] = True  # (só quando ligado: não muda a assinatura das outras séries)
    texto = json.dumps(base, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()[:16]


def revisoes_da_fonte(ficheiro: FicheiroSerie, revisoes: list[Revisao], assinatura_atual: str) -> list[Revisao]:
    """As diferenças só contam como revisões da fonte se o pedido for o mesmo da vez anterior."""
    if ficheiro.assinatura_fonte is not None and ficheiro.assinatura_fonte != assinatura_atual:
        return []
    return revisoes


def acrescentar_revisoes(ficheiro: FicheiroSerie, revisoes: list[Revisao]) -> None:
    ficheiro.revisoes.extend(revisoes)
    if len(ficheiro.revisoes) > MAX_REVISOES_GUARDADAS:
        ficheiro.revisoes = ficheiro.revisoes[-MAX_REVISOES_GUARDADAS:]
