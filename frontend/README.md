# Smart Maintenance 360

**Industrial Equipment Maintenance and Fault Management Platform**

Smart Maintenance 360 is a web-based equipment maintenance management system designed to help organizations monitor industrial equipment, report faults, manage maintenance work orders, and track operational performance through a centralized dashboard.

## Features

### 1. Equipment Management
- Add new equipment.
- View registered equipment.
- Update equipment information.
- Delete equipment records.
- Track equipment operational status.

### 2. Fault Management
- Report equipment faults.
- Select fault priority.
- View reported incidents.
- Update fault status.
- Synchronize fault resolution with completed maintenance work orders.

### 3. Maintenance Management
- Create maintenance work orders.
- Assign technicians.
- Schedule maintenance activities.
- Record maintenance actions.
- Track work order status.
- Record completion timestamps.

### 4. Dashboard
- Total equipment and fault statistics.
- Open and resolved fault counts.
- Operational equipment overview.
- Maintenance completion rate.
- Overdue maintenance tracking.

### 5. Analytics
- Equipment status distribution.
- Fault priority analysis.
- Maintenance status analysis.
- Recent fault alerts.

## Technology Stack

**Backend**
- Python
- FastAPI
- SQLAlchemy
- Pydantic

**Frontend**
- HTML5
- CSS3
- JavaScript
- Bootstrap 5
- Chart.js

**Database**
- SQLite

**Development Tools**
- Visual Studio Code
- Git and GitHub
- FastAPI Swagger UI

## Project Structure

```text
SmartMaintenanceSystem1/
│
├── main.py
├── database.py
├── models.py
├── schemas.py
├── maintenance.db
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── README.md
└── venv/
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd SmartMaintenanceSystem1
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

### 3. Activate the virtual environment

Windows:

```bash
venv\Scripts\activate
```

### 4. Install dependencies

```bash
pip install fastapi sqlalchemy pydantic uvicorn
```

### 5. Run the application

```bash
uvicorn main:app --reload
```

### 6. Open the application

Frontend:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

## API Modules

| Module | Operations |
|---|---|
| Equipment | Create, Read, Update, Delete |
| Faults | Create, Read, Update Status |
| Maintenance | Create, Read, Update |
| Dashboard | Operational statistics |
| Analytics | Equipment, Fault and Maintenance analytics |
| Health | Application health check |

## Current Demonstration Statistics

- Registered equipment: 11
- Reported faults: 7
- Resolved faults: 7
- Completed maintenance work orders: 6
- Operational equipment: 11
- Maintenance completion rate: 100%

*These are demonstration database values and may change as records are added or updated.*

## Project Objective

The objective of Smart Maintenance 360 is to provide a centralized platform for monitoring industrial equipment, managing fault reports, organizing maintenance activities, and improving visibility into equipment performance and maintenance operations.

## Version

**Version:** 2.2.0

**Project:** Smart Maintenance 360