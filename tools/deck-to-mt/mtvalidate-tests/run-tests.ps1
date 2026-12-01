# Compares mtvalidate.js with the official Python validator, message for message.
# Needs: Node 18+, Python 3.10+ with `pypdf` and `requests` (pip install pypdf requests).
# No network and no API keys: API steps use mock data built from the packages themselves.
# Usage (from this folder):  powershell -File run-tests.ps1 [-Python python] [-Work $env:TEMP\mtvalidate-tests]
param([string]$Python = "python", [string]$Work = (Join-Path $env:TEMP "mtvalidate-tests"))
$here = $PSScriptRoot
$val  = Resolve-Path (Join-Path $here "..\..\mt-validation")
$js   = Resolve-Path (Join-Path $here "..\extension\mtvalidate.js")
$env:PYTHONIOENCODING = "utf-8"
if (Test-Path "$Work\mut") { Remove-Item "$Work\mut" -Recurse -Force -Confirm:$false }
New-Item -ItemType Directory -Force $Work | Out-Null

$real = (Get-ChildItem "$val\data\input" -Recurse -Filter "*_mt.zip").FullName
& $Python -I "$here\make_mutations.py" "$val\data\input\issue\132175607851_mt.zip" "$Work\mut"
$z = $real + (Get-ChildItem "$Work\mut\*.zip").FullName
& $Python -I "$here\make_fixture.py" "$Work\fixture.json" @z

"--- offline checks (like validate_mt.py --no-api):"
& $Python -B "$here\ref_validate.py" $val @z 2>$null | Out-File -Encoding utf8 "$Work\ref_off.json"
node $js @z --json | Out-File -Encoding utf8 "$Work\js_off.json"
node "$here\compare.js" "$Work\ref_off.json" "$Work\js_off.json" | Where-Object { $_ -notmatch '^✓' }

"--- with API steps (mock data):"
& $Python -B "$here\ref_validate_api.py" $val "$Work\fixture.json" @z 2>$null | Out-File -Encoding utf8 "$Work\ref_api.json"
node "$here\js_validate_api.js" $js "$Work\fixture.json" @z | Out-File -Encoding utf8 "$Work\js_api.json"
node "$here\compare.js" "$Work\ref_api.json" "$Work\js_api.json" | Where-Object { $_ -notmatch '^✓' }
