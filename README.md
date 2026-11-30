## 1. Project Overview

The **D2C Order Follow-up Automation System** is an enterprise-grade internal operations web application built for Direct-to-Consumer (D2C) brands. In rapid eCommerce fulfillment, orders encounter operational friction daily:
* Orders remain unconfirmed and unattended.
* Warehouse dispatch SLAs are breached without warning.
* Shipments exceed their Expected Delivery Date (EDD) without delivery proof.
* Courier partners flag failed delivery attempts (NDR - Non-Delivery Report).
* High-value orders run the risk of Return-to-Origin (RTO) or cancellation.

This system replaces chaotic spreadsheets and ad-hoc WhatsApp communication with **automated order ingestion**, a **configurable SLA Rules Engine**, **automated follow-up task assignment**, **real-time workload balancing**, **daily CSV reporting**, and an **immutable audit trail**.

---

## 2. Technology Stack

### Frontend Application (`frontend/`)
* **Framework:** Next.js 14 (App Router) with TypeScript
* **Styling & Design System:** Tailwind CSS, custom enterprise slate/emerald palette
* **Icons:** Lucide React
* **Data Visualizations:** Recharts (Interactive category & workload charts)
* **HTTP Client:** Axios with JWT request interceptors & automated 401 handling
* **Forms & Validation:** React Hook Form + Zod
* **Notifications:** Sonner Toast Notifications

### Backend API Application (`backend/`)
* **Runtime & Framework:** Node.js, Express.js with TypeScript
* **Architecture:** Modular 3-tier REST architecture (Controllers, Services, Models, Middleware)
* **Database & ODM:** MongoDB Atlas / MongoDB Server with Mongoose ODM
* **Security & Auth:** JWT (JSON Web Tokens) with Role-Based Access Control (RBAC) + bcrypt password hashing
* **File Ingestion:** Multer (Memory Storage) + SheetJS `xlsx` (parsing Excel `.xlsx`/`.xls` and `.csv`)
* **Report Generation:** `json2csv` (streamable CSV exports)
* **Date Calculations:** `date-fns` (SLA threshold calculations)

---

## 3. System Architecture

```mermaid
flowchart TD
    subgraph Client["Frontend Application (Next.js 14 App Router)"]
        UI["Tailwind CSS + Lucide Icons + Recharts"]
        AuthContext["Auth Context + JWT Storage"]
        Pages["Pages: /dashboard, /orders, /tasks, /imports, /employees, /reports, /audit-logs, /settings"]
        AxiosClient["Axios Client (Bearer Token Interceptor)"]
    end

    subgraph API["Backend REST Server (Node.js + Express + TypeScript)"]
        Router["Express Router (/api/*)"]
        AuthMid["Auth & RBAC Middleware"]
        ValMid["Zod Request Validation"]

        subgraph Services
            S_Import["import.service (XLSX/CSV Parser & Error Inspector)"]
            S_Rules["ruleEngine.service (5 SLA Business Rules + Dynamic Thresholds)"]
            S_Task["task.service (Idempotency, Assignment & Notes)"]
            S_Report["report.service (Aggregations & CSV Stream)"]
            S_Audit["audit.service (Immutable Event Trail)"]
        end
    end

    subgraph Database["MongoDB Storage (Mongoose ODM)"]
        Col_Users[("users")]
        Col_Orders[("orders")]
        Col_Tasks[("tasks")]
        Col_Imports[("importbatches")]
        Col_Rules[("rulesettings")]
        Col_Audit[("auditlogs")]
    end

    Client -->|REST HTTP Requests| Router
    Router --> AuthMid --> ValMid
    ValMid --> Services
    Services --> Database
```

---

## 4. Automated Business Rules Engine

The Express backend evaluates 5 core business rules (+ missing data detection):

| Rule # | Exception Name | Threshold | Priority | Recommended Action | Deadline |
|---|---|---|---|---|---|
| **Rule 1** | `UNCONFIRMED_DELAY` | Unconfirmed &gt; 2 Hours | Medium | Call customer via phone/SMS to confirm order items and verify delivery address. | 2 Hours |
| **Rule 2** | `DISPATCH_DELAY` | Confirmed &gt; 24 Hours without dispatch (configurable to 12h) | High | Escalate to warehouse fulfillment team to expedite packaging and dispatch immediately. | 4 Hours |
| **Rule 3** | `SHIPMENT_DELAY` | Dispatched order past Expected Delivery Date (EDD) without delivery | High | Check courier tracking portal and raise an urgent transit escalation ticket with logistics partner. | 8 Hours |
| **Rule 4** | `FAILED_DELIVERY_ATTEMPT` | Courier reported failed delivery attempt (NDR) | High | Contact customer immediately via call to resolve address/door-closed issue and request courier re-attempt. | 4 Hours (Immediate) |
| **Rule 5** | `HIGH_VALUE_OVERDUE` | Order value &ge; ₹5,000 overdue & undelivered past EDD | High | VIP customer care escalation: Dedicated manager outreach and priority courier expedite. | 4 Hours |
| **Sanity** | `DATA_CORRECTION_REQUIRED` | Dispatched order missing EDD or dispatch date | Medium | Review logistics records and supply missing dispatch or delivery timestamps. | 12 Hours |

---

## 5. Demo Credentials

For quick evaluation, one-click demo login buttons are provided directly on the Login page:

| Role | Email Address | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@gmail.com` | `Admin@123` | Full access (SLA settings, reassignments, imports, audit trail) |
| **Manager** | `manager@gmail.com` | `Manager@123` | Operational access (Task reassignment, bulk workload redistribution, SLA config) |
| **Employee** | `priya@gmail.com` | `Employee@123` | Assigned task view, status updates, internal notes |
| **Employee** | `rahul@gmail.com` | `Employee@123` | Assigned task view, status updates, internal notes |

---

## 6. Setup & Installation Guide

### Prerequisites
* Node.js v18+ (tested on Node.js v25)
* MongoDB database (MongoDB Atlas connection string or local MongoDB on `mongodb://127.0.0.1:27017/naturax_d2c`)

### 1. Backend Setup
```bash
cd backend
npm install
```
Configure `backend/.env` (pre-created):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/naturax_d2c
JWT_SECRET=jwt_secret_key_2026_xyz987
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000
NODE_ENV=development
```

### 2. Run Backend Server
```bash
cd backend
npm run dev
# Server will start on http://localhost:5000
```

### 4. Frontend Setup & Run
Open a separate terminal:
```bash
cd frontend
npm install
npm run dev
# Access the web portal at http://localhost:3000
```

---



## 7. Business Impact Analysis (Assignment Section 4)

### 1. How the system reduces manual work
In traditional D2C setups, support agents manually export order sheets from Shopify/WooCommerce, cross-reference them in Excel with courier tracking portals (Shiprocket, Delhivery, Bluedart), and manually notify colleagues over WhatsApp.  
* **Automation Benefit:** Ingesting spreadsheets triggers automated evaluation against all 5 SLA rules in milliseconds. Tasks are automatically created, prioritized, and distributed to employees without human intervention.

### 2. How it prevents orders from being forgotten
* Manual tracking fails because rows hidden in large Excel sheets get missed, especially during peak sales.
* This platform converts silent delay conditions into active, deadline-driven task cards with priority badges (`High`, `Medium`, `Low`).
* Tasks remain prominently displayed in the **Immediate Action Queue** and **Overdue SLA** filters until an employee actively resolves them and records a resolution note.

### 3. Which metrics show whether the system is effective
1. **Average Resolution Time (MTTR - Mean Time to Resolution):** Decrease in hours taken from exception detection to customer contact.
2. **RTO (Return-to-Origin) Percentage:** Significant reduction in NDR orders converting into returned shipments.
3. **Dispatch SLA Adherence:** Percentage of confirmed orders dispatched within the 24-hour target.
4. **Customer Churn & Inbound WISMO (Where Is My Order) Ticket Rate:** Drop in frustrated customer complaints.

### 4. Estimating time saved per day
* **Manual workflow:** A team of 4 coordinators spends ~2 hours each morning auditing 500+ spreadsheet rows and another 1.5 hours coordinating assignments via WhatsApp = **~14 hours of manual labor daily**.
* **Automated system:** Ingestion and exception generation take **under 10 seconds**. Coordinators immediately begin taking action on prioritized tasks.
* **Estimated Savings:** **~12 to 14 man-hours saved per day** (equivalent to ~1.5 full-time employee equivalents).

### 5. Current limitations & future roadmap
* **Simulated Webhooks:** In this release, logistics updates are batch-imported via CSV/Excel rather than real-time courier webhooks.
* **Future Integrations:**
  * Direct Shiprocket / Delhivery API webhooks for automated NDR detection.
  * Automated WhatsApp Business API notifications (Gupshup / Interakt) for one-click customer confirmation messages.

---

## 8. REST API Documentation Summary

| Method | Endpoint | Description | Role Required |
|---|---|---|---|
| `POST` | `/api/auth/login` | User authentication & JWT issuance | Public |
| `GET` | `/api/auth/me` | Fetch active user profile | Authenticated |
| `GET` | `/api/auth/employees` | List active employees for assignment dropdowns | Authenticated |
| `GET` | `/api/orders` | Paginated orders with multi-filter & search | Authenticated |
| `GET` | `/api/orders/:id` | Order details with linked exception tasks | Authenticated |
| `POST` | `/api/orders` | Create new manual order & evaluate rules | Authenticated |
| `PATCH` | `/api/orders/:id` | Update order logistics & re-evaluate rules | Authenticated |
| `GET` | `/api/tasks` | Follow-up tasks with priority & status filters | Authenticated |
| `PATCH` | `/api/tasks/:id/assign` | Reassign task to another employee | Manager / Admin |
| `PATCH` | `/api/tasks/:id/status` | Transition task status (Open &rarr; In Progress &rarr; Resolved) | Authenticated |
| `POST` | `/api/tasks/:id/notes` | Add internal timeline note to task | Authenticated |
| `POST` | `/api/imports/preview` | Upload Excel/CSV & inspect validation failures | Manager / Admin |
| `POST` | `/api/imports/confirm` | Atomic insert of valid orders & batch creation | Manager / Admin |
| `GET` | `/api/imports/batches` | View file upload batch history | Authenticated |
| `GET` | `/api/imports/sample-template` | Download clean sample Excel template | Authenticated |
| `GET` | `/api/dashboard/stats` | Aggregated KPI card counts | Authenticated |
| `GET` | `/api/dashboard/charts` | Recharts data for categories & staff workload | Authenticated |
| `GET` | `/api/dashboard/immediate-actions` | Urgent top 10 high-priority/overdue tasks | Authenticated |
| `GET` | `/api/reports/daily` | Filterable daily exception report | Authenticated |
| `GET` | `/api/reports/export` | Download daily report as CSV file | Authenticated |
| `GET` | `/api/audit-logs` | Immutable audit trail records | Authenticated |
| `GET` | `/api/config` | Read active SLA thresholds | Authenticated |
| `PATCH` | `/api/config` | Update SLA thresholds & trigger order re-evaluation | Manager / Admin |
| `GET` | `/api/employees/workload` | Detailed employee task counts & capacity meters | Authenticated |
| `POST` | `/api/employees/reassign` | Bulk transfer pending tasks between employees | Manager / Admin |
