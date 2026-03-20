@echo off
cd /d "c:\Users\ngar\Downloads\jm505-laptop-parts-erp"
echo Deploying Firebase Functions...
firebase deploy --only functions
pause