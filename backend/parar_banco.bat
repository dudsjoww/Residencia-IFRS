@echo off
rem Desliga o banco PostgreSQL local do projeto.
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
"%PGBIN%\pg_ctl.exe" -D "%~dp0.pgdata" -m fast stop
