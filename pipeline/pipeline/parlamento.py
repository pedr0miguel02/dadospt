"""Assembleia da República: a composição do Parlamento e as votações das iniciativas da legislatura
atual, a partir dos dados abertos da AR (https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx).

    python -m pipeline parlamento            # só se a última verificação tiver mais de 2 horas (lê-se em todas as recolhas)
    python -m pipeline parlamento --forcar   # verifica já

Lêem-se dois conjuntos de dados, ambos da legislatura mais recente que a AR publica:

- "Informação base": a legislatura, as sessões legislativas, os grupos parlamentares e os deputados
  (com a situação de cada um: efetivo, suplente, suspenso…). Os lugares de cada grupo são os
  deputados em funções (efetivos, efetivos temporários e definitivos) no grupo em que estão.
- "Iniciativas": cada projeto e proposta de lei, de resolução e de deliberação, com os autores, as
  fases e as votações em plenário (resultado e posição de cada grupo, tal como a AR a regista:
  "A Favor: PSD, CH… Contra: PS… Abstenção: …").

Os endereços dos ficheiros mudam: lêem-se das páginas de dados abertos da AR em cada verificação
(a pasta da legislatura mais recente e, dentro dela, o ficheiro JSON). Grava
data/parlamento/legislatura.json, compacto, só com o que o site mostra.

Fonte: Assembleia da República. "Os dados podem ser livremente reutilizados por qualquer instituição
ou pessoa para a criação de novos conteúdos, devendo apenas ser mencionada a fonte (Assembleia da
República)."
"""

from __future__ import annotations

import html
import io
import json
import os
import re
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

from PIL import Image

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "parlamento" / "legislatura.json"
SAIDA_GOVERNO = RAIZ / "data" / "parlamento" / "governo.json"
BASE = "https://www.parlamento.pt"
PAGINA_DADOS = BASE + "/Cidadania/Paginas/DadosAbertos.aspx"
PAGINAS = {
    "base": (BASE + "/Cidadania/Paginas/DAInformacaoBase.aspx", "InformacaoBase"),
    "iniciativas": (BASE + "/Cidadania/Paginas/DAIniciativas.aspx", "Iniciativas"),
}
INTERVALO = timedelta(hours=2)
# As fotografias oficiais dos deputados (as do site da AR), uma por número de cadastro
FOTOS = RAIZ / "data" / "parlamento" / "fotos"
URL_FOTO = "https://app.parlamento.pt/webutils/getimage.aspx?id={id}&type=deputado"
TAMANHO_FOTO = 4 * 1024 * 1024
MAX_FOTOS_NOVAS = 400
# O ficheiro das iniciativas de uma legislatura inteira passa os 100 MB (descomprimido)
TAMANHO_INICIATIVAS = 400 * 1024 * 1024

EFETIVOS = {"Efetivo", "Efetivo Temporário", "Efetivo Definitivo"}
# Votações em plenário que decidem a iniciativa (os requerimentos e as votações na especialidade,
# muitas vezes artigo a artigo, ficam de fora)
FASES_VOTO = {
    "Votação na generalidade": "generalidade",
    "Votação final global": "final global",
    "Votação Deliberação": "deliberação",
    "Votação final": "final",
    "Votação global": "global",
    "Votação novo decreto": "novo decreto",
    "Confirmação do decreto": "confirmação do decreto",
}
FASES_PUBLICACAO = ("Lei (Publicação DR)", "Resolução da AR (Publicação DR)", "Lei Orgânica (Publicação DR)", "Lei Constitucional (Publicação DR)")
POSICOES = {"a favor": "favor", "contra": "contra", "abstenção": "abstencao", "abstencao": "abstencao", "ausência": "ausentes", "ausencia": "ausentes"}

ROMANOS = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}


def romano(t: str) -> int:
    n = 0
    for a, b in zip(t, t[1:] + " "):
        v = ROMANOS.get(a, 0)
        n += -v if ROMANOS.get(b, 0) > v else v
    return n


def pasta_mais_recente(pagina: str) -> tuple[str, str]:
    """A sigla e o endereço da pasta da legislatura mais recente numa página de dados abertos."""
    pastas = re.findall(r'title="Pasta ([IVXLC]+) Legislatura"[^>]*href="([^"]+)"', pagina)
    pastas += [(s, h) for h, s in re.findall(r'href="([^"]+)"[^>]*title="Pasta ([IVXLC]+) Legislatura"', pagina)]
    if not pastas:
        raise ValueError("página sem as pastas das legislaturas")
    sigla, href = max(pastas, key=lambda x: romano(x[0]))
    href = html.unescape(href)
    return sigla, href if href.startswith("http") else BASE + href


def _ler_json(texto: str):
    return json.loads(texto.lstrip("﻿"))


def em_funcoes(base: dict) -> list[dict]:
    """Os deputados em funções (efetivos, efetivos temporários e definitivos), com o grupo parlamentar
    em que estão, o círculo eleitoral e o cargo na Mesa da Assembleia, por ordem alfabética do nome
    parlamentar."""
    res = []
    for dep in base.get("Deputados") or []:
        ativos = [s for s in dep.get("DepSituacao") or [] if not s.get("sioDtFim")]
        if not ativos:
            continue
        atual = max(ativos, key=lambda s: s.get("sioDtInicio") or "")
        if atual.get("sioDes") not in EFETIVOS:
            continue
        gps = sorted(dep.get("DepGP") or [], key=lambda g: g.get("gpDtInicio") or "")
        if not gps:
            continue
        reg = {
            "id": str(int(dep["DepCadId"])) if dep.get("DepCadId") is not None else "",
            "nome": re.sub(r"\s+", " ", dep.get("DepNomeParlamentar") or dep.get("DepNomeCompleto") or "").strip(),
            "grupo": gps[-1].get("gpSigla") or "?",
            "circulo": dep.get("DepCPDes") or "",
        }
        # O cargo na Mesa da Assembleia (Presidente, vice-presidentes, secretários), se o tiver agora
        cargos = [c for c in dep.get("DepCargo") or [] if (c.get("carDes") or "").strip() and not c.get("carDtFim")]
        if cargos:
            c = max(cargos, key=lambda c: c.get("carDtInicio") or "")
            reg["cargo"] = c["carDes"].strip()
            reg["cargo_desde"] = (c.get("carDtInicio") or "")[:10] or None
        res.append(reg)
    return sorted(res, key=lambda d: d["nome"])


def lugares(base: dict) -> dict[str, int]:
    """Deputados em funções por grupo parlamentar."""
    contas: dict[str, int] = {}
    for dep in em_funcoes(base):
        contas[dep["grupo"]] = contas.get(dep["grupo"], 0) + 1
    return contas


def posicoes(detalhe: str | None) -> dict[str, list]:
    """'A Favor: <I>PSD</I>, <I> 6-PS</I>, <I> Ana (PS)</I><BR>Contra: …' → {"favor": ["PSD", "PS:6"], …}.

    Os grupos entram pela sigla; "6-PS" (seis deputados do PS a votar à parte do grupo) entra como
    "PS:6". Os deputados que a AR regista pelo nome, por votarem à parte do grupo, vão para
    "nominais": [["favor", "Ana", "PS"], …]."""
    res: dict[str, list] = {}
    nominais: list[list[str]] = []
    if not detalhe:
        return res
    for parte in re.split(r"<br\s*/?>", detalhe, flags=re.I):
        texto = html.unescape(re.sub(r"<[^>]+>", "", parte)).strip()
        if ":" not in texto:
            continue
        rotulo, itens = texto.split(":", 1)
        chave = POSICOES.get(rotulo.strip().lower())
        if not chave:
            continue
        lista: list[str] = []
        for item in itens.split(","):
            item = item.strip()
            if not item:
                continue
            nome = re.fullmatch(r"(.+?)\s*\(([^()]+)\)", item)
            if nome:
                nominais.append([chave, nome.group(1).strip(), nome.group(2).strip()])
                continue
            m = re.fullmatch(r"(\d+)-(.+)", item)
            lista.append(f"{m.group(2).strip()}:{m.group(1)}" if m else item)
        if lista:
            res[chave] = lista
    if nominais:
        res["nominais"] = nominais
    return res


def autores(ini: dict) -> list[str]:
    gps = [g.get("GP") for g in ini.get("IniAutorGruposParlamentares") or [] if g.get("GP")]
    if gps:
        return list(dict.fromkeys(gps))
    outro = (ini.get("IniAutorOutros") or {}).get("nome")
    if outro == "Deputados":
        deps = [d.get("GP") for d in ini.get("IniAutorDeputados") or [] if d.get("GP")]
        return [f"Deputados ({', '.join(dict.fromkeys(deps))})"] if deps else ["Deputados"]
    return [outro] if outro else []


def iniciativa(ini: dict) -> dict | None:
    eventos = ini.get("IniEventos") or []
    if not eventos:
        return None
    votos = []
    publicada = None
    for ev in eventos:
        fase = ev.get("Fase") or ""
        if fase in FASES_PUBLICACAO and ev.get("DataFase"):
            publicada = max(publicada or "", ev["DataFase"])
        if fase not in FASES_VOTO:
            continue
        for v in ev.get("Votacao") or []:
            if v.get("tipoReuniao") not in (None, "RP") or not v.get("resultado") or not v.get("data"):
                continue
            voto: dict = {"fase": FASES_VOTO[fase], "data": v["data"], "resultado": v["resultado"]}
            if v.get("unanime"):
                voto["unanime"] = True
            voto.update(posicoes(v.get("detalhe")))
            votos.append(voto)
    votos.sort(key=lambda x: x["data"])
    reg: dict = {
        "id": str(ini.get("IniId") or ""),
        "tipo": ini.get("IniDescTipo") or "",
        "nr": str(ini.get("IniNr") or ""),
        "titulo": re.sub(r"\s+", " ", ini.get("IniTitulo") or "").strip(),
        "autores": autores(ini),
        "entrada": min((e.get("DataFase") for e in eventos if e.get("DataFase")), default=None),
    }
    if votos:
        reg["votos"] = votos
    if publicada:
        reg["publicada"] = publicada
    return reg


def foto_pequena(dados: bytes) -> bytes | None:
    """A fotografia oficial (PNG ou JPEG, com centenas de kB) reduzida para o site: WebP com 240
    pixéis de altura, sem metadados. None se não for uma imagem válida."""
    try:
        with Image.open(io.BytesIO(dados)) as im:
            if im.format not in ("PNG", "JPEG") or im.width * im.height > 40_000_000:
                return None
            # Sem fotografia, a AR devolve uma silhueta cinzenta de 90 × 90; as fotografias antigas, muito
            # pequenas, também ficam de fora (no site, aparecem as iniciais)
            if im.height < 150:
                return None
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA")
                fundo = Image.new("RGB", im.size, (255, 255, 255))
                fundo.paste(im, mask=im.getchannel("A"))
                im = fundo
            else:
                im = im.convert("RGB")
            im.thumbnail((360, 240))
            saida = io.BytesIO()
            im.save(saida, "WEBP", quality=80, method=6)
            return saida.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        return None


def recolher_fotos(ids: set[str], cliente: Cliente, pasta: Path = FOTOS, url: str = URL_FOTO, prefixo: str = "") -> int:
    """Descarrega as fotografias que ainda não existem. Devolve quantas ficaram novas. Uma
    fotografia que falhe fica para a execução seguinte (no site, aparecem as iniciais)."""
    pasta.mkdir(parents=True, exist_ok=True)
    novas = 0
    for i in sorted(ids, key=int):
        destino = pasta / f"{prefixo}{i}.webp"
        if destino.exists() or novas >= MAX_FOTOS_NOVAS:
            continue
        try:
            r = cliente.obter(url.format(id=i), tamanho_maximo=TAMANHO_FOTO)
        except Exception as e:  # noqa: BLE001 - uma fotografia em falta não pára a recolha
            print(f"Parlamento: sem fotografia para {i} ({e}).")
            continue
        pequena = foto_pequena(r.conteudo or b"") if r.estado == 200 else None
        if not pequena:
            continue
        destino.write_bytes(pequena)
        os.chmod(destino, 0o644)
        novas += 1
    return novas


def atualizar_governo(cliente: Cliente, agora: datetime) -> None:
    """data/parlamento/governo.json, do Portal do Governo. Se falhar, fica a versão anterior."""
    from . import governo as gov_portal
    try:
        gov = gov_portal.recolher_governo(cliente, FOTOS)
    except Exception as e:  # noqa: BLE001 - o resto da recolha não depende disto
        print(f"Governo: não foi possível ler o Portal do Governo ({str(e)[:200]}); fica a versão anterior.")
        return
    if not gov:
        return
    antigo = json.loads(SAIDA_GOVERNO.read_text(encoding="utf-8")) if SAIDA_GOVERNO.exists() else {}
    novo = {**gov, "fonte": "Portal do Governo", "url": "https://www.portugal.gov.pt/"}
    mudou = {k: v for k, v in antigo.items() if k not in ("ultima_verificacao", "atualizado")} != novo
    _gravar(SAIDA_GOVERNO, {
        **novo,
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ") if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "ultima_verificacao": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    print(f"Governo: {gov['nome']}, {len(gov['membros'])} membros em funções, {len(gov['saidas'])} saídas{'' if mudou else ' (sem alterações)'}.")


def compor(base: dict, iniciativas: list[dict]) -> dict:
    leg = base.get("DetalheLegislatura") or {}
    nomes = {g.get("sigla"): g.get("nome") for g in base.get("GruposParlamentares") or []}
    contas = lugares(base)
    grupos = [{"sigla": s, "nome": nomes.get(s) or s, "lugares": n} for s, n in contas.items()]
    grupos.sort(key=lambda g: (-g["lugares"], g["sigla"]))
    lista = [x for x in (iniciativa(i) for i in iniciativas) if x]
    lista.sort(key=lambda x: (x["entrada"] or "", x["id"]), reverse=True)
    return {
        "legislatura": {
            "sigla": leg.get("sigla"),
            "inicio": leg.get("dtini"),
            "fim": leg.get("dtfim"),
            "sessoes": [
                {"numero": int(s.get("numSessao") or 0), "inicio": s.get("dataInicio"), "fim": s.get("dataFim")}
                for s in sorted(base.get("SessoesLegislativas") or [], key=lambda s: s.get("dataInicio") or "")
            ],
        },
        "grupos": grupos,
        "deputados": sum(contas.values()),
        "lista_deputados": em_funcoes(base),
        "iniciativas": lista,
    }


def juntar_anteriores(dados: dict, antigo: dict) -> dict:
    """As iniciativas desta legislatura que já se conheciam e que o ficheiro deixou de trazer.

    Desde 26 de dezembro de 2026, o ficheiro das iniciativas da XVII Legislatura só tem as da 2.ª sessão legislativa: as
    2164 da 1.ª sessão, e as votações delas, desapareciam do site. Ficam como a Assembleia as publicou da última vez, e
    `anteriores` diz quantas são e de que dia, para o site o indicar. Se o ficheiro voltar a trazê-las, valem as dele."""
    if not antigo.get("iniciativas") or (antigo.get("legislatura") or {}).get("sigla") != dados["legislatura"]["sigla"]:
        return dados
    lidas = {i["id"] for i in dados["iniciativas"]}
    em_falta = [i for i in antigo["iniciativas"] if i["id"] not in lidas]
    if not em_falta:
        return dados
    ate = (antigo.get("anteriores") or {}).get("ate") or (antigo.get("ultima_verificacao") or "")[:10]
    todas = sorted(dados["iniciativas"] + em_falta, key=lambda x: (x["entrada"] or "", x["id"]), reverse=True)
    return {**dados, "iniciativas": todas, "anteriores": {"quantas": len(em_falta), "ate": ate}}


def _gravar(caminho: Path, dados: dict) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=caminho.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    os.chmod(tmp, 0o644)
    os.replace(tmp, caminho)


def recolher(forcar: bool = False, cliente: Cliente | None = None, agora: datetime | None = None) -> bool:
    """Atualiza data/parlamento/legislatura.json. Devolve True se os dados mudaram."""
    agora = agora or datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    verificado = antigo.get("ultima_verificacao")
    if not forcar and verificado and agora - datetime.fromisoformat(verificado.replace("Z", "+00:00")) < INTERVALO:
        print("Parlamento: verificado há menos de 2 horas; nada a fazer.")
        return False
    cliente = cliente or Cliente(tempo_limite=300)
    # O Governo vem de outro site: não depende de a Assembleia responder
    atualizar_governo(cliente, agora)
    from .parlamento_ficheiros import ficheiro

    ficheiros = {}
    sigla_leg = None
    for chave, (pagina, prefixo) in PAGINAS.items():
        # (a página que lista os ficheiros recusa pedidos automáticos desde 17 dez. 2026: ver parlamento_ficheiros.py)
        sigla, url = ficheiro(cliente, pagina, prefixo)
        sigla_leg = sigla_leg or sigla
        if sigla != sigla_leg:
            raise ValueError(f"legislaturas diferentes nas duas páginas ({sigla_leg} e {sigla})")
        maximo = TAMANHO_INICIATIVAS if chave == "iniciativas" else None
        ficheiros[chave] = _ler_json(cliente.obter(url, tamanho_maximo=maximo).texto)
    dados = juntar_anteriores(compor(ficheiros["base"], ficheiros["iniciativas"]), antigo)
    # Verificações mínimas: a AR tem 230 deputados; uma resposta truncada ou mudada não entra
    if not 200 <= dados["deputados"] <= 230 or len(dados["grupos"]) < 2:
        raise ValueError(f"composição inesperada: {dados['deputados']} deputados em {len(dados['grupos'])} grupos")
    # Fotografias dos deputados em funções
    ids = {d["id"] for d in dados["lista_deputados"] if d.get("id")}
    novas = recolher_fotos(ids, cliente)
    for d in dados["lista_deputados"]:
        d["foto"] = bool(d.get("id")) and (FOTOS / f"{d['id']}.webp").exists()
    if novas:
        print(f"Parlamento: {novas} fotografias novas.")
    mudou = {k: v for k, v in antigo.items() if k not in ("ultima_verificacao", "atualizado")} != {**dados, "fonte": "Assembleia da República", "url": PAGINA_DADOS}
    saida = {
        **dados,
        "fonte": "Assembleia da República",
        "url": PAGINA_DADOS,
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ") if mudou or not antigo.get("atualizado") else antigo["atualizado"],
        "ultima_verificacao": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    _gravar(SAIDA, saida)
    from . import parlamento_extra
    parlamento_extra.atualizar(
        cliente, ficheiros["iniciativas"], sigla_leg, dados["lista_deputados"], agora, SAIDA.parent, _gravar,
        parlamento_extra.areas_do_governo(SAIDA_GOVERNO), dados["iniciativas"],
    )
    votos = sum(len(i.get("votos", [])) for i in dados["iniciativas"])
    print(f"Parlamento: legislatura {sigla_leg}, {dados['deputados']} deputados, {len(dados['iniciativas'])} iniciativas, {votos} votações{' (sem alterações)' if not mudou else ''}.")
    return mudou
