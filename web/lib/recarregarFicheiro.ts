/**
 * Uma página aberta no momento em que o site é atualizado pode pedir um ficheiro de código ou de estilo da versão anterior,
 * que já não existe, e ficar sem gráficos nem botões. Este script, no início da página, recarrega-a quando isso acontece.
 * Só uma vez em cada cinco minutos e só com rede, para nunca entrar em ciclo (a mesma chave de components/AtualizarVersao.tsx).
 */
export const SCRIPT_FICHEIROS = `(function(){addEventListener("error",function(e){var t=e.target;if(!t||(t.tagName!=="SCRIPT"&&t.tagName!=="LINK")||(t.src||t.href||"").indexOf("/_next/static/")<0||navigator.onLine===false)return;try{var k="versao-recarregada",v=sessionStorage.getItem(k)||"";if(v.indexOf("ficheiro:")===0&&Date.now()-Number(v.slice(9))<3e5)return;sessionStorage.setItem(k,"ficheiro:"+Date.now());location.reload()}catch(_){}},true)})()`;
