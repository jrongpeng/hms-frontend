@echo off
cd /d D:\DownLoad\hms-frontend\hms-admin-web
set NODE="C:\Users\jrong\AppData\Local\Doubao\User Data\sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\node\node.exe"
%NODE% node_modules\vite\bin\vite.js --host 0.0.0.0 --port 5172 --port 5173 > D:\DownLoad\hms-frontend\hms-admin-web\vite-5173.log 2>&1
