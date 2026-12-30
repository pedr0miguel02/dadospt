// Os veículos em direto. Cada empresa publica a posição de cada veículo de 10 em 10 a 60 em 60 segundos; entre duas posições, o
// veículo anda pelo seu percurso. Para nunca andar para trás nem dar saltos, é mostrado com um pequeno atraso, medido veículo a
// veículo: o tempo que as posições dele demoram a chegar. O cartão de cada veículo diz de há quanto tempo é a posição.
import { Caminho, EMPRESAS, hexa, luminancia, mx, my } from "./veiculos.js";
import { lim } from "./dom.js";

/** Sem uma posição nova durante este tempo, o veículo sai do mapa. */
const ESQUECE = 250;
/** Metros por segundo enquanto só há uma posição: o veículo chega a ela pelo seu percurso. */
const APROXIMA = { metro: 8, comboio: 13, barco: 5, eletrico: 3.5, bus: 4.5 };
/** A maior velocidade com que cada um é mostrado, em metros por segundo. As posições têm erros de medida e de hora: um avanço maior
 *  do que este é percorrido em mais tempo e, se for muito maior, o veículo reaparece no sítio novo. */
const MAXIMA = { metro: 17, comboio: 40, barco: 18, eletrico: 14, bus: 25 };
const suave = (f) => {
  const a = 0.2;
  if (f <= 0) return 0;
  if (f >= 1) return 1;
  const v = 1 / (1 - a);
  return f < a ? (v * f * f) / (2 * a) : f > 1 - a ? 1 - (v * (1 - f) ** 2) / (2 * a) : v * (f - a / 2);
};

/** O rasto de um veículo cuja viagem não se conhece: só as posições que enviou, em linha reta. */
class Rasto extends Caminho {
  constructor(lon, lat, rumo) {
    super([]);
    const r = ((rumo ?? 0) * Math.PI) / 180,
      x = mx(lon),
      y = my(lat);
    this.livre = true;
    this.x = [x - 6 * Math.sin(r), x];
    this.y = [y - 6 * Math.cos(r), y];
    this.d = [0, 6];
    this.L = 6;
    this.escala = Math.cos((lat * Math.PI) / 180);
  }
  junta(lon, lat) {
    const x = mx(lon),
      y = my(lat),
      n = this.x.length - 1,
      q = Math.hypot(x - this.x[n], y - this.y[n]) * this.escala;
    if (q < 12) return this.L; // o GPS de um veículo parado oscila alguns metros
    this.x.push(x);
    this.y.push(y);
    this.d.push((this.L += q));
    return this.L;
  }
}

/** A empresa, com os elétricos da Carris à parte. */
export const chaveDe = (op, linha) => (op === "CA" && /^\d+E$/.test(linha) ? "CAe" : op);
let conta = 0;
class Veiculo {
  constructor(id, op, linha, corLinha) {
    this.id = id;
    this.i = ++conta;
    this.op = op;
    this.l = linha;
    this.dest = "";
    const chave = chaveDe(op, linha),
      x = EMPRESAS[chave];
    this.chave = chave;
    this.grupo = x[3];
    this.modelo = linha === "15E" ? "lig" : x[4];
    this.cor = x[1] ?? corLinha[op + linha] ?? "#888888";
    this.rgb = hexa(this.cor);
    this.tinta = x[2] ?? (luminancia(this.cor) > 0.62 ? "#0a1626" : "#ffffff");
    this.empresa = x[0];
    this.fonte = op === "ML" || op === "FT" ? 1 : 0;
    this.t = [];
    this.s = [];
    this.k = 1;
    this.est = null;
    this.cam = null;
    this.percurso = null;
    this.p = [0, 0];
    this.q = [0, 0];
    this.d = [1, 0];
    this.vis = false;
    this.alfa = 0;
    this.dist = 0;
    this.r = 0;
    this.alvo = 0;
    this.ultima = 0;
    this.perdido = false;
    this.partida = undefined;
    this.chega = null;
  }
  /** Distância no percurso no instante t. */
  em(t) {
    const T = this.t,
      S = this.s,
      n = T.length;
    if (n === 1 || t <= T[0]) return S[0];
    if (t >= T[n - 1]) return S[n - 1];
    let k = this.k;
    if (k >= n || k < 1 || T[k - 1] > t || T[k] < t) {
      let a = 0,
        b = n - 1;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (T[m] <= t) a = m;
        else b = m;
      }
      k = b;
      this.k = k;
    }
    const h = T[k] - T[k - 1] || 0.1,
      f = (t - T[k - 1]) / h,
      ds = S[k] - S[k - 1];
    if (ds < 0.05) return S[k];
    if (this.fonte === 2) return S[k - 1] + ds * suave(f);
    const v = (j) => (j < 1 || j >= n ? 0 : (S[j] - S[j - 1]) / (T[j] - T[j - 1] || 0.1)),
      m = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b)),
      v0 = v(k),
      m0 = k === 1 ? v0 : m(v(k - 1), v0),
      m1 = k === n - 1 ? v0 : m(v0, v(k + 1)),
      f2 = f * f,
      f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * S[k - 1] + (f3 - 2 * f2 + f) * h * m0 + (-2 * f3 + 3 * f2) * S[k] + (f3 - f2) * h * m1;
  }
  get fim() {
    return this.t[this.t.length - 1];
  }
  get atraso() {
    return this.agora - this.r;
  }
  ativo() {
    return !this.perdido && this.cam !== null && (this.fonte !== 2 || (this.r >= this.t[0] - 1 && this.r <= this.fim + 25));
  }
  /** Velocidade média à volta do instante mostrado, em metros por segundo. */
  velocidade(janela = this.fonte === 2 ? 2 : 7) {
    const a = Math.max(this.t[0], this.r - janela),
      b = Math.min(this.fim, this.r + janela);
    return b - a < 0.5 ? 0 : Math.max(0, (this.em(b) - this.em(a)) / (b - a));
  }
  /** Já chegou à última posição conhecida e ainda não veio outra. */
  get espera() {
    return this.fonte !== 2 && this.r > this.fim + 2;
  }
  /** As próximas paragens, a que distância estão e o seu número no percurso. */
  proximas(n = 4) {
    const r = [];
    (this.est ?? []).forEach(([nome, s], i) => {
      if (r.length < n && s >= this.dist - (this.fonte ? 14 : 22)) r.push([nome, Math.max(0, s - this.dist), i]);
    });
    return r;
  }
  /** A que horas chega à paragem i. O mapa mostra o veículo com um pequeno atraso: as paragens entre o sítio onde aparece e a última posição
   *  recebida já têm a hora a que passou; as seguintes, a prevista (`horas`, em motor.js). */
  horaEm(i) {
    const s = this.est[i][1],
      T = this.t,
      S = this.s,
      n = T.length;
    if (this.fonte !== 2 && n > 1 && s <= S[n - 1]) {
      let k = n - 1;
      while (k > 1 && S[k - 1] >= s) k--;
      const d = S[k] - S[k - 1];
      return T[k - 1] + (d > 0 ? lim((s - S[k - 1]) / d, 0, 1) : 1) * (T[k] - T[k - 1]);
    }
    if (!this.chega) return null;
    // Parado à espera de uma posição, a hora prevista não pode ficar para trás
    return this.fonte === 2 ? this.chega[i] : Math.max(this.chega[i], this.agora);
  }
  /** Uma posição nova: q é o instante em que foi medida, s a distância no percurso. */
  recebe(q, s, agora) {
    if (q <= this.ultima) return;
    if (this.ultima) {
      // Este é o atraso que teria sido preciso para não ficar parado à espera desta posição
      const precisa = lim(agora - this.ultima + 2, 12, 90),
        ant = this.s[this.s.length - 1],
        fim = this.fim,
        V = MAXIMA[this.grupo];
      if (s < ant - 250 || s - ant > (q - this.ultima) * V + 300) {
        // mudou de sítio: reaparece lá, em vez de atravessar a cidade
        this.t.length = this.s.length = 0;
        this.k = 1;
        this.alfa = 0;
        this.ultima = 0;
        this.recebe(q, s, agora);
        return;
      }
      // Este é o atraso que teria sido preciso para não ficar parado à espera desta posição
      this.alvo = precisa > this.alvo ? precisa : this.alvo + (precisa - this.alvo) * 0.12;
      // Se já estava parado à espera, o relógio dele recomeça na última posição: retoma a marcha dali, sem saltar
      if (this.r > fim) this.r = fim;
      else {
        // A curva entre as duas últimas posições muda com a que chega agora: fixa-se o ponto onde o veículo está
        const n = this.t.length;
        if (n > 1 && this.r > this.t[n - 2] + 0.2 && this.r < this.t[n - 1] - 0.2) {
          const aqui = this.em(this.r);
          this.t.splice(n - 1, 0, this.r);
          this.s.splice(n - 1, 0, aqui);
        }
      }
      const la = Math.max(s, ant);
      this.t.push(Math.max(q, fim + 0.05, fim + (la - ant) / V));
      this.s.push(la);
    } else {
      const v = APROXIMA[this.grupo],
        T = 14;
      this.alvo = lim(agora - q + T, 14, 90);
      this.r = agora - this.alvo;
      if (!this.cam.livre && s > 25) {
        this.t.push(q - T);
        this.s.push(Math.max(0, s - v * T));
      }
      this.t.push(q);
      this.s.push(s);
    }
    this.ultima = q;
    // O que já foi percorrido há mais de um minuto deixa de ser preciso
    let c = 0;
    while (this.t.length - c > 3 && this.t[c + 1] < this.r - 60) c++;
    if (c) {
      this.t.splice(0, c);
      this.s.splice(0, c);
      this.k = Math.max(1, this.k - c);
    }
  }
  /** Passa para outro percurso sem saltar, se ficar perto do sítio onde está. */
  muda(percurso, cam, est, dest) {
    const velho = this.cam;
    this.percurso = percurso;
    this.chega = null;
    this.cam = cam;
    this.est = est;
    if (dest) this.dest = dest;
    if (!velho) return;
    const o = [0, 0];
    velho.em(this.dist, o);
    const e = cam.livre ? null : cam.encosta(o[0], o[1]);
    this.t.length = this.s.length = 0;
    this.k = 1;
    this.ultima = 0;
    if (e && e[1] < 140) {
      this.t.push(this.r);
      this.s.push(e[0]);
      this.ultima = this.r;
    } else this.alfa = 0;
  }
  avanca(agora, dt) {
    this.agora = agora;
    if (this.fonte === 2) {
      this.r = agora;
      return;
    }
    const falta = agora - this.alvo - this.r;
    // Uma aba que esteve em segundo plano retoma logo a hora certa; no resto do tempo o relógio do veículo acerta devagar
    if (falta > 45 || falta < -45) this.r = agora - this.alvo;
    else this.r += dt * lim(1 + falta / 14, 0.4, 1.45);
  }
}

const ORDEM = { bus: 0, eletrico: 1, barco: 2, comboio: 3, metro: 4 };
export class Frota {
  constructor(corLinha) {
    this.corLinha = corLinha;
    this.todos = [];
    this.porId = new Map();
    this.percursos = new Map();
    this.dia = 1;
    this.plano = false;
    this.segue = null;
    this.fora = new Set();
    this.modo = null;
    this.realce = null;
    this.agora = 0;
  }
  guarda(novos) {
    for (const p in novos) this.percursos.set(Number(p), { cam: new Caminho(novos[p].g), est: novos[p].est, dest: novos[p].dest });
  }
  novo(id, op, linha) {
    const v = new Veiculo(id, op, linha, this.corLinha);
    this.porId.set(id, v);
    // Os que se desenham por cima vão no fim da lista
    let k = this.todos.length;
    while (k && ORDEM[this.todos[k - 1].grupo] > ORDEM[v.grupo]) k--;
    this.todos.splice(k, 0, v);
    return v;
  }
  /** As posições de uma zona: [id, empresa, linha, percurso, instante, metros] ou, sem percurso, [id, empresa, linha, null, instante, lon, lat, rumo]. */
  recebe({ novos, v: lista }, agora) {
    this.guarda(novos);
    for (const [id, op, linha, p, q, a, b, rumo] of lista) {
      if (!EMPRESAS[op] || agora - q > ESQUECE) continue;
      let v = this.porId.get(id);
      // A linha pode chegar depois da posição, quando os horários da zona acabam de abrir
      if (v && !v.l && linha && v.op === op && v.chave === chaveDe(op, linha)) v.l = linha;
      if (v && (v.op !== op || v.l !== linha)) {
        v.perdido = true;
        this.porId.delete(id);
        v = null;
      }
      const pc = p === null ? null : this.percursos.get(p);
      v ??= this.novo(id, op, linha);
      v.perdido = false;
      if (pc) {
        if (v.percurso !== p) v.muda(p, pc.cam, pc.est, pc.dest);
        v.recebe(q, a, agora);
      } else {
        const lon = p === null ? a : null;
        if (lon === null) continue;
        if (!v.cam?.livre) v.muda(null, new Rasto(lon, b, rumo), null, "");
        v.recebe(q, v.cam.junta(lon, b), agora);
      }
    }
  }
  /** Os veículos que circulam pelo horário: os que já cá estão continuam, os novos entram. */
  horario({ novos, v: lista }) {
    this.guarda(novos);
    for (const [id, op, linha, p, T, S, partida] of lista) {
      if (this.porId.has(id)) continue;
      const pc = this.percursos.get(p);
      if (!pc || !T.length) continue;
      const v = this.novo(id, op, linha);
      v.fonte = 2;
      v.muda(p, pc.cam, pc.est, pc.dest);
      v.t = T;
      v.s = S;
      v.ultima = v.fim;
      v.partida = partida;
    }
  }
  /** Tira do mapa os que circulam pelo horário e pertencem a estas empresas (voltaram as posições em direto). */
  semHorario(emps) {
    for (const v of this.todos)
      if (v.fonte === 2 && emps.includes(v.op) && !v.perdido) {
        v.perdido = true;
        this.porId.delete(v.id);
      }
  }
  /** Se um veículo está à vista com os botões e a lista de empresas como estão. */
  mostra(v) {
    return !this.fora.has(v.chave) && (!this.modo || this.modo === v.grupo);
  }
  passo(agora, dt) {
    this.agora = agora;
    const a = [0, 0],
      b = [0, 0];
    let saem = false;
    for (const v of this.todos) {
      if (!v.cam) continue;
      v.avanca(agora, dt);
      if (v.fonte === 2 ? agora > v.fim + 40 : agora - v.ultima > ESQUECE) v.perdido = true;
      const quer = v.ativo() && this.mostra(v) ? (this.realce && !this.realce(v) ? 0.16 : 1) : 0;
      if (v.alfa !== quer) {
        const q = dt * 3.5;
        v.alfa = Math.abs(quer - v.alfa) <= q ? quer : v.alfa + Math.sign(quer - v.alfa) * q;
      }
      v.vis = v.alfa > 0.01;
      if (!v.vis) {
        if (v.perdido) saem = true;
        if (v.perdido) continue;
      }
      v.dist = v.em(v.r);
      v.cam.em(v.dist, v.p);
      v.cam.em(v.dist - 9, a);
      v.cam.em(v.dist + 9, b);
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        q = Math.hypot(dx, dy);
      if (q > 0.01) {
        v.d[0] = dx / q;
        v.d[1] = dy / q;
      }
    }
    if (saem)
      this.todos = this.todos.filter((v) => {
        if (!v.perdido || v.vis) return true;
        if (this.porId.get(v.id) === v) this.porId.delete(v.id);
        return false;
      });
  }
}
