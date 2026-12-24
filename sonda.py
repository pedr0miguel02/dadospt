import subprocess,os,time
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
for i,u in enumerate(["https://dados.justica.gov.pt/dataset/nomesfeminino","https://dados.justica.gov.pt/dataset/nomesmasculino","https://dados.justica.gov.pt/api/3/action/package_show?id=nomesfeminino","https://dados.justica.gov.pt/api/3/action/package_show?id=nomesmasculino","https://dados.justica.gov.pt/api/3/action/package_search?q=nomes&rows=50","https://dados.justica.gov.pt/","https://dados.gov.pt/api/1/datasets/?q=nomes+registados+irn&page_size=30","https://dados.gov.pt/api/1/datasets/?q=nomesfeminino"]):
    for t in range(3):
        r=subprocess.run(["curl","-sSL","-m","60","-A",UA,"-o",f"saida/j{i}.txt","-w","%{http_code} %{size_download}",u],capture_output=True,text=True); print(u,t,r.stdout,r.stderr[:160],flush=True)
        if r.stdout.startswith("200"): break
        time.sleep(8)
