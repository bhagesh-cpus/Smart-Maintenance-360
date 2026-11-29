
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime

from database import Base


# 1. Equipment Table
class Equipment(Base):
    __tablename__ = "equipment"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    category = Column(String(100), nullable=False)
    location = Column(String(150), nullable=False)
    status = Column(String(50), default="Operational")
    created_at = Column(DateTime, default=datetime.utcnow)

    fault_reports = relationship(
        "FaultReport",
        back_populates="equipment"
    )


# 2. Fault Reports Table
class FaultReport(Base):
    __tablename__ = "fault_reports"

    id = Column(Integer, primary_key=True, index=True)
    equipment_id = Column(Integer, ForeignKey("equipment.id"), nullable=False)
    reporter_name = Column(String(100), nullable=False)
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    priority = Column(String(30), default="Medium")
    status = Column(String(30), default="Pending")
    reported_at = Column(DateTime, default=datetime.utcnow)

    equipment = relationship(
        "Equipment",
        back_populates="fault_reports"
    )

    maintenance = relationship(
        "Maintenance",
        back_populates="fault_report",
        uselist=False
    )


# 3. Maintenance Table
class Maintenance(Base):
    __tablename__ = "maintenance"

    id = Column(Integer, primary_key=True, index=True)
    fault_id = Column(
        Integer,
        ForeignKey("fault_reports.id"),
        nullable=False,
        unique=True
    )
    technician_name = Column(String(100), nullable=False)
    action_taken = Column(Text, nullable=True)
    status = Column(String(30), default="Assigned")
    scheduled_date = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    fault_report = relationship(
        "FaultReport",
        back_populates="maintenance"
    )
