from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base

SQLALCHEMY_DATABASE_URL = "sqlite:///./lms.db"  # Defaults to SQLite for immediate running, can be configured to PostgreSQL via env vars.

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False} if "sqlite" in SQLALCHEMY_DATABASE_URL else {}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def seed_db():
    from backend.models import User, RoleEnum
    from backend.deps import get_password_hash
    db = SessionLocal()
    try:
        user_count = db.query(User).count()
        if user_count == 0:
            p_hash = get_password_hash("password")
            seed_users = [
                User(id="ceo1", name="CEO Admin", email="ceo@farovon.tj", role=RoleEnum.ADMIN, hashed_password=p_hash),
                User(id="hr1", name="HR Manager", email="hr@farovon.tj", role=RoleEnum.HR, hashed_password=p_hash),
                User(id="mentor1", name="Senior Mentor", email="mentor@farovon.tj", role=RoleEnum.MENTOR, hashed_password=p_hash),
                User(id="employee1", name="Dilshod Employee", email="dilshod@farovon.tj", role=RoleEnum.EMPLOYEE, hashed_password=p_hash),
                User(id="newcomer1", name="Firuz Intern", email="firuz@farovon.tj", role=RoleEnum.INTERN, hashed_password=p_hash),
            ]
            db.add_all(seed_users)
            db.commit()
            print("Database seeded with initial users (password: 'password').")
    except Exception as e:
        print(f"Error seeding database: {e}")
    finally:
        db.close()
