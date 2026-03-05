# Farovon LMS 🚀

**Empowering Teams Through Integrated Learning, Gamification, and Collaboration.**

Farovon LMS is a state-of-the-art Learning Management System designed for modern enterprises. It combines a robust course builder, real-time analytics, a gamified rewards system, and a collaborative forum into a single, seamless experience.

![Project Preview](https://via.placeholder.com/800x400?text=Farovon+LMS+Interface) *(Replace with actual screenshot)*

## 🌟 Key Features

- **🎯 Intelligent Onboarding**: Automated course assignments for new hires and interns.
- **🛠️ Professional Course Builder**: Drag-and-drop interface for creating complex modules and lessons (Videos, Quizzes, Exams).
- **🎮 Gamification (Shop & Points)**: Earn XP and Farovon Coins to redeem real-world rewards.
- **📊 Real-time Analytics**: Comprehensive insights for HR, CEO, and Mentors to track team progress.
- **💬 Community Forum**: Structured discussions and integrated FAQ management.
- **⚡ Ultra-Responsive UI**: Built with React and Vanilla CSS for a premium, fast-loading experience.

## 🚀 Quick Start

### Prerequisites
- Python 3.9+
- Node.js 18+

### Backend Setup
1. `cd backend`
2. `pip install -r requirements.txt`
3. `uvicorn main:app --reload`
*The database (SQLite) will automatically seed with default users and courses on first start.*

### Frontend Setup
1. `npm install`
2. `npm run dev`

### Default Credentials
| Role | Email | Password |
|---|---|---|
| Admin/CEO | `ceo@farovon.tj` | `password` |
| HR | `hr@farovon.tj` | `password` |
| Mentor | `mentor@farovon.tj` | `password` |

## 🛠️ Tech Stack

- **Frontend**: React 19, Vite, TypeScript, Lucide Icons, Chart.js.
- **Backend**: FastAPI (Python), SQLAlchemy, Pydantic.
- **Database**: SQLite (default) / PostgreSQL support.
- **Design**: Modern Vanilla CSS, Glassmorphism, Micro-animations.

## 📚 Documentation

- [Features Deep Dive](docs/FEATURES.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Presentation Guide](docs/PRESENTATION.md)

---
*Built with ❤️ for the Hackathon.*
