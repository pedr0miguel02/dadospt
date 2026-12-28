/** As outras páginas da meteorologia, cada uma com um desenho feito com os dados do dia: o mar, o clima, a Lua e os sismos. */
import { prepEm } from "@/lib/lugares";
import Link from "@/components/Ligacao";
import { porAno, regioesClima } from "@/lib/clima";
import { numero } from "@/lib/formato";
import { dadosLua, dadosTempo, type DiaMar } from "@/lib/meteorologia";

const FASES: Record<string, string> = { nova: "Lua nova", crescente: "Quarto crescente", cheia: "Lua cheia", minguante: "Quarto minguante" };
const AZUIS = ["#c3d8ee", "#9dbfe3", "#6f9fd3", "#4478b8", "#2a5593", "#183a70"];
const RISCAS = ["#234f9c", "#5b8fcf", "#a9c9e8", "#e4e6ea", "#f3cdb5", "#e59372", "#cb5644", "#96222d"];

export async function Janelas() {
  const tempo = dadosTempo(), lua = dadosLua(), clima = await regioesClima(["PT"]);
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const mar = tempo?.mar;
  const ondas = mar ? mar.locais.flatMap((l) => { const v = mar.valores[l.id]?.[0] as DiaMar; return v && v[1] !== null ? [{ nome: l.nome.replace(/, costa$/, ""), v: v[1], agua: v[6] }] : []; }).sort((a, b) => b.v - a.v) : [];
  const dia = lua?.dias.find((x) => x.data === hoje) ?? lua?.dias[0];
  const seguinte = lua?.fases.find((f) => f.instante > new Date().toISOString());
  const sismos = [...(tempo?.sismos ?? [])].sort((a, b) => a.hora.localeCompare(b.hora)).slice(-90);
  const maior = sismos.reduce<(typeof sismos)[number] | null>((a, b) => (!a || b.magnitude > a.magnitude ? b : a), null);
  const calor = clima?.regioes[0] ? porAno(clima.regioes[0].calor) : [];
  const anos = clima?.anos ?? [];
  const ord = calor.filter((v): v is number => v !== null).sort((a, b) => a - b);
  const classe = (v: number | null) => (v === null ? "none" : RISCAS[Math.min(RISCAS.length - 1, Math.floor((ord.filter((x) => x < v).length / ord.length) * RISCAS.length))]);
  const lugarUltimo = calor.length ? ord.filter((x) => x > (calor[calor.length - 1] ?? 0)).length + 1 : 0;
  const f = dia ? dia.iluminada / 100 : 0, cresce = dia ? ["nova", "crescente"].includes(String(dia.fase)) || /cresc/.test(String(dia.fase)) : true;

  return (
    <ul className="ceu-janelas">
      {ondas.length > 0 && (
        <li><Link href="/meteorologia/mar">
          <div><svg viewBox="0 0 280 150" preserveAspectRatio="none" aria-hidden="true">
            <rect width="280" height="150" fill="#d8e8f6" />
            {ondas.slice(0, 7).map((o, k, xs) => {
              const w = 280 / xs.length, h = (o.v / Math.max(3, xs[0].v)) * 116;
              return <path key={o.nome} data-dica={`${o.nome}: ondas até ${numero(o.v, 1)} m`} fill={AZUIS[Math.min(5, Math.floor(o.v))]} d={`M${k * w} 150V${150 - h}q${w * 0.25} -9 ${w * 0.5} 0t${w * 0.5} 0V150z`} />;
            })}
          </svg></div>
          <div><h3>Mar</h3><p>As ondas mais altas previstas para hoje são {prepEm(ondas[0].nome.split(",")[0])} <b>{ondas[0].nome}</b>, até <b>{numero(ondas[0].v, 1)} m</b>.{ondas[0].agua !== null && ondas[0].agua !== undefined ? ` Água a ${numero(ondas[0].agua, 0)} °C.` : ""}</p></div>
        </Link></li>
      )}
      {calor.length > 0 && (
        <li><Link href="/meteorologia/clima">
          <div><svg viewBox={`0 0 ${calor.length} 10`} preserveAspectRatio="none" aria-hidden="true">{calor.map((v, k) => <rect key={anos[k]} x={k} width={1.03} height={10} fill={classe(v)} data-dica={v === null ? undefined : `${anos[k]}: ${numero(v, 0)} graus-dia de calor`} />)}</svg></div>
          <div><h3>Clima</h3><p>Cada faixa é um ano, de {anos[0]} a {anos[anos.length - 1]}. {anos[anos.length - 1]} foi o <b>{lugarUltimo > 1 ? `${lugarUltimo}.º ` : ""}mais quente</b> dos {ord.length}.</p></div>
        </Link></li>
      )}
      {dia && (
        <li><Link href="/meteorologia/lua">
          <div><svg viewBox="0 0 280 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect width="280" height="150" fill="#0c1a38" />
            {[[30, 28], [66, 110], [96, 52], [210, 26], [246, 92], [188, 124], [20, 78], [262, 44]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r={k % 3 ? 0.9 : 1.4} fill="#cfe0ff" />)}
            <circle cx="140" cy="75" r="50" fill="#1d2f57" />
            <path fill="#eef3fb" transform={cresce ? undefined : "matrix(-1 0 0 1 280 0)"} d={`M140 25A50 50 0 0 1 140 125A${Math.abs(1 - 2 * f) * 50} 50 0 0 ${f > 0.5 ? 1 : 0} 140 25z`} />
          </svg></div>
          <div><h3>Lua</h3><p>Hoje está <b>iluminada a {numero(dia.iluminada, 0)} %</b>.{seguinte ? ` ${FASES[seguinte.fase] ?? "Próxima fase"} a ${new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long" }).format(new Date(seguinte.instante))}.` : ""}</p></div>
        </Link></li>
      )}
      {maior && (
        <li><Link href="/meteorologia/sismos">
          <div><svg viewBox="0 0 280 150" preserveAspectRatio="none" aria-hidden="true">
            <rect width="280" height="150" fill="#ece6e0" /><line x1="0" x2="280" y1="75" y2="75" stroke="#7d5a45" strokeWidth="1.2" />
            {sismos.map((s, k) => { const h = Math.max(2, (s.magnitude / Math.max(3.5, maior.magnitude)) ** 1.6 * 62); return <line key={k} x1={(k + 0.5) * (280 / sismos.length)} x2={(k + 0.5) * (280 / sismos.length)} y1={75 - h} y2={75 + h} stroke={s.sentido ? "#a3271c" : "#7d5a45"} strokeWidth="2" data-dica={`${numero(s.magnitude, 1)}, ${s.regiao}`} />; })}
          </svg></div>
          <div><h3>Sismos</h3><p>Dos últimos {sismos.length} sismos registados, o maior teve magnitude <b>{numero(maior.magnitude, 1)}</b>, em {maior.regiao}.</p></div>
        </Link></li>
      )}
    </ul>
  );
}
