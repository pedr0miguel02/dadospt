"""As leis e os outros atos da 1.ª série do Diário da República, com o sumário oficial.

O Diário da República publica, para cada dia, a lista dos atos da 1.ª série (leis, decretos-leis,
portarias, resoluções, decretos do Presidente da República...) num feed RSS, com o sumário de cada
ato. Os textos oficiais não estão protegidos por direitos de autor; entram tal como publicados, com
a ligação para o ato no sítio do Diário da República.

O feed só tem o dia mais recente: cada leitura junta os atos novos aos que já cá estavam e ficam os
dos últimos 60 dias.

Saída: data/parlamento/diario-republica.json.
"""

from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "parlamento" / "diario-republica.json"
FEED = "https://files.diariodarepublica.pt/rss/serie1-html.xml"
DIAS = 60

# Palavras dos nomes dos emissores: o sumário começa na primeira palavra com maiúscula que não seja
# uma destas (o sumário oficial começa quase sempre por um verbo: Aprova, Altera, Nomeia...).
EMISSOR = set("""
Presidência República Assembleia Conselho Ministros Ministério Ministérios Ministro Ministra Gabinete Secretaria Secretário Secretária
Finanças Ambiente Energia Saúde Educação Ciência Inovação Ensino Superior Trabalho Solidariedade Segurança Social Justiça Defesa Nacional
Administração Interna Negócios Estrangeiros Economia Coesão Territorial Agricultura Mar Pescas Florestas Infraestruturas Habitação Cultura
Juventude Desporto Modernização Reforma Estado Região Regional Autónoma Açores Madeira Legislativa Governo Tribunal Constitucional Supremo
Administrativo Fiscal Contas Ministério Público Procuradoria-Geral Provedoria Provedor Banco Portugal Comissão Eleições Nacional
Igualdade Cidadania Assuntos Parlamentares Planeamento Turismo Comércio Serviços Mobilidade Transportes Comunicações Digital Indústria
Emprego Formação Profissional Coordenação Políticas Desenvolvimento Rural Território Ordenamento Obras Públicas Equipamento Social
Presidente Vice-Presidente Alto Comissariado Tecnologia Sociedade Adjunto Adjunta Tribunais Conselho Superior Magistratura Proteção Civil Imigração Integração Migrações Asilo Agência Instituto Direção-Geral
""".split())
LIGACOES = {"de", "da", "do", "das", "dos", "e", "-", "–", "para", "a", "o"}


def separar(descricao: str) -> tuple[str, str]:
    """"Presidência do Conselho de Ministros Altera o..." → ("Presidência do Conselho de Ministros", "Altera o...")."""
    palavras = descricao.split()
    for k, p in enumerate(palavras):
        if k == 0:
            continue
        limpa = p.strip(",.;:()")
        if limpa in LIGACOES or limpa in EMISSOR:
            continue
        if limpa[:1].isupper():
            return " ".join(palavras[:k]).strip(" -–"), " ".join(palavras[k:]).strip()
        break
    return "", descricao.strip()


def ler(xml: str) -> list[dict]:
    raiz = ET.fromstring(xml)
    atos = []
    for it in raiz.iter("item"):
        titulo = re.sub(r"\s+", " ", it.findtext("title") or "").strip()
        desc = re.sub(r"\s+", " ", it.findtext("description") or "").strip()
        url = (it.findtext("link") or "").strip()
        m = re.match(r"^(?P<ato>.+?) - Diário da República (?P<dr>n\.º [^,]+, .*?)Série I de (?P<data>\d{4}-\d{2}-\d{2})", titulo)
        if not m or not url.startswith("https://diariodarepublica.pt/"):
            continue
        ato = m.group("ato").strip()
        mt = re.match(r"^(?P<tipo>.+?) n\.º (?P<num>\S+)$", ato)
        emissor, sumario = separar(desc)
        num = re.match(r"n\.º (\S+?),", m.group("dr"))
        atos.append({
            "id": url.rstrip("/").rsplit("/", 1)[-1],
            "tipo": mt.group("tipo") if mt else ato,
            "numero": mt.group("num") if mt else "",
            "data": m.group("data"),
            "diario": num.group(1) if num else "",
            "suplemento": "Suplemento" in m.group("dr"),
            "emissor": emissor,
            "sumario": sumario,
            "url": url,
        })
    return atos


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    cliente = cliente or Cliente(tempo_limite=60)
    novos = ler(cliente.obter(FEED).texto)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    atos = {a["id"]: a for a in antigo.get("atos", [])}
    antes = len(atos)
    for a in novos:
        atos[a["id"]] = a
    limite = (date.today() - timedelta(days=DIAS)).isoformat()
    lista = sorted((a for a in atos.values() if a["data"] >= limite), key=lambda a: (a["data"], a["id"]), reverse=True)
    if not forcar and len(atos) == antes and antigo.get("atos") == lista:
        print("Diário da República: sem atos novos.")
        return False
    _gravar(SAIDA, {
        "atos": lista,
        "fonte": "Diário da República, 1.ª série",
        "url": "https://diariodarepublica.pt/dr/home",
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Diário da República: {len(lista)} atos ({len(atos) - antes} novos).")
    return True
