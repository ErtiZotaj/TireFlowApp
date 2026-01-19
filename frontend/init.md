# TireFlow – Tire Unload Tracking Web Application
A full-stack software engineering project for tracking tire unload operations in tire warehouses.  
This file initializes the project structure, requirements, architecture, features, and tech stack.

---

## 1. Project Overview
**TireFlow** is a web-based application that allows workers to paste raw tire shipment data and automatically convert it into a structured table with brand, size, and quantity.  
Workers can update quantities during unloading using +/– buttons, and the system stores everything in a MySQL database.

The goal is to replace manual Excel/paper tracking with a fast, accurate, digital system.

---

## 2. Problem Statement
Tire shops unload large shipments containing many brands, sizes, and quantities.  
Workers commonly track progress with paper or spreadsheets, leading to:
- Miscounts  
- Slow updates  
- Human error during multi-stage unloading  

**TireFlow** solves this by parsing raw text, generating structured data, and enabling real-time updates.

---

## 3. Project Objectives
- Build a full-stack web application.
- Allow users to paste tire order data directly into the platform.
- Convert raw text into a structured table (brand, size, quantity).
- Provide +/- controls for quantity adjustment.
- Store sessions and updates using Node.js (Express) and MySQL.

---

## 4. Proposed Solution
TireFlow will be implemented as a full-stack system:

### **Frontend**
- HTML  
- CSS  
- JavaScript  

### **Backend**
- Node.js  
- Express.js  

### **Database**
- MySQL  

### Workflow
1. User pastes text.
2. Backend parses text and extracts structured rows.
3. Frontend displays rows in a table.
4. User adjusts quantities with +/-.
5. Backend updates MySQL.

---

## 5. Development Approach
The project follows incremental development:
- Build UI  
- Implement backend routes  
- Build parser logic  
- Connect to MySQL  
- Add update controls  
- Test with real tire data  

---

## 6. System Architecture

**Frontend → Backend → Database**

### Components
- **Frontend UI:** HTML/CSS/JS  
- **API Server:** Node.js + Express  
- **Database:** MySQL  
- **Logic:** Parsing, quantity updates, session saving  

### Architecture Flow
User → Paste Text → Frontend → Backend API → Parser → MySQL → Frontend UI Update

---

## 7. Timeline (Suggested)
- **Week 1–2:** UI layout, requirements  
- **Week 3–4:** Backend API + parsing logic  
- **Week 5–6:** MySQL integration  
- **Week 7:** Quantity update/controls  
- **Week 8:** Testing + documentation  

---

## 8. Expected Challenges
- Differences in supplier text formats  
- Keeping UI fast with large shipments  
- Maintaining reliable backend–database communication  
- Ensuring quantity updates remain accurate during rapid changes  

---

## 9. Files to Be Generated Later
- UML diagrams  
- ER diagram  
- Class diagram  
- Sequence diagram  
- Activity diagram  
- Full frontend  
- Full backend  
- MySQL schema  
- Testing plan  
- Presentation slides  

---

## 10. Project Folder Structure
TireFlow/
 ├── init.md
 ├── requirements/
 ├── design/
 ├── backend/
 ├── frontend/
 └── database/

---

## 11. Status
This is the initialization file.  
All further files (code, diagrams, docs) will be added in upcoming steps.
