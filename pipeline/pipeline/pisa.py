"""O PISA (página /pisa): o que sabem os alunos de 15 anos em leitura, matemática e ciências, desde 2000.

OCDE, PISA 2025 Results (Volume I), quadros do anexo B1 em Excel (stat.link; CC BY 4.0). O PISA só sai de quatro em quatro anos (o próximo é o de
2029): corre‑se à mão, `python -m pipeline.pisa`, e não faz parte das recolhas de todos os dias.
Saída: data/temas/pisa.json.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from .folhas import Livro
from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "pisa.json"
FICHEIROS = {"medias": "mrq53f", "sexo": "68stqn", "origem": "k68msa"}
CICLOS = [2000, 2003, 2006, 2009, 2012, 2015, 2018, 2022, 2025]
# disciplina: quadros das médias, dos níveis em 2025, dos níveis por edição, das raparigas, dos rapazes e dos quartos de origem
QUADROS = {"ciencias": (36, 10, 33, 23, 24, 22), "leitura": (37, 11, 34, 26, 27, 23), "matematica": (38, 12, 35, 29, 30, 24)}
PAISES = {
    "OECD average": ("OCDE", "Média da OCDE"), "OECD average-23": ("OCDE23", "Média de 23 países da OCDE"), "Argentina": ("AR", "Argentina"), "Armenia": ("AM", "Arménia"), "Australia": ("AU", "Austrália"), "Austria": ("AT", "Áustria"), "Azerbaijan": ("AZ", "Azerbaijão"), "Belgium": ("BE", "Bélgica"),
    "Brazil": ("BR", "Brasil"), "Brunei Darussalam": ("BN", "Brunei"), "Bulgaria": ("BG", "Bulgária"), "Cambodia": ("KH", "Camboja"), "Canada": ("CA", "Canadá"), "Chile": ("CL", "Chile"), "Colombia": ("CO", "Colômbia"), "Costa Rica": ("CR", "Costa Rica"), "Croatia": ("HR", "Croácia"), "Cyprus": ("CY", "Chipre"),
    "Czechia": ("CZ", "Chéquia"), "Denmark": ("DK", "Dinamarca"), "Dominican Republic": ("DO", "República Dominicana"), "Dushanbe (Tajikistan)": ("TJ", "Duchambé (Tajiquistão)"), "Ecuador": ("EC", "Equador"), "El Salvador": ("SV", "Salvador"), "Estonia": ("EE", "Estónia"), "Finland": ("FI", "Finlândia"), "France": ("FR", "França"),
    "Georgia": ("GE", "Geórgia"), "Germany": ("DE", "Alemanha"), "Greece": ("GR", "Grécia"), "Guatemala": ("GT", "Guatemala"), "Hong Kong (China)": ("HK", "Hong Kong"), "Hungary": ("HU", "Hungria"), "Iceland": ("IS", "Islândia"), "Indonesia": ("ID", "Indonésia"), "Ireland": ("IE", "Irlanda"), "Israel": ("IL", "Israel"), "Italy": ("IT", "Itália"),
    "Japan": ("JP", "Japão"), "Jordan": ("JO", "Jordânia"), "Kazakhstan": ("KZ", "Cazaquistão"), "Kenya": ("KE", "Quénia"), "Korea": ("KR", "Coreia do Sul"), "Kosovo": ("XK", "Kosovo"), "Kurdistan Region (Iraq)": ("KRD", "Curdistão (Iraque)"), "Kyrgyzstan": ("KG", "Quirguistão"), "Latvia": ("LV", "Letónia"), "Lebanon": ("LB", "Líbano"),
    "Lithuania": ("LT", "Lituânia"), "Luxembourg": ("LU", "Luxemburgo"), "Macao (China)": ("MO", "Macau"), "Malaysia": ("MY", "Malásia"), "Malta": ("MT", "Malta"), "Mauritius": ("MU", "Maurícia"), "Mexico": ("MX", "México"), "Moldova": ("MD", "Moldávia"), "Mongolia": ("MN", "Mongólia"), "Montenegro": ("ME", "Montenegro"), "Morocco": ("MA", "Marrocos"),
    "Netherlands": ("NL", "Países Baixos"), "New Zealand": ("NZ", "Nova Zelândia"), "North Macedonia": ("MK", "Macedónia do Norte"), "Norway": ("NO", "Noruega"), "Palestinian Authority": ("PS", "Palestina"), "Paraguay": ("PY", "Paraguai"), "Peru": ("PE", "Peru"), "Philippines": ("PH", "Filipinas"), "Poland": ("PL", "Polónia"), "Portugal": ("PT", "Portugal"),
    "Qatar": ("QA", "Catar"), "Romania": ("RO", "Roménia"), "Rwanda": ("RW", "Ruanda"), "Saudi Arabia": ("SA", "Arábia Saudita"), "Serbia": ("RS", "Sérvia"), "Singapore": ("SG", "Singapura"), "Slovak Republic": ("SK", "Eslováquia"), "Slovenia": ("SI", "Eslovénia"), "Spain": ("ES", "Espanha"), "Sweden": ("SE", "Suécia"), "Switzerland": ("CH", "Suíça"),
    "Chinese Taipei": ("TW", "Taiwan"), "Thailand": ("TH", "Tailândia"), "Türkiye": ("TR", "Turquia"), "Ukrainian regions (17 of 27)": ("UA", "Ucrânia (17 de 27 regiões)"), "United Arab Emirates": ("AE", "Emirados Árabes Unidos"), "United Kingdom": ("GB", "Reino Unido"), "United States": ("US", "Estados Unidos"), "Uruguay": ("UY", "Uruguai"),
    "Uzbekistan": ("UZ", "Usbequistão"), "Viet Nam": ("VN", "Vietname"), "Zambia": ("ZM", "Zâmbia"), "Albania": ("AL", "Albânia"), "B-S-J-Z (China)": ("CNB", "China (quatro províncias)"),
}
OCDE = "AU AT BE CA CL CO CR CZ DK EE FI FR DE GR HU IS IE IL IT JP KR LV LT LU MX NL NZ NO PL PT SK SI ES SE CH TR GB US".split()


def valor(r: list, j: int) -> float | None:
    try:
        return round(float(r[j]), 1)
    except (TypeError, ValueError, IndexError):
        return None  # «m»: o país não entrou nessa edição; «c» ou «w»: poucos alunos ou dado retirado


def linhas(livro: Livro, serie: str, n: int) -> tuple[list, list, dict[str, list], set[str]]:
    """(cabeçalho de cima, cabeçalho de baixo, país → linha, países com asterisco) de um quadro."""
    q = list(livro.linhas(f"Table I.B1.2{serie}.{n}"))
    paises, reserva = {}, set()
    for r in q[9:]:
        nome = str(r[0] or "").strip() if r else ""
        limpo = nome.rstrip("*¹²³ ").strip()
        if limpo in PAISES:
            c = PAISES[limpo][0]
            paises[c] = r
            if nome.endswith("*"):
                reserva.add(c)
    return q[6], q[7], paises, reserva


def por_ciclo(cabecalho: list, de: int = 0) -> dict[int, int]:
    """Ano → coluna, pelos títulos «PISA 2015»; param nas colunas das diferenças entre edições."""
    saida: dict[int, int] = {}
    for j, x in enumerate(cabecalho):
        m = re.search(r"PISA (20\d\d)\s*$", str(x or "").strip())
        if m and int(m[1]) not in saida and "hange" not in str(x):
            saida[int(m[1])] = j
    return saida


def ler(livros: dict[str, Livro]) -> dict:
    d: dict = {"ciclos": CICLOS, "disciplinas": {}, "nomes": {}, "ocde": OCDE, "reserva": []}
    for k, (medias, niveis, extremos, raparigas, rapazes, origem) in QUADROS.items():
        _, baixo, linha, reserva = linhas(livros["medias"], "a", medias)
        cols = por_ciclo(baixo)
        dd = {"media": {c: [valor(r, cols[a]) if a in cols else None for a in CICLOS] for c, r in linha.items()}, "erro": {c: valor(r, cols[2025] + 1) for c, r in linha.items()}}
        d["reserva"] = sorted(set(d["reserva"]) | reserva)
        _, _, linha, _ = linhas(livros["medias"], "a", niveis)
        n = sum(1 for x in linhas(livros["medias"], "a", niveis)[1] if x)
        dd["niveis"] = {c: [valor(r, 1 + 2 * j) for j in range(n)] for c, r in linha.items()}
        cima, _, linha, _ = linhas(livros["medias"], "a", extremos)
        cols = por_ciclo(cima)
        dd["extremos"] = {c: [[valor(r, cols[a]), valor(r, cols[a] + 2)] if a in cols and valor(r, cols[a]) is not None else None for a in CICLOS] for c, r in linha.items()}
        for nome, quadro in (("raparigas", raparigas), ("rapazes", rapazes)):
            cima, _, linha, _ = linhas(livros["sexo"], "c", quadro)
            cols = por_ciclo(cima)
            dd[nome] = {c: [valor(r, cols[a]) if a in cols else None for a in CICLOS] for c, r in linha.items()}
        cima, _, linha, _ = linhas(livros["origem"], "b", origem)
        cols = por_ciclo(cima)
        dd["origem"] = {c: [[valor(r, cols[a] + 2 * j) for j in range(4)] if a in cols and valor(r, cols[a]) is not None else None for a in CICLOS] for c, r in linha.items()}
        # Só ficam os países com algum valor em 2025, e as médias da OCDE
        for t in dd:
            dd[t] = {c: v for c, v in dd[t].items() if dd["media"].get(c, [None])[-1] is not None}
        d["disciplinas"][k] = dd
    vistos = {c for x in d["disciplinas"].values() for c in x["media"]}
    d["nomes"] = {c: n for c, n in PAISES.values() if c in vistos}
    return d


def conferir(d: dict) -> None:
    for k, x in d["disciplinas"].items():
        pt = x["media"]["PT"]
        if len(x["media"]) < 80 or any(v is None for v in pt[3:]) or not 430 < pt[-1] < 520:
            raise ValueError(f"PISA, {k}: {len(x['media'])} países e Portugal com {pt}")
        if abs(sum(x["niveis"]["PT"]) - 100) > 0.6 or abs(sum(x["niveis"]["PT"][-2:]) - x["extremos"]["PT"][-1][1]) > 0.2:
            raise ValueError(f"PISA, {k}: os níveis de Portugal não dão cem")
        q = x["origem"]["PT"][-1]
        if q != sorted(q) or None in x["raparigas"]["PT"][-4:]:
            raise ValueError(f"PISA, {k}: faltam as origens ou os sexos")


def principal(pasta: str | None = None) -> None:
    http = Cliente(tempo_limite=120)
    livros = {k: Livro(Path(pasta, f"{f}.xlsx").read_bytes() if pasta else http.obter(f"https://stat.link/{f}", tamanho_maximo=30_000_000).conteudo) for k, f in FICHEIROS.items()}
    d = {"fonte": "OCDE, PISA 2025 Results (Volume I)", "url": "https://stat.link/mrq53f", **ler(livros)}
    conferir(d)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    principal(sys.argv[1] if len(sys.argv) > 1 else None)
