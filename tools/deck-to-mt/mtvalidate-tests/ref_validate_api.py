"""Official validator WITH API steps, fetchers patched to read the mock fixture (no network)."""
import json, os, sys
sys.path.insert(0, sys.argv[1])
import validate_mt, qms_api
from session_permissions import PermissionContext

fx = json.load(open(sys.argv[2], encoding="utf-8"))
qms_api.fetch_section_data = lambda sid, **k: fx["sections"].get(str(sid))
qms_api.fetch_metasession_data = lambda mid, **k: fx["metas"].get(str(mid)) if (str(mid).isdigit() and len(str(mid)) == 12) else None
def fq(base, **k):
    e = fx["questions"].get(base)
    if e is None:
        return ("notfound", None)
    return (e["status"], e.get("payload"))
validate_mt.fetch_question_metadata_from_api = fq

out = {}
for zp in sys.argv[3:]:
    sid = os.path.basename(zp).split("_")[0]
    r = validate_mt.run_validation(sid, zp, use_api=True, permissions=PermissionContext())
    out[os.path.basename(zp)] = {"status": r["status"], "expected_pages": r["expected_pages"], "actual_pages": r["actual_pages"],
                                 "steps": [[n, e] for n, e in r["steps"]], "errors": r["errors"]}
print(json.dumps(out, ensure_ascii=False, indent=1))
