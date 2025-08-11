@echo off
echo Starting Zuplo API Gateway Platform...
echo.

echo Starting Admin Dashboard...
cd admin-dashboard
start cmd /k "npm run dev"
cd ..

echo.
echo Starting API Gateway...
start cmd /k "npm run dev"

echo.
echo All services are starting...
echo Admin Dashboard will be available at: http://localhost:5173
echo API Gateway will be available at: http://localhost:3000
echo.
pause