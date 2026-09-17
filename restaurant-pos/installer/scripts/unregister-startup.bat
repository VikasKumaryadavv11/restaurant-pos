@echo off
:: ============================================================
::  Remove Restaurant POS startup task
:: ============================================================
schtasks /delete /tn "RestaurantPOS_AutoStart" /f >nul 2>&1
echo [Task] Startup task removed.
exit /b 0
