import subprocess,os,json,re,time,urllib.parse
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
subprocess.run("curl -sSL -m 40 -o r.pem https://letsencrypt.org/certs/gen-y/root-yr.pem; cat /etc/ssl/certs/ca-certificates.crt r.pem > ca.pem",shell=True)
def p(u,o,ca=False):
    r=subprocess.run(["curl","-sSL"]+(["--cacert","ca.pem"] if ca else [])+["-m","90","-A",UA,"-o","saida/"+o,"-w","%{http_code} %{size_download}",u],capture_output=True,text=True); print(o,r.stdout,r.stderr[:150],flush=True); return r.stdout[:3]=='200'
p("https://dados.justica.gov.pt/api/3/action/package_search?q=nomes&rows=50","nomes.json",True)
p("https://dados.justica.gov.pt/","portal.html",True)
R={"pt":"Afonso I de Portugal|Sancho I de Portugal|Afonso II de Portugal|Sancho II de Portugal|Afonso III de Portugal|Dinis I de Portugal|Afonso IV de Portugal|Pedro I de Portugal|Fernando I de Portugal|João I de Portugal|Duarte I de Portugal|Afonso V de Portugal|João II de Portugal|Manuel I de Portugal|João III de Portugal|Sebastião I de Portugal|Henrique I de Portugal|António, Prior do Crato|Filipe II de Espanha|Filipe III de Espanha|Filipe IV de Espanha|João IV de Portugal|Afonso VI de Portugal|Pedro II de Portugal|João V de Portugal|José I de Portugal|Maria I de Portugal|João VI de Portugal|Pedro I do Brasil|Maria II de Portugal|Miguel I de Portugal|Pedro V de Portugal|Luís I de Portugal|Carlos I de Portugal|Manuel II de Portugal".split("|"),
"en":"Afonso I of Portugal|Sancho I of Portugal|Afonso II of Portugal|Sancho II of Portugal|Afonso III of Portugal|Denis of Portugal|Afonso IV of Portugal|Peter I of Portugal|Ferdinand I of Portugal|John I of Portugal|Edward, King of Portugal|Afonso V of Portugal|John II of Portugal|Manuel I of Portugal|John III of Portugal|Sebastian of Portugal|Henry, King of Portugal|António, Prior of Crato|Philip II of Spain|Philip III of Spain|Philip IV of Spain|John IV of Portugal|Afonso VI of Portugal|Peter II of Portugal|John V of Portugal|Joseph I of Portugal|Maria I of Portugal|John VI of Portugal|Pedro I of Brazil|Maria II of Portugal|Miguel I of Portugal|Pedro V of Portugal|Luís I of Portugal|Carlos I of Portugal|Manuel II of Portugal".split("|")}
S={}
for l,ns in R.items():
    for i,n in enumerate(ns):
        time.sleep(1); r=subprocess.run(["curl","-sSL","-m","40","-A",UA,f"https://{l}.wikipedia.org/api/rest_v1/page/summary/"+urllib.parse.quote(n.replace(' ','_'),safe='')],capture_output=True,text=True).stdout
        try: d=json.loads(r); S[f"{l}{i}"]=[n,d.get('title'),(d.get('originalimage') or {}).get('source'),(d.get('originalimage') or {}).get('width')]
        except Exception as e: S[f"{l}{i}"]=[n,'ERRO',r[:80]]
json.dump(S,open('saida/wiki.json','w'),ensure_ascii=False,indent=0)
p("https://www.ecb.europa.eu/euro/coins/html/pt.en.html","ecb_pt.html"); p("https://www.ecb.europa.eu/euro/coins/common/html/index.en.html","ecb_comum.html")
for a in range(2007,2027): p(f"https://www.ecb.europa.eu/euro/coins/comm/html/comm_{a}.en.html",f"ecb_c{a}.html"); time.sleep(1)
