@echo off
setlocal
set "runtime=%~dp0..\runtime\node.exe"
if not exist "%runtime%" set "runtime=node"
"%runtime%" "%~dp0jds-figure.mjs" %*
