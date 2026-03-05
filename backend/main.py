from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.database import engine, Base, get_db, seed_db, migrate_db, seed_ai_board
from backend.routers import auth, courses, admin, analytics, forum, comments, gamification, faq
from backend.routers.gamification import seed_shop_items

# Create tables & apply lightweight column migrations
Base.metadata.create_all(bind=engine)
migrate_db()
seed_db()

# Seed default shop items
from backend.database import SessionLocal as _SL
_seed_db = _SL()
try:
    seed_shop_items(_seed_db)
finally:
    _seed_db.close()

# Seed the AI Support forum board
seed_ai_board()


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
app.include_router(gamification.router)
app.include_router(faq.router)

@app.get("/")
async def root():
    return {"message": "Welcome to Farovon LMS API"}
