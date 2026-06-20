$ErrorActionPreference = "Stop"

$npx = "C:\Program Files\nodejs\npx.cmd"
if (-not (Test-Path $npx)) {
  throw "Nu am gasit npx.cmd la calea asteptata."
}

& $npx --yes esbuild js\app.js --bundle --outfile=js\app.bundle.js --format=iife --platform=browser
Write-Host "Bundle actualizat: js/app.bundle.js"
