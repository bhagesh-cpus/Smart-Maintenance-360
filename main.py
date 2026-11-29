
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import datetime
from pathlib import Path

import models
import schemas

from database import engine, get_db, Base


# ==========================================
# PROJECT CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"

Base.metadata.create_all(bind=engine)


app = FastAPI(
    title="Smart Maintenance 360",
    description="Industrial Equipment Maintenance and Fault Management Platform",
    version="2.2.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.mount(
    "/static",
    StaticFiles(directory=str(FRONTEND_DIR)),
    name="static"
)


# ==========================================
# EQUIPMENT STATUS SYNCHRONIZATION
# ==========================================

def synchronize_equipment_status(equipment_id: int, db: Session):
    """
    Equipment is Under Maintenance when it has unresolved faults.
    Otherwise, it is Operational.
    """

    equipment = db.query(models.Equipment).filter(
        models.Equipment.id == equipment_id
    ).first()

    if equipment is None:
        return

    open_faults = db.query(models.FaultReport).filter(
        models.FaultReport.equipment_id == equipment_id,
        models.FaultReport.status != "Resolved"
    ).count()

    if open_faults > 0:
        equipment.status = "Under Maintenance"
    else:
        equipment.status = "Operational"


def synchronize_all_equipment_statuses(db: Session):
    """
    Recalculate the status of every equipment record.
    This also corrects previously outdated equipment statuses.
    """

    equipment_records = db.query(models.Equipment).all()

    for equipment in equipment_records:
        synchronize_equipment_status(equipment.id, db)

    db.commit()


# ==========================================
# FRONTEND
# ==========================================

@app.get("/", include_in_schema=False)
def home():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "application": "Smart Maintenance 360",
        "version": "2.2.0"
    }


# ==========================================
# EQUIPMENT APIs
# ==========================================

@app.post("/equipment/", response_model=schemas.EquipmentResponse)
def create_equipment(
    equipment: schemas.EquipmentCreate,
    db: Session = Depends(get_db)
):
    new_equipment = models.Equipment(**equipment.model_dump())

    db.add(new_equipment)
    db.commit()
    db.refresh(new_equipment)

    return new_equipment


@app.get("/equipment/", response_model=List[schemas.EquipmentResponse])
def get_equipment(db: Session = Depends(get_db)):

    synchronize_all_equipment_statuses(db)

    return db.query(models.Equipment).order_by(
        models.Equipment.id.desc()
    ).all()


@app.get("/equipment/{equipment_id}", response_model=schemas.EquipmentResponse)
def get_single_equipment(
    equipment_id: int,
    db: Session = Depends(get_db)
):
    synchronize_equipment_status(equipment_id, db)
    db.commit()

    equipment = db.query(models.Equipment).filter(
        models.Equipment.id == equipment_id
    ).first()

    if equipment is None:
        raise HTTPException(
            status_code=404,
            detail="Equipment not found"
        )

    return equipment


@app.put("/equipment/{equipment_id}", response_model=schemas.EquipmentResponse)
def update_equipment(
    equipment_id: int,
    updated_data: schemas.EquipmentCreate,
    db: Session = Depends(get_db)
):
    equipment = db.query(models.Equipment).filter(
        models.Equipment.id == equipment_id
    ).first()

    if equipment is None:
        raise HTTPException(
            status_code=404,
            detail="Equipment not found"
        )

    changes = updated_data.model_dump(exclude_unset=True)

    for key, value in changes.items():
        setattr(equipment, key, value)

    db.commit()
    db.refresh(equipment)

    return equipment


@app.delete("/equipment/{equipment_id}")
def delete_equipment(
    equipment_id: int,
    db: Session = Depends(get_db)
):
    equipment = db.query(models.Equipment).filter(
        models.Equipment.id == equipment_id
    ).first()

    if equipment is None:
        raise HTTPException(
            status_code=404,
            detail="Equipment not found"
        )

    if equipment.fault_reports:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete equipment with existing fault reports"
        )

    db.delete(equipment)
    db.commit()

    return {
        "message": "Equipment deleted successfully"
    }


# ==========================================
# FAULT REPORT APIs
# ==========================================

@app.post("/faults/", response_model=schemas.FaultReportResponse)
def create_fault(
    fault: schemas.FaultReportCreate,
    db: Session = Depends(get_db)
):
    equipment = db.query(models.Equipment).filter(
        models.Equipment.id == fault.equipment_id
    ).first()

    if equipment is None:
        raise HTTPException(
            status_code=404,
            detail="Equipment not found"
        )

    new_fault = models.FaultReport(**fault.model_dump())

    db.add(new_fault)

    equipment.status = "Under Maintenance"

    db.commit()
    db.refresh(new_fault)

    return new_fault


@app.get("/faults/", response_model=List[schemas.FaultReportResponse])
def get_faults(db: Session = Depends(get_db)):
    return db.query(models.FaultReport).order_by(
        models.FaultReport.id.desc()
    ).all()


@app.put("/faults/{fault_id}/status")
def update_fault_status(
    fault_id: int,
    status: str,
    db: Session = Depends(get_db)
):
    fault = db.query(models.FaultReport).filter(
        models.FaultReport.id == fault_id
    ).first()

    if fault is None:
        raise HTTPException(
            status_code=404,
            detail="Fault report not found"
        )

    allowed_statuses = [
        "Pending",
        "In Progress",
        "Resolved"
    ]

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Status must be Pending, In Progress or Resolved"
        )

    fault.status = status

    db.flush()

    synchronize_equipment_status(
        fault.equipment_id,
        db
    )

    db.commit()

    return {
        "message": "Fault status updated successfully",
        "fault_id": fault.id,
        "fault_status": fault.status
    }


# ==========================================
# MAINTENANCE APIs
# ==========================================

@app.post("/maintenance/", response_model=schemas.MaintenanceResponse)
def create_maintenance(
    maintenance: schemas.MaintenanceCreate,
    db: Session = Depends(get_db)
):
    fault = db.query(models.FaultReport).filter(
        models.FaultReport.id == maintenance.fault_id
    ).first()

    if fault is None:
        raise HTTPException(
            status_code=404,
            detail="Fault report not found"
        )

    existing = db.query(models.Maintenance).filter(
        models.Maintenance.fault_id == maintenance.fault_id
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Maintenance is already assigned to this fault"
        )

    new_maintenance = models.Maintenance(
        **maintenance.model_dump()
    )

    db.add(new_maintenance)

    if fault.status == "Resolved":
        fault.status = "Pending"

    fault.equipment.status = "Under Maintenance"

    db.commit()
    db.refresh(new_maintenance)

    return new_maintenance


@app.get("/maintenance/", response_model=List[schemas.MaintenanceResponse])
def get_maintenance(db: Session = Depends(get_db)):
    return db.query(models.Maintenance).order_by(
        models.Maintenance.id.desc()
    ).all()


@app.put("/maintenance/{maintenance_id}")
def update_maintenance(
    maintenance_id: int,
    update_data: schemas.MaintenanceUpdate,
    db: Session = Depends(get_db)
):
    record = db.query(models.Maintenance).filter(
        models.Maintenance.id == maintenance_id
    ).first()

    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Maintenance record not found"
        )

    changes = update_data.model_dump(exclude_unset=True)

    allowed_statuses = [
        "Assigned",
        "In Progress",
        "Completed"
    ]

    if (
        "status" in changes
        and changes["status"] not in allowed_statuses
    ):
        raise HTTPException(
            status_code=400,
            detail="Status must be Assigned, In Progress or Completed"
        )

    for key, value in changes.items():
        setattr(record, key, value)

    fault = record.fault_report
    equipment = fault.equipment

    if record.status == "Completed":

        if record.completed_at is None:
            record.completed_at = datetime.utcnow()

        fault.status = "Resolved"

    else:
        record.completed_at = None

        if record.status == "In Progress":
            fault.status = "In Progress"
        else:
            fault.status = "Pending"

    # Flush changes before checking unresolved faults.
    db.flush()

    synchronize_equipment_status(
        equipment.id,
        db
    )

    db.commit()
    db.refresh(record)

    return {
        "message": "Maintenance updated successfully",
        "maintenance_id": record.id,
        "maintenance_status": record.status,
        "fault_status": fault.status,
        "equipment_status": equipment.status
    }


# ==========================================
# MANAGER DASHBOARD ANALYTICS API
# ==========================================

@app.get("/dashboard/")
def get_dashboard(db: Session = Depends(get_db)):

    # Repair any outdated equipment statuses before
    # calculating dashboard statistics.
    synchronize_all_equipment_statuses(db)

    total_equipment = db.query(
        models.Equipment
    ).count()

    total_faults = db.query(
        models.FaultReport
    ).count()

    pending_faults = db.query(
        models.FaultReport
    ).filter(
        models.FaultReport.status == "Pending"
    ).count()

    in_progress_faults = db.query(
        models.FaultReport
    ).filter(
        models.FaultReport.status == "In Progress"
    ).count()

    resolved_faults = db.query(
        models.FaultReport
    ).filter(
        models.FaultReport.status == "Resolved"
    ).count()

    total_maintenance = db.query(
        models.Maintenance
    ).count()

    operational_equipment = db.query(
        models.Equipment
    ).filter(
        models.Equipment.status == "Operational"
    ).count()

    equipment_under_maintenance = db.query(
        models.Equipment
    ).filter(
        models.Equipment.status == "Under Maintenance"
    ).count()

    completed_maintenance = db.query(
        models.Maintenance
    ).filter(
        models.Maintenance.status == "Completed"
    ).count()

    overdue_maintenance = db.query(
        models.Maintenance
    ).filter(
        models.Maintenance.scheduled_date < datetime.utcnow(),
        models.Maintenance.status != "Completed"
    ).count()

    completion_rate = (
        round(
            completed_maintenance / total_maintenance * 100,
            1
        )
        if total_maintenance > 0 else 0
    )

    return {
        "total_equipment": total_equipment,
        "total_faults": total_faults,
        "pending_faults": pending_faults,
        "in_progress_faults": in_progress_faults,
        "resolved_faults": resolved_faults,
        "total_maintenance": total_maintenance,
        "operational_equipment": operational_equipment,
        "equipment_under_maintenance": equipment_under_maintenance,
        "completed_maintenance": completed_maintenance,
        "overdue_maintenance": overdue_maintenance,
        "maintenance_completion_rate": completion_rate
    }


# ==========================================
# EQUIPMENT STATUS ANALYTICS
# ==========================================

@app.get("/analytics/equipment-status")
def equipment_status_analytics(
    db: Session = Depends(get_db)
):
    synchronize_all_equipment_statuses(db)

    results = db.query(
        models.Equipment.status,
        func.count(models.Equipment.id)
    ).group_by(
        models.Equipment.status
    ).all()

    return [
        {
            "status": status,
            "count": count
        }
        for status, count in results
    ]


# ==========================================
# FAULT PRIORITY ANALYTICS
# ==========================================

@app.get("/analytics/fault-priority")
def fault_priority_analytics(
    db: Session = Depends(get_db)
):
    results = db.query(
        models.FaultReport.priority,
        func.count(models.FaultReport.id)
    ).group_by(
        models.FaultReport.priority
    ).all()

    return [
        {
            "priority": priority,
            "count": count
        }
        for priority, count in results
    ]


# ==========================================
# MAINTENANCE STATUS ANALYTICS
# ==========================================

@app.get("/analytics/maintenance-status")
def maintenance_status_analytics(
    db: Session = Depends(get_db)
):
    results = db.query(
        models.Maintenance.status,
        func.count(models.Maintenance.id)
    ).group_by(
        models.Maintenance.status
    ).all()

    return [
        {
            "status": status,
            "count": count
        }
        for status, count in results
    ]


# ==========================================
# RECENT FAULT ALERTS
# ==========================================

@app.get("/analytics/recent-alerts")
def recent_fault_alerts(
    db: Session = Depends(get_db)
):
    faults = db.query(
        models.FaultReport
    ).filter(
        models.FaultReport.status != "Resolved"
    ).order_by(
        models.FaultReport.id.desc()
    ).limit(10).all()

    return [
        {
            "id": fault.id,
            "equipment_id": fault.equipment_id,
            "title": fault.title,
            "description": fault.description,
            "priority": fault.priority,
            "status": fault.status,
            "reporter_name": fault.reporter_name
        }
        for fault in faults
    ]




