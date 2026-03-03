from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.database import engine, Base, seed_db
from backend.routers import auth, courses, admin, analytics, forum, comments

# Create tables
Base.metadata.create_all(bind=engine)
seed_db()

app = FastAPI(title="Farovon LMS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(courses.router)
app.include_router(admin.router)
app.include_router(analytics.router)
app.include_router(forum.router)
app.include_router(comments.router)

@app.get("/")
async def root():
    return {"message": "Welcome to Farovon LMS API"}
