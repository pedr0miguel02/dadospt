"""Pedidos às fontes: tempos limite, novas tentativas controladas e boa educação.

- 10 s para ligar, 30 s para a resposta.
- Até 3 novas tentativas (≈2 s, 8 s, 30 s), só para erros temporários:
  tempo esgotado, falha de ligação, 429 e 5xx. Nunca para 4xx (erro nosso).
- Respeita o cabeçalho Retry-After.
- Um pedido de cada vez, com uma pausa mínima entre pedidos ao mesmo servidor.
- Um pedido que já esperou ESPERA_TOTAL_MAXIMA segundos não se repete.
- Um servidor a que não se conseguiu ligar em FALHAS_ATE_DESISTIR pedidos seguidos (ou que ficou sem
  responder no dobro deles) não se volta a consultar nesta execução: as máquinas do GitHub às vezes não conseguem ligar ao INE, e esperar por cada
  série gastava meia hora. As séries ficam para a execução seguinte.
- Redirecionamentos só em https e só para o mesmo servidor ou para uma das fontes
  oficiais conhecidas (no máximo 3).
- Respostas maiores do que TAMANHO_MAXIMO são recusadas, para uma fonte avariada não
  esgotar a memória da execução.
"""

from __future__ import annotations

import os
import ssl
import time
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit

import httpx

TEMPO_LIMITE = httpx.Timeout(30.0, connect=10.0)
ESPERAS = (2.0, 8.0, 30.0)
ESPERA_MAXIMA_RETRY_AFTER = 120.0
PAUSA_ENTRE_PEDIDOS = 1.0
ESPERA_TOTAL_MAXIMA = 240.0
FALHAS_ATE_DESISTIR = 3
ESTADOS_TEMPORARIOS = {429, 500, 502, 503, 504}
MAXIMO_REDIRECIONAMENTOS = 3
TAMANHO_MAXIMO = 64 * 1024 * 1024  # bytes, já descomprimidos
SERVIDORES_OFICIAIS = frozenset({
    "www.ine.pt",
    "ine.pt",
    "bpstat.bportugal.pt",
    "ec.europa.eu",
    "data-api.ecb.europa.eu",
    "api.worldbank.org",
    "www.parlamento.pt",
    "app.parlamento.pt",
    "portugal.gov.pt",
    "www.portugal.gov.pt",
    "dados.gov.pt",
    "www.presidencia.pt",
    "api.ipma.pt",
    "portalautarquico.dgal.gov.pt",
    "presidencia.pt",
    "www.tribunalconstitucional.pt",
    # Sítios oficiais dos partidos (símbolos atuais)
    "ps.pt", "www.psd.pt", "iniciativaliberal.pt", "partidolivre.pt", "www.pan.com.pt", "mpt.pt", "voltportugal.org",
})

CONTACTO = os.environ.get("CONTACTO_PROJETO", "contacto-por-definir")
USER_AGENT = f"Lusometro/0.1 (dados publicos; {CONTACTO})"


class FonteIndisponivel(RuntimeError):
    """A fonte não respondeu de forma utilizável depois das tentativas."""


class PedidoInvalido(RuntimeError):
    """A fonte recusou o pedido (4xx): o código ou os parâmetros estão errados."""


class RedirecionamentoRecusado(PedidoInvalido):
    """A fonte mandou seguir para um endereço fora das fontes oficiais ou sem https."""


def _verificar_redirecionamento(resposta: httpx.Response) -> None:
    if not resposta.has_redirect_location:
        return
    destino = resposta.url.join(resposta.headers["Location"])
    origem = resposta.url.host
    # A ERC publica as listas de registos como folhas do Google: a exportação responde de um servidor de conteúdos do próprio Google
    folha_google = origem == "docs.google.com" and destino.host.endswith(".googleusercontent.com")
    if destino.scheme != "https" or (destino.host != origem and destino.host not in SERVIDORES_OFICIAIS and not folha_google):
        raise RedirecionamentoRecusado(f"{resposta.url} redireciona para {destino}: recusado")


@dataclass
class Resposta:
    estado: int
    texto: str
    cabecalhos: dict[str, str]
    url: str
    conteudo: bytes = b""             # a resposta tal como chegou (para ficheiros binários, ex.: Excel)

    @property
    def nao_modificado(self) -> bool:
        return self.estado == 304


# Pedidos seguidos sem resposta, por servidor (para todos os clientes da mesma execução)
_SEM_RESPOSTA: dict[str, float] = {}


class Cliente:
    def __init__(self, transporte: httpx.BaseTransport | None = None, dormir=time.sleep, tempo_limite: float | None = None, verificar: ssl.SSLContext | bool = True):
        """`tempo_limite`: segundos de espera pela resposta, para pedidos sabidamente lentos
        (ex.: o catálogo completo do INE); por omissão, TEMPO_LIMITE.
        `verificar`: um contexto com mais certificados de confiança, para um servidor que não envie a cadeia completa."""
        self._http = httpx.Client(
            timeout=httpx.Timeout(tempo_limite, connect=10.0) if tempo_limite else TEMPO_LIMITE,
            headers={"User-Agent": USER_AGENT, "Accept-Encoding": "gzip"},
            follow_redirects=True,
            max_redirects=MAXIMO_REDIRECIONAMENTOS,
            event_hooks={"response": [_verificar_redirecionamento]},
            transport=transporte,
            verify=verificar,
        )
        self._dormir = dormir
        self._sem_resposta = _SEM_RESPOSTA if transporte is None else {}  # nos testes, cada cliente conta por si
        self._ultimo_pedido: dict[str, float] = {}

    def fechar(self) -> None:
        self._http.close()

    def __enter__(self) -> "Cliente":
        return self

    def __exit__(self, *_: object) -> None:
        self.fechar()

    def esperar(self, segundos: float) -> None:
        """Pausa antes de uma nova tentativa pedida por um adaptador (nos testes, não espera)."""
        self._dormir(segundos)

    def _pausa_por_servidor(self, url: str) -> None:
        servidor = urlsplit(url).netloc
        anterior = self._ultimo_pedido.get(servidor)
        if anterior is not None:
            falta = PAUSA_ENTRE_PEDIDOS - (time.monotonic() - anterior)
            if falta > 0:
                self._dormir(falta)
        self._ultimo_pedido[servidor] = time.monotonic()

    def obter(self, url: str, params: dict | None = None, cabecalhos: dict | None = None, tamanho_maximo: int | None = None,
              corpo_json: dict | None = None, formulario: dict | None = None) -> Resposta:
        """`tamanho_maximo`: para os poucos ficheiros que se sabe serem maiores do que TAMANHO_MAXIMO
        (ex.: as iniciativas de uma legislatura inteira, na Assembleia da República).
        `corpo_json`: para as poucas consultas que só se fazem por POST e não mudam nada no servidor
        (ex.: a lista de ficheiros do serviço de descarga da Agência Europeia do Ambiente).
        `formulario`: o mesmo, para as pesquisas que só aceitam os campos de um formulário (ex.: a do Portal BASE)."""
        ultimo_erro = "sem resposta"
        servidor = urlsplit(url).netloc
        if self._sem_resposta.get(servidor, 0) >= FALHAS_ATE_DESISTIR:
            raise FonteIndisponivel(f"{url}: {servidor} não respondeu aos últimos pedidos; não se voltou a consultar nesta execução")
        inicio, feitas, falha = time.monotonic(), 0, 0.0
        for tentativa in range(len(ESPERAS) + 1):
            feitas += 1
            self._pausa_por_servidor(url)
            try:
                r, texto, conteudo = self._pedir(url, params, cabecalhos, tamanho_maximo or TAMANHO_MAXIMO, corpo_json, formulario)
            except httpx.TooManyRedirects as e:
                raise RedirecionamentoRecusado(f"{url}: demasiados redirecionamentos") from e
            except httpx.RequestError as e:
                ultimo_erro = f"{type(e).__name__}: {e}"
                falha = 1.0 if isinstance(e, (httpx.ConnectError, httpx.ConnectTimeout)) else 0.5
                espera = ESPERAS[tentativa] if tentativa < len(ESPERAS) else None
            else:
                falha = 0.0
                self._sem_resposta.pop(servidor, None)
                if r.status_code < 400:
                    return Resposta(r.status_code, texto, dict(r.headers), str(r.url), conteudo)
                if r.status_code not in ESTADOS_TEMPORARIOS:
                    raise PedidoInvalido(f"HTTP {r.status_code} em {r.url}: {texto[:200]}")
                ultimo_erro = f"HTTP {r.status_code}"
                espera = ESPERAS[tentativa] if tentativa < len(ESPERAS) else None
                retry_after = _segundos_retry_after(r.headers.get("Retry-After"))
                if espera is not None and retry_after is not None:
                    espera = min(max(espera, retry_after), ESPERA_MAXIMA_RETRY_AFTER)
            if espera is None or time.monotonic() - inicio > ESPERA_TOTAL_MAXIMA:
                break
            self._dormir(espera)
        if falha:
            self._sem_resposta[servidor] = self._sem_resposta.get(servidor, 0) + falha
        raise FonteIndisponivel(f"{url}: {ultimo_erro} (depois de {feitas} {'tentativa' if feitas == 1 else 'tentativas'})")

    def _pedir(self, url: str, params: dict | None, cabecalhos: dict | None, maximo: int = TAMANHO_MAXIMO,
               corpo_json: dict | None = None, formulario: dict | None = None) -> tuple[httpx.Response, str, bytes]:
        """Lê a resposta aos bocados e desiste se passar do tamanho máximo."""
        metodo = "GET" if corpo_json is None and formulario is None else "POST"
        with self._http.stream(metodo, url, params=params, headers=cabecalhos, json=corpo_json, data=formulario) as r:
            declarado = r.headers.get("Content-Length")
            if declarado and declarado.isdigit() and int(declarado) > maximo:
                raise FonteIndisponivel(f"{r.url}: resposta demasiado grande ({declarado} bytes)")
            partes: list[bytes] = []
            lidos = 0
            for bocado in r.iter_bytes():
                lidos += len(bocado)
                if lidos > maximo:
                    raise FonteIndisponivel(f"{r.url}: resposta demasiado grande (mais de {maximo} bytes)")
                partes.append(bocado)
            conteudo = b"".join(partes)
            texto = conteudo.decode(r.encoding or "utf-8", errors="replace")
        return r, texto, conteudo


def _segundos_retry_after(valor: str | None) -> float | None:
    if not valor:
        return None
    try:
        return float(valor)
    except ValueError:
        pass
    try:
        alvo = parsedate_to_datetime(valor)
        return max(0.0, alvo.timestamp() - time.time())
    except (TypeError, ValueError):
        return None
