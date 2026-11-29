@echo off
echo ========================================
echo OpenGuessr - GitHub Deployment Script
echo ========================================
echo.

REM Check if git is initialized
if not exist .git (
    echo Initializing git repository...
    git init
    echo.
)

echo Adding all files...
git add .
echo.

echo Enter commit message (or press Enter for default):
set /p commit_msg="Commit message: "
if "%commit_msg%"=="" set commit_msg=Deploy OpenGuessr to production

echo.
echo Committing with message: %commit_msg%
git commit -m "%commit_msg%"
echo.

echo ========================================
echo Next Steps:
echo ========================================
echo.
echo 1. Create a new repository on GitHub:
echo    https://github.com/new
echo.
echo 2. Copy your repository URL (e.g., https://github.com/username/openguessr.git)
echo.
echo 3. Run these commands:
echo.
echo    git remote add origin YOUR_GITHUB_URL
echo    git branch -M main
echo    git push -u origin main
echo.
echo ========================================
pause
