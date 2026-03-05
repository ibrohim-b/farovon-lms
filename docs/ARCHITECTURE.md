# System Architecture 🏗️

Farovon LMS follows a modern, decoupled architecture designed for scalability and high performance.

## 📐 Overall Design

```mermaid
graph TD
    User((User)) -->|HTTPS| Frontend[React / Vite SPA]
    Frontend -->|REST API| Backend[FastAPI / Python]
    Backend -->|SQLAlchemy| DB[(SQLite / PostgreSQL)]
    Backend -->|Auth| JWT[JWT Authentication]
```

## 💻 Frontend Layer
- **Framework**: React 19 (using the latest features).
- **Routing**: `react-router-dom` v7 with role-based `ProtectedRoute` guards.
- **State Management**: Context API for Auth and Motivation/XP persistence.
- **Styling**: Vanilla CSS for maximum performance and bespoke premium aesthetics.
- **Interactive Components**:
  - `Dnd-kit` for the Course Builder.
  - `Chart.js` for data visualization.
  - `Driver.js` for interactive onboarding tours.

## ⚙️ Backend Layer
- **Framework**: FastAPI (High-performance Python web framework).
- **ORM**: SQLAlchemy for flexible database management.
- **Security**: JWT-based authentication with `passlib` for password hashing.
- **Modules**:
  - `auth`: Advanced role-based access control (Admin, HR, Mentor, Employee, Intern).
  - `gamification`: Complex logic for XP calculation and shop redemptions.
  - `faq`: Full-text search (FTS5) for integrated knowledge management.

## 🗄️ Database Schema (Core Items)

- **Users**: Extended profiles with roles and balances (Points/XP).
- **Courses**: Hierarchical structure (Course -> Module -> Lesson).
- **Shop**: Inventory management with approval workflows.
- **Forum**: Thread-based communication linked to FAQ entries.

## 🚀 Deployment & Scalability
The system is designed to be containerized using Docker. The backend can easily transition from SQLite to a production-grade PostgreSQL instance via environment variables.
