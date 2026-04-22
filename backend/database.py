import json
import os
import uuid
from typing import List, Dict, Any

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")

os.makedirs(DATA_DIR, exist_ok=True)

def get_db_path(report_id: str) -> str:
    return os.path.join(DATA_DIR, f"report_{report_id}.json")

def list_reports() -> List[Dict[str, Any]]:
    reports = []
    for filename in os.listdir(DATA_DIR):
        if filename.startswith("report_") and filename.endswith(".json"):
            with open(os.path.join(DATA_DIR, filename), "r") as f:
                try:
                    data = json.load(f)
                    reports.append({
                        "id": data.get("id"),
                        "status": data.get("status"),
                        "strategy_name": data.get("strategy_info", {}).get("strategy_name", "Unknown"),
                        "inception_date": data.get("strategy_info", {}).get("inception_date", ""),
                        "updated_at": os.path.getmtime(os.path.join(DATA_DIR, filename))
                    })
                except json.JSONDecodeError:
                    pass
    reports.sort(key=lambda x: x["updated_at"], reverse=True)
    return reports

def get_report(report_id: str) -> Dict[str, Any]:
    path = get_db_path(report_id)
    if os.path.exists(path):
        with open(path, "r") as f:
            return json.load(f)
    return None

def save_report(report_data: Dict[str, Any]) -> str:
    if not report_data.get("id"):
        report_data["id"] = str(uuid.uuid4())
    
    path = get_db_path(report_data["id"])
    with open(path, "w") as f:
        json.dump(report_data, f, indent=4)
        
    return report_data["id"]
