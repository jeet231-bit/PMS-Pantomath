
import os
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client, Client
from models import ReportData
import database
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="PMS Reporting System - Absolute Mapping")

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY) if SUPABASE_URL and SUPABASE_KEY else None

security = HTTPBearer()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not supabase:
        return None
    try:
        user_response = supabase.auth.get_user(credentials.credentials)
        if not getattr(user_response, 'user', None):
            raise HTTPException(status_code=401, detail="Invalid authentication token")
        return user_response.user
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Authentication failed: {str(e)}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/reports")
def get_reports(user = Depends(get_current_user)):
    return database.list_reports()

@app.get("/api/reports/{report_id}", response_model=ReportData)
def get_report(report_id: str, user = Depends(get_current_user)):
    report = database.get_report(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report

@app.post("/api/reports", response_model=dict)
def create_report(report: ReportData, user = Depends(get_current_user)):
    new_id = database.save_report(report.model_dump())
    return {"id": new_id, "message": "Report saved successfully"}

@app.put("/api/reports/{report_id}", response_model=dict)
def update_report(report_id: str, report: ReportData, user = Depends(get_current_user)):
    report.id = report_id
    database.save_report(report.model_dump())
    return {"id": report_id, "message": "Report updated successfully"}

from fastapi.responses import FileResponse
from services.pptx_engine import generate_report_pptx

@app.post("/api/reports/{report_id}/generate-ppt")
def generate_ppt(report_id: str, user = Depends(get_current_user)):
    report = database.get_report(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    TEMPLATE_PATH = os.path.join(os.path.dirname(__file__), "..", "reference docs", "ACE Multicap_Jan.pptx")
    OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "outputs")
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    output_path = os.path.join(OUTPUT_DIR, f"report_{report_id}.pptx")
    
    try:
        generate_report_pptx(TEMPLATE_PATH, output_path, report)
        return {"message": "Generated successfully", "download_url": f"/api/reports/{report_id}/download"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/reports/{report_id}/download")
def download_ppt(report_id: str, user = Depends(get_current_user)):
    OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "outputs")
    output_path = os.path.join(OUTPUT_DIR, f"report_{report_id}.pptx")
    if not os.path.exists(output_path):
        raise HTTPException(status_code=404, detail="PPTX not generated yet")
    return FileResponse(output_path, filename=f"PMS_Report_{report_id}.pptx", media_type='application/vnd.openxmlformats-officedocument.presentationml.presentation')

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
