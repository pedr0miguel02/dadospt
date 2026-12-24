"""Cursos superiores: notas de entrada, por onde se entra, o que acontece um ano depois, conclusão, notas finais e desemprego registado.

A Direção-Geral de Estatísticas da Educação e Ciência publica todos os anos, no portal InfoCursos, a base de dados completa em XLSX, com
uma folha por indicador e uma linha por curso. Lê-se a edição mais recente; as notas de entrada de anos anteriores vêm das edições mais
antigas (cada uma traz seis anos). A área de estudo e o distrito não estão na base de dados, só na pesquisa do portal: ficam em
catalogo/cursos-areas.json. Valores tal como publicados.

Saída: data/temas/cursos.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .folhas import Livro
from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "temas" / "cursos.json"
MAPA = RAIZ / "catalogo" / "cursos-areas.json"
BASE = "https://infocursos.medu.pt/"
GRAUS = {"CTeSP": "T", "Licenciatura 1.º ciclo": "L", "Preparatórios de Licenciatura 1.º ciclo": "L", "Mestrado Integrado": "I", "Preparatórios de Mestrado Integrado": "I", "Mestrado 2.º ciclo": "M"}
# Folha → chave na saída e as colunas que se guardam, pela ordem
FOLHAS = {
    "via": ("Formas Ingresso", ["NumeroInscritosPrimeiroAnoPrimeiraVez2AnosRaides", "PercentagemOpcao1ConcursoNacional", "PercentagemOpcao2ConcursoNacional", "PercentagemConcursoLocalouInstitucional",
                               "PercentagemOutrosRegimeGeral", "PercentagemMudancaCurso", "PercentagemProvasMaiores23Anos", "PercentagemOutrosRegimes"]),
    "depois": ("Situacao Apos 1 Ano", ["NumeroInscritosPrimeiroAnoPrimeiraVez2Anos", "PercentagemDiplomadosCurso", "PercentagemInscritosMesmoEstabelecimentoCurso", "PercentagemOutroCursoMesmoEstabelecimento",
                                       "PercentagemNoutroEstabelecimento", "PercentagemNaoEncontradosEnsinoSuperior"]),
    "finais": ("Classificacoes Finais", ["NumeroDiplomados2AnosRaides", "NotaFinalMedia", *(f"PercentagemNota{n}" for n in range(10, 21))]),
    "sexo": ("Inscritos por Sexo", ["NumeroInscritos", "NumeroHomens", "NumeroMulheres"]),
    "origem": ("Inscritos por Nacionalidade", ["NumeroPortugueses", "NumeroEstrangeiros"]),
    "idades": ("Inscritos por Idade", ["Numero1_18Anos", "Numero19Anos", "Numero20Anos", "Numero21Anos", "Numero22Anos", "Numero23Anos", "Numero24Anos", "Numero25_27Anos", "Numero28_30Anos", "Numero31_39Anos", "Numero40_99Anos"]),
    "fim": ("Taxa de Conclusao", ["NumeroInscritosPrimeiroAnoPrimeiraVez", "PercentagemConclusaoTempoEsperado", "PercentagemConclusaoTempoEsperadoMaisUmAno", "PercentagemConclusaoTempoEsperadoMaisTresAnos", "DuracaoCurso"]),
}


def numero(x: object) -> float | int | None:
    if x is None or x == "":
        return None
    try:
        v = float(str(x).replace(",", "."))
    except ValueError:
        return None
    return int(v) if v == int(v) else round(v, 2)


def tabela(livro: Livro, folha: str) -> tuple[list[str], dict[str, dict[str, object]]]:
    """O cabeçalho e as linhas de uma folha, pela chave estabelecimento-unidade-curso."""
    cab: list[str] = []
    linhas: dict[str, dict[str, object]] = {}
    for r in livro.linhas(folha):
        if not cab:
            if r and r[0] == "Estabelecimento":
                cab = [str(c or "").strip() for c in r]
            continue
        d = dict(zip(cab, r))
        if d.get("CodigoCurso"):
            linhas.setdefault("-".join(str(d[c]).strip() for c in ("CodigoEstabelecimento", "CodigoUnidadeOrganica", "CodigoCurso")), d)
    if not cab:
        raise ValueError(f"folha «{folha}» sem cabeçalho")
    return cab, linhas


def notas(livros: list[Livro]) -> tuple[list[int], dict[str, dict[int, list]]]:
    """Nota média de entrada, percentil e colocados pelo concurso nacional, por ano: a edição mais recente vence."""
    saida: dict[str, dict[int, list]] = {}
    anos: set[int] = set()
    for livro in livros:  # da mais antiga para a mais recente
        cab, linhas = tabela(livro, "Percentil Entrada")
        dos = [int(m.group(1)) for c in cab if (m := re.fullmatch(r"NotaIngressoMedia(\d{4})", c))]
        anos.update(dos)
        for k, d in linhas.items():
            for a in dos:
                v = [numero(d.get(f"{c}{a}")) for c in ("NotaIngressoMedia", "PercentilMedio", "NumeroMatriculadosCNA")]
                if v[0] is not None:
                    saida.setdefault(k, {})[a] = v
    return sorted(anos), saida


def montar(livros: list[Livro], mapa: dict) -> dict:
    atual = livros[-1]
    folhas = {chave: (tabela(atual, nome)[1], cols) for chave, (nome, cols) in FOLHAS.items()}
    _, desemprego = tabela(atual, "Desemprego Registado")
    cab_i, inscritos = tabela(atual, "Numero Inscritos")
    letivos = [c for c in cab_i if re.fullmatch(r"\d{4}/\d{4}", c)]
    anos, entradas = notas(livros)
    escolas: dict[str, list] = {}
    cursos = []
    for k, d in folhas["sexo"][0].items():
        grau = GRAUS.get(str(d.get("Grau") or ""))
        if not grau:
            raise ValueError(f"grau desconhecido: {d.get('Grau')}")
        e, u, _ = k.split("-", 2)
        escolas.setdefault(f"{e}-{u}", [str(d["Estabelecimento"]).strip(), str(d["UnidadeOrganica"]).strip(), 1 if d["Natureza"] == "Público" else 0, 1 if d["TipoEnsino"] == "Universitário" else 0])
        area, distrito = mapa["cursos"].get(k, [-1, -1])
        c: dict[str, object] = {"id": k, "nome": re.sub(r"\s+", " ", str(d["NomeCurso"])).strip(), "grau": grau, "area": area, "distrito": distrito}
        if k in entradas:
            c["notas"] = [entradas[k].get(a) for a in anos]
        for chave, (linhas, cols) in folhas.items():
            v = [numero(linhas.get(k, {}).get(col)) for col in cols]
            if any(v[1:]) and v[0] != 0:
                c[chave] = v
        x = desemprego.get(k)
        # O portal só dá a percentagem como fiável quando a amostra é aceite
        if x and str(x.get("AmostraAceite")) == "Sim" and numero(x.get("TaxaDesempregoRegistadoCurso")) is not None:
            c["desemprego"] = [numero(x["NumeroDiplomadosCurso"]), numero(x["TaxaDesempregoRegistadoCurso"])]
        if k in inscritos:
            c["inscritos"] = [numero(inscritos[k].get(a)) for a in letivos]
        cursos.append(c)
    letivo = next(str(d["AnoLetivo"]) for d in folhas["sexo"][0].values() if d.get("AnoLetivo"))
    return {"anos": anos, "letivo": letivo, "letivos": letivos, "areas": mapa["areas"], "distritos": mapa["distritos"], "escolas": escolas, "cursos": cursos}


def conferir(d: dict) -> None:
    com = [c for c in d["cursos"] if "notas" in c and c["notas"][-1]]
    if len(d["cursos"]) < 3500 or len(com) < 800:
        raise ValueError(f"base incompleta: {len(d['cursos'])} cursos, {len(com)} com nota de entrada no último ano")
    if any(not 9 <= c["notas"][-1][0] <= 20 for c in com):
        raise ValueError("nota de entrada fora da escala de 0 a 20")
    sem = sum(c["area"] < 0 for c in d["cursos"])
    if sem > len(d["cursos"]) * 0.2:
        print(f"::warning::{sem} cursos sem área de estudo: falta atualizar catalogo/cursos-areas.json")


def recolher(forcar: bool = False) -> bool:
    http = Cliente(tempo_limite=180)
    pagina = http.obter(BASE + "bds.asp").texto
    anos = sorted({int(a) for a in re.findall(r"Infocursos_(\d{4})\.xlsx", pagina)})
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    m = re.search(r"\(?Atualizada em (\d\d/\d\d/\d{4})", pagina)
    marca = f"{anos[-1]} {m.group(1) if m else ''}".strip()
    if antes.get("edicao") == marca and not forcar:
        print("Cursos superiores: sem edição nova.")
        return False
    # Cada edição traz seis anos de notas: chegam as de há oito, há cinco e a mais recente
    escolhidas = [a for a in (anos[-1] - 8, anos[-1] - 5) if a in anos and a >= 2018] + [anos[-1]]
    livros = [Livro(http.obter(f"{BASE}Infocursos_{a}.xlsx").conteudo) for a in escolhidas]
    dados = montar(livros, json.loads(MAPA.read_text(encoding="utf-8")))
    conferir(dados)
    dados = {"edicao": marca, "fonte": "DGEEC, InfoCursos", "url": BASE + "bds.asp", "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **dados}
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Cursos superiores: {len(dados['cursos'])} cursos, notas de {dados['anos'][0]} a {dados['anos'][-1]}.")
    return True
