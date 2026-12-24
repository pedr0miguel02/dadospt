import json, os, re, subprocess, concurrent.futures as cf, urllib.parse
os.makedirs("saida", exist_ok=True)
UA = "Lusometro/1.0 (lusometropt@outlook.pt)"
def ler(url, nome, t=280):
    r = subprocess.run(["curl", "-sSL", "-m", str(t), "--retry", "2", "-A", UA, "-o", f"saida/{nome}", "-w", "%{http_code} %{size_download} %{url_effective}", url], capture_output=True, text=True)
    print(nome, r.stdout, r.stderr[:160].strip(), flush=True)
    try: return open(f"saida/{nome}", errors="replace").read()
    except OSError: return ""
# IRN: nomes
for s, r in (("f-csv", "ef89faf2-c327-4e4b-bb33-fbfca8e4c8c0/resource/e52dce08-035a-4eb5-bd2a-224f8f11e3a1/download/nomesfeminino.csvcsv"), ("m-csv", "825b6dc1-2bcd-4ccb-a6d6-98bb8c8a4781/resource/65175021-c8ca-4618-a04e-595c34ba15f6/download/nomesmasculino.csvcsv"), ("f-xlsx", "ef89faf2-c327-4e4b-bb33-fbfca8e4c8c0/resource/53dd4493-d55a-47f4-b82f-07b1b9b474c8/download/nomesfeminino.xlsxxlsx"), ("m-xlsx", "825b6dc1-2bcd-4ccb-a6d6-98bb8c8a4781/resource/983ea7a2-0ee7-4dbf-9397-fa1c689af459/download/nomesmasculino.xlsxxlsx")):
    ler("https://dados.justica.gov.pt/dataset/" + r, f"nomes-{s}")
ler("https://dados.justica.gov.pt/api/3/action/package_search?q=nomes&rows=30", "irn-pacotes.json")
ler("https://dados.justica.gov.pt/api/3/action/package_list", "justica-lista.json")
vistos = set()
def pdfs(url, nome):
    t = ler(url, nome + ".html", 60)
    for m in re.finditer(r'href="([^"]+)"[^>]*>([^<]{0,120})', t):
        if re.search(r"nome|onom|estat", m[1] + m[2], re.I): print("   ", m[1][:180], "|", m[2].strip()[:80])
for i, u in enumerate(("https://irn.justica.gov.pt/", "https://irn.justica.gov.pt/Sobre-o-IRN/Estatisticas", "https://irn.justica.gov.pt/Servicos/Cidadao/Nascimento", "https://irn.justica.gov.pt/Servicos/Cidadao/Nascimento/Composicao-do-nome", "https://justica.gov.pt/Registos/Civil/Nascimento", "https://estatisticas.justica.gov.pt/sites/siej/pt-pt/Paginas/nomes.aspx")):
    pdfs(u, f"irn-{i}")
# SNS: tempos de espera
t = ler("http://tempos.min-saude.pt/", "tempos.html", 60)
for m in re.findall(r'src="([^"]+\.js[^"]*)"', t): ler(urllib.parse.urljoin("http://tempos.min-saude.pt/", m), "tempos-" + re.sub(r"\W", "_", m)[-60:], 60)
for i, u in enumerate(("http://tempos.min-saude.pt/api.php/institution", "http://tempos.min-saude.pt/api.php/standbyTime/209", "http://tempos.min-saude.pt/api.php/institution/standbyTimesStdClosed", "https://www.sns.gov.pt/", "https://www.sns24.gov.pt/pt/tempos-de-espera")): ler(u, f"tempos-api{i}", 60)
# INE
C = "0012765 0012766 0012767 0012768 0012769 0012770 0012771 0013541 0009183 0009182 0012088 0010415 0002944 0013082 0013080 0012835 0013162 0013529 0013527 0013533 0000164 0000167 0000170 0000173 0000179 0000182 0000183 0000187 0000193 0000196 0000199 0000203 0000212 0000215 0000218 0000178 0000918 0000916".split() + "0012775 0012774 0008640 0009878 0009880 0009881 0009875 0009927 0009813 0009877 0000163 0000166 0000169 0000172 0000181 0000186 0000192 0000195 0000198 0000202 0000211 0000214 0000217 0009116 0009122 0009128 0009124 0002871 0002862".split()
def ine(c):
    ler(f"https://www.ine.pt/ine/json_indicador/pindicaMeta.jsp?varcd={c}&lang=PT", f"ine-{c}-meta.json")
    ler(f"https://www.ine.pt/ine/json_indicador/pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT", f"ine-{c}.json")
with cf.ThreadPoolExecutor(3) as p: list(p.map(ine, C))
