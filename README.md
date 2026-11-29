

\# Smart Maintenance 360



\*\*Industrial Equipment Maintenance and Fault Management Platform\*\*



Smart Maintenance 360 is a web-based application designed to manage industrial equipment, report faults, organize maintenance work orders, and monitor operational performance through a centralized dashboard.



\## Features



\### Equipment Management

\- Add, view, update and delete equipment.

\- Track equipment status and location.



\### Fault Management

\- Report equipment faults.

\- Set fault priority.

\- Track fault resolution.

\- Automatically synchronize fault status with completed maintenance work orders.



\### Maintenance Management

\- Create maintenance work orders.

\- Assign technicians.

\- Schedule maintenance.

\- Record actions taken and completion status.



\### Dashboard and Analytics

\- Monitor equipment and fault statistics.

\- View equipment status distribution.

\- Analyze fault priorities.

\- Track maintenance completion.

\- Monitor recent fault alerts.



\## Technology Stack



| Component | Technologies |

|---|---|

| Backend | Python, FastAPI |

| Database | SQLite, SQLAlchemy |

| Data validation | Pydantic |

| Frontend | HTML, CSS, JavaScript |

| UI framework | Bootstrap 5 |

| Charts | Chart.js |

| API documentation | Swagger UI |



\## Project Structure



```text

SmartMaintenanceSystem1/

├── main.py

├── database.py

├── models.py

├── schemas.py

├── requirements.txt

├── README.md

├── .gitignore

└── frontend/

&#x20;   ├── index.html

&#x20;   ├── style.css

&#x20;   └── script.js

```



\## Installation



\### 1. Clone the repository



```bash

git clone YOUR\_GITHUB\_REPOSITORY\_URL

cd SmartMaintenanceSystem1

```



\### 2. Create a virtual environment



```bash

python -m venv venv

```



\### 3. Activate the environment (Windows)



```bash

venv\\Scripts\\activate

```



\### 4. Install dependencies



```bash

pip install -r requirements.txt

```



\### 5. Start the application



```bash

uvicorn main:app --reload

```



\## Access the Application



\- Frontend: http://127.0.0.1:8000

\- API documentation: http://127.0.0.1:8000/docs

\- Health check: http://127.0.0.1:8000/api/health



\## API Modules



\- Equipment management

\- Fault reporting and status management

\- Maintenance work orders

\- Dashboard statistics

\- Equipment status analytics

\- Fault priority analytics

\- Maintenance status analytics

\- Recent fault alerts



\## Demonstration Statistics



\- Equipment: 11

\- Fault reports: 7

\- Resolved faults: 7

\- Completed maintenance work orders: 6

\- Operational equipment: 11

\- Maintenance completion rate: 100%



\*These are current demonstration database values and may change during testing.\*



\## Project Objective



To provide a centralized industrial maintenance platform that improves equipment monitoring, fault tracking, maintenance coordination, and operational visibility.



\## Version



\*\*2.2.0\*\*



