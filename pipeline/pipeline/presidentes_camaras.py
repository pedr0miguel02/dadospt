"""O presidente de cada câmara municipal, como aparece na página do concelho no Portal Autárquico da DGAL.

Os presidentes mudam a meio do mandato (renúncias, entradas no Governo, mortes), por isso as 308 páginas leem-se de duas em duas
semanas. Os brasões, que quase nunca mudam, continuam a ler-se à mão (python -m pipeline brasoes), porque são imagens.

Uma página que não responda ou venha sem o nome não apaga o que se sabia: fica o nome anterior. Se faltarem muitas, não se grava nada.

Saída: data/autarquias/presidentes.json: {"verificado", "municipios": {código: {"nome", "pagina"}}}.
"""

from __future__ import annotations

import json
from datetime import date, timedelta

from .brasoes import LISTA, PRESIDENTES, concelhos, presidente_camara
from .financas_locais import Municipios
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

SAIDA = PRESIDENTES
DIAS_ENTRE_LEITURAS = 14
MINIMO = 280  # dos 308 concelhos: com menos páginas lidas, a DGAL estava com problemas e tenta-se de novo na execução seguinte


def juntar(antes: dict[str, dict], lidos: dict[str, dict]) -> tuple[dict[str, dict], list[str]]:
    """Os nomes lidos por cima dos anteriores e a lista do que mudou."""
    mudancas = [f"{c}: {antes[c]['nome']} → {x['nome']}" for c, x in lidos.items() if c in antes and antes[c]["nome"] != x["nome"]]
    return dict(sorted({**antes, **lidos}.items())), mudancas


def recolher(forcar: bool = False, cliente: Cliente | None = None, hoje: date | None = None) -> bool:
    hoje = hoje or date.today()
    anterior = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and anterior.get("verificado") and hoje - date.fromisoformat(anterior["verificado"]) < timedelta(days=DIAS_ENTRE_LEITURAS):
        print("Presidentes de câmara: lidos há menos de duas semanas.")
        return False
    cliente = cliente or Cliente(tempo_limite=60)
    municipios, lidos = Municipios(), {}
    for nome, pagina in concelhos(cliente.obter(LISTA).texto):
        codigo = municipios.codigo(nome)
        try:
            presidente = presidente_camara(cliente.obter(pagina).texto) if codigo else None
        except (FonteIndisponivel, PedidoInvalido):
            continue
        if presidente:
            lidos[codigo] = {"nome": presidente, "pagina": pagina}
    if len(lidos) < MINIMO:
        raise FonteIndisponivel(f"Portal Autárquico: só {len(lidos)} presidentes de câmara lidos")
    juntos, mudancas = juntar(anterior.get("municipios", {}), lidos)
    for m in mudancas:
        print(f"  presidente de câmara novo em {m}")
    SAIDA.write_text(json.dumps({
        "fonte": "Direção-Geral das Autarquias Locais (DGAL), Portal Autárquico",
        "url": LISTA,
        "verificado": hoje.isoformat(),
        "municipios": juntos,
    }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Presidentes de câmara: {len(lidos)} lidos, {len(mudancas)} novos.")
    return bool(mudancas)
