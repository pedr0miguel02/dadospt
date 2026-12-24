@echo off
rem Vai buscar os dados novos às fontes oficiais (INE, Banco de Portugal, Eurostat, BCE).
rem Só pergunta a cada fonte quando ela costuma publicar. Para perguntar a todas: atualizar-dados.bat --forcar
rem Antes da primeira vez: abrir uma janela na pasta "pipeline" e correr  pip install -r requirements.txt
cd /d "%~dp0pipeline"
python -m pipeline executar %*
echo.
echo Pronto. Se o site estiver aberto com npm run dev, feche-o (Ctrl+C) e volte a abrir para ver os dados novos.
pause
