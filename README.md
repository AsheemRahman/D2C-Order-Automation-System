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

## 4. Database Schema Design & Idempotency

### MongoDB Collections

1. **`users`**:
   * Stores user credentials, hashed passwords (`bcrypt`), and role (`Admin`, `Manager`, `Employee`).
2. **`orders`**:
   * Fields: `orderId` (unique), `orderDate`, `customerName`, `phoneNumber`, `orderValue`, `paymentType` (`prepaid`/`cod`), `orderStatus` (`unconfirmed`, `confirmed`, `dispatched`, `delivered`, `failed_delivery`, `cancelled`), `dispatchDate`, `expectedDeliveryDate`, `deliveryAttemptDate`, `assignedEmployee`, `hasExceptions`, `dataCorrectionNeeded`.
   * Indexes: `{ orderId: 1 }` (unique), `{ orderStatus: 1, orderDate: 1 }`.
3. **`tasks`**:
   * Represents follow-up exceptions requiring staff attention.
   * Fields: `order`, `orderId`, `customerName`, `customerPhone`, `exceptionType`, `reason`, `priority`, `recommendedAction`, `assignedTo`, `assignedToName`, `deadline`, `status` (`Open`, `In Progress`, `Resolved`), `notes` array.
   * **Idempotency Compound Index**: `{ orderId: 1, exceptionType: 1, status: 1 }`. Ensures that re-evaluating or re-uploading identical orders **never** creates duplicate open tasks!
4. **`rulesettings`**:
   * Configurable SLA thresholds: `unconfirmedHoursThreshold` (default: 2), `dispatchDelayHoursThreshold` (default: 24, adjustable to 12), `highValueThreshold` (default: 5000), and deadline SLA hours.
5. **`importbatches`**:
   * File audit records: `fileName`, `totalRows`, `validRows`, `invalidRows`, `errorSummary`, `uploadedByName`, `createdAt`.
6. **`auditlogs`**:
   * Immutable audit trail: `action`, `entityType`, `entityId`, `orderId`, `performedByName`, `performedByRole`, `details`, `previousValue`, `newValue`, `timestamp`.

---

## 5. Automated Business Rules Engine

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

## 6. Demo Credentials

For quick evaluation, one-click demo login buttons are provided directly on the Login page:

| Role | Email Address | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@gmail.com` | `Admin@123` | Full access (SLA settings, reassignments, imports, audit trail) |
| **Manager** | `manager@gmail.com` | `Manager@123` | Operational access (Task reassignment, bulk workload redistribution, SLA config) |
| **Employee** | `priya@gmail.com` | `Employee@123` | Assigned task view, status updates, internal notes |
| **Employee** | `rahul@gmail.com` | `Employee@123` | Assigned task view, status updates, internal notes |

---

## 7. Setup & Installation Guide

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

## 8. Sample Datasets for Evaluation & Live Interview

The `sample-data/` directory contains pre-generated datasets for demonstration:

1. **`sample-data/120_orders_dataset.xlsx`** (and `.csv`):
   * Comprehensive dataset of 120 realistic D2C orders with deliberate distributions of normal orders, unconfirmed orders, delayed dispatches, delayed shipments, failed deliveries (NDR), high-value orders, and incomplete records.
2. **`sample-data/interview_challenge_with_errors.xlsx`**:
   * Deliberately crafted error dataset containing:
     * Missing mandatory Order ID
     * Duplicate Order ID against existing database
     * Invalid date format string
     * Invalid phone number length (<10 digits)
     * Invalid payment type (`crypto`)
     * Invalid order status (`invalid_status`)

---

## 9. Live Interview Challenge Walkthrough

During your evaluation interview, execute the 5 live challenges effortlessly:

### Challenge 1 & 2: Upload dataset with errors & demonstrate error detection
1. Navigate to **Import Excel/CSV** (`/imports`).
2. Drag and drop `sample-data/interview_challenge_with_errors.xlsx` or browse to select it.
3. Click **Inspect & Preview Data**.
4. The system parses the file without saving bad records:
   * Displays exact counts (e.g. 2 Valid, 4 Invalid).
   * Displays the **Validation Failures** table highlighting exact row numbers and human-readable error reasons (`Missing Order ID`, `Duplicate Order ID`, `Invalid Date format`, `Invalid Payment Type`).
   * Only the valid rows can be imported upon clicking **Confirm & Import**.

### Challenge 3: Change one business rule (e.g. reduce dispatch deadline from 24h to 12h)
1. Log in as Admin or Manager.
2. Navigate to **Rule Engine SLA** (`/settings`).
4. Click **Set to 12 Hours** (or type `12` into the Dispatch Delay Threshold input).
5. Click **Apply & Re-evaluate Orders**.
6. The system immutably logs the change in the Audit Trail and triggers an automated re-evaluation across all existing orders in the database.
7. A green confirmation banner immediately displays the number of new dispatch delay tasks generated!

### Challenge 4: Prevent duplicate tasks when the same file is uploaded
1. Re-upload or re-evaluate the same order dataset.
2. In `backend/src/services/ruleEngine.service.ts`, before task insertion, the engine queries:
   ```typescript
   const existingActiveTask = await Task.findOne({
     orderId: order.orderId,
     exceptionType: ex.exceptionType,
     status: { $in: ['Open', 'In Progress'] },
   });
   if (!existingActiveTask) {
     // Create task
   }
   ```
3. Because compound unique indexes and status checks exist on `{ orderId, exceptionType, status }`, existing open tasks are preserved rather than duplicated.

### Challenge 5: Demonstrate reassigning an overdue task to another employee
1. Navigate to **Follow-up Tasks** (`/tasks`).
2. Click **Filter Overdue SLA** or locate an overdue task marked with a red **SLA Breached** badge.
3. Click the **Reassign** user icon next to the employee's name.
4. Select another employee (e.g. from *Priya Nair* to *Mohammed Faizal*) and click **Confirm Reassign**.
5. The task assignee updates immediately.
6. Navigate to **Audit Trail** (`/audit-logs`) to see the recorded event:
   * Action: `TASK_REASSIGNED`
   * Order ID: `NAT-XXXXX`
   * Previous Value: `{ assignedToName: 'Priya Nair' }`
   * New Value: `{ assignedToName: 'Mohammed Faizal' }`
   * Performed By: Current logged-in user.

---

## 10. Business Impact Analysis (Assignment Section 4)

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

## 11. Backend Automated Testing

Run the automated test suite verifying all 5 business rules, SLA logic, and date parsing:
```bash
cd backend
npm test
```
**Test Results:** 13/13 unit tests pass (100% test pass rate).

---

## 12. REST API Documentation Summary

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
