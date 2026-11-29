
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


# ==========================================
# EQUIPMENT SCHEMAS
# ==========================================

class EquipmentCreate(BaseModel):
    name: str
    category: str
    location: str
    status: str = "Operational"


class EquipmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    location: str
    status: str
    created_at: datetime


# ==========================================
# FAULT REPORT SCHEMAS
# ==========================================

class FaultReportCreate(BaseModel):
    equipment_id: int
    reporter_name: str
    title: str
    description: str
    priority: str = "Medium"


class FaultReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    equipment_id: int
    reporter_name: str
    title: str
    description: str
    priority: str
    status: str
    reported_at: datetime


# ==========================================
# MAINTENANCE SCHEMAS
# ==========================================

class MaintenanceCreate(BaseModel):
    fault_id: int
    technician_name: str
    action_taken: Optional[str] = None
    status: str = "Assigned"
    scheduled_date: Optional[datetime] = None


class MaintenanceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    fault_id: int
    technician_name: str
    action_taken: Optional[str] = None
    status: str
    scheduled_date: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class MaintenanceUpdate(BaseModel):
    status: Optional[str] = None
    action_taken: Optional[str] = None
