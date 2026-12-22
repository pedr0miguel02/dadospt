"""O património que as entidades públicas doaram: um registo por doação (Inspeção-Geral de Finanças, Lei n.º 64/2013, em dados.gov.pt).

A mesma lei e as mesmas páginas das subvenções (ver subvencoes.py), noutro ficheiro ODS, pequeno. As pessoas singulares nunca se
identificam: nem o nome, nem o NIF, nem o texto da finalidade. O tipo de bem não vem na lista: tira-se das palavras da finalidade, por
regras fixas (TIPOS); o que não encaixa fica em «outros».

Saída: data/temas/doacoes.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile

from .rede import Cliente
from .subvencoes import API, limpar, linhas, natureza, valor

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "doacoes.json"
# Pela ordem em que se experimentam
TIPOS = [
    ("consumo", r"combust[íi]vel para|gas[óo]leo"),
    ("imoveis", r"terreno|parcela|\blote\b|im[óo]ve[li]s?|pr[ée]dio|edif[íi]cio|superf[íi]cie|escola desa|artigos? (r[úu]stico|urbano|\d)|matriz predial|espa[çc]o f[íi]sico|ced[êe]ncia de espa[çc]o|quartel|constru[çc][ãa]o d[aeo]|ampliar as instala|sede da associa"),
    ("viaturas", r"viatura|ve[íi]culo|autocarro|trator|ambul[âa]ncia|contentor|unidade m[óo]vel"),
    ("consumo", r"combust[íi]vel|gas[óo]leo|gasolina|produtos alimentares|em esp[ée]cie|m[ãa]o de obra|materia(l|is) de constru|vouchers?|refei[çc]"),
    ("equipamento", r"equipament|inform[áa]tic|computador|mobili[áa]rio|m[áa]quina|ventilador|desfibrilha|extintor|beliche|material|bens|cadeira|mesa|tendas?|adufe|livro|palco|impressora|quadro|panelas|sucata|madeira|veda[çc]|arm[áa]rio|bancada|chap[ée]u|\btela\b|bombo|m[óo]veis|televis|dossi|equipar"),
]


def tipo_de_bem(finalidade: str) -> str:
    return next((t for t, r in TIPOS if re.search(r, finalidade, re.I)), "outros")


def data_iso(t: str) -> str | None:
    if m := re.match(r"(\d{4})-(\d\d)-(\d\d)", t or ""):
        return m[0]
    if m := re.match(r"(\d\d?)/(\d\d?)/(\d{4})", t or ""):
        return f"{m[3]}-{int(m[2]):02d}-{int(m[1]):02d}"
    return None


def ler(caminho: str, ano: str) -> list[dict]:
    out = []
    for r in linhas(caminho):
        if len(r) < 7 or not re.fullmatch(r"\d{9}", r[0].strip()):
            continue
        n, f = natureza(r[2]), limpar(r[6])
        d = {"ano": int(ano), "de": limpar(r[1]), "valor": round(valor(r[4]) or 0, 2), "data": data_iso(r[5]), "tipo": tipo_de_bem(f)}
        out.append(d | ({"pessoa": True} if n == "s" else {"para": limpar(r[3]), "fim": f} | ({"fora": True} if n == "e" else {})))
    return out


def conferir(doacoes: list[dict]) -> None:
    anos = {d["ano"] for d in doacoes}
    if len(anos) < 6 or len(doacoes) < 280:
        raise ValueError(f"{len(doacoes)} doações em {len(anos)} anos")
    if max(d["valor"] for d in doacoes) > 20_000_000:
        raise ValueError("valor estranho numa doação")
    if any(d.get("pessoa") and ("para" in d or "fim" in d) for d in doacoes):
        raise ValueError("uma pessoa singular ficou identificada")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=90)
    j = json.loads(http.obter(API, params={"q": "listas de subvenções e benefícios públicos e de doações", "page_size": "30"}).texto)
    fontes: dict[str, str] = {}
    for x in j["data"]:
        m = re.search(r"Listas de subvenções.*Ano (20\d\d)", x["title"])
        r = next((r for r in x["resources"] if re.search(r"doac", r["title"], re.I) and r["url"].lower().endswith(".ods")), None)
        if m and r and "Finanças" in ((x.get("organization") or {}).get("name") or ""):
            fontes[m[1]] = r["url"]
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes.get("ficheiros") == fontes and not forcar:
        print("Doações: sem ficheiros novos.")
        return False
    doacoes: list[dict] = []
    for ano, url in sorted(fontes.items()):
        with NamedTemporaryFile(suffix=".ods") as tmp:
            tmp.write(http.obter(url).conteudo)
            tmp.flush()
            doacoes += ler(tmp.name, ano)
    conferir(doacoes)
    SAIDA.write_text(json.dumps({"fonte": "Inspeção-Geral de Finanças", "pagina": "https://dados.gov.pt/pt/organizations/inspecao-geral-de-financas/", "ficheiros": fontes,
                                 "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "doacoes": doacoes}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Doações: {len(doacoes)}, de {min(fontes)} a {max(fontes)}.")
    return True
