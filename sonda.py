import subprocess,os
os.makedirs('saida',exist_ok=True)
UA="Lusometro/1.0 (lusometropt@outlook.pt)"
subprocess.run("curl -sSL -m 40 -o r.pem https://letsencrypt.org/certs/gen-y/root-yr.pem; cat /etc/ssl/certs/ca-certificates.crt r.pem > ca.pem",shell=True)
def p(u,o): r=subprocess.run(["curl","-sSL","--cacert","ca.pem","-m","90","-A",UA,"-o","saida/"+o,"-w","%{http_code} %{size_download}",u],capture_output=True,text=True); print(o,r.stdout,r.stderr[:150],flush=True)
p("https://dados.justica.gov.pt/api/3/action/package_search?q=nomes&rows=50","nomes.json")
p("https://dados.gov.pt/api/1/datasets/?q=nomes+pr%C3%B3prios&page_size=30","gov.json")
p("https://dados.gov.pt/api/1/datasets/?q=registo+nascimento+nome&page_size=30","gov2.json")
