@echo off
rem Liga o banco PostgreSQL local do projeto: dados em backend\.pgdata, porta 9237,
rem aceita conexoes so deste computador. Rode antes de ligar a API.
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
"%PGBIN%\pg_ctl.exe" -D "%~dp0.pgdata" -o "-p 9237 -c listen_addresses=localhost" -l "%~dp0.pgdata\log.txt" -w start
