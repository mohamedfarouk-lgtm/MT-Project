"""Run the official validator offline (like --no-api, no permissions sheet) on many zips; print JSON."""
import json, os, sys
sys.path.insert(0, sys.argv[1])  # tools/mt-validation
import validate_mt
from session_permissions import PermissionContext

out = {}
for zp in sys.argv[2:]:
    sid = os.path.basename(zp).split("_")[0]
    r = validate_mt.run_validation(sid, zp, use_api=False, permissions=PermissionContext())
    out[os.path.basename(zp)] = {
        "status": r["status"],
        "expected_pages": r["expected_pages"],
        "actual_pages": r["actual_pages"],
        "steps": [[n, e] for n, e in r["steps"]],
        "errors": r["errors"],
    }
print(json.dumps(out, ensure_ascii=False, indent=1))
