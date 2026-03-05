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

def migrate_db():
    """Apply lightweight SQLite column migrations that can't be done by create_all."""
    import sqlite3
    db_path = SQLALCHEMY_DATABASE_URL.replace("sqlite:///", "")
    con = sqlite3.connect(db_path)
    cur = con.cursor()

    # ── shop_items ────────────────────────────────────────────────────────────
    cur.execute("PRAGMA table_info(shop_items)")
    columns = [row[1] for row in cur.fetchall()]
    if "stock" not in columns:
        cur.execute("ALTER TABLE shop_items ADD COLUMN stock INTEGER")
        con.commit()
        print("Migration: added 'stock' column to shop_items.")

    # ── forum_replies ─────────────────────────────────────────────────────────
    cur.execute("PRAGMA table_info(forum_replies)")
    reply_cols = [row[1] for row in cur.fetchall()]
    if "like_count" not in reply_cols:
        cur.execute("ALTER TABLE forum_replies ADD COLUMN like_count INTEGER DEFAULT 0")
        con.commit()
        print("Migration: added 'like_count' column to forum_replies.")

    # ── forum_threads ─────────────────────────────────────────────────────────
    cur.execute("PRAGMA table_info(forum_threads)")
    thread_cols = [row[1] for row in cur.fetchall()]
    if "faq_entry_id" not in thread_cols:
        cur.execute("ALTER TABLE forum_threads ADD COLUMN faq_entry_id INTEGER REFERENCES faq_entries(id)")
        con.commit()
        print("Migration: added 'faq_entry_id' column to forum_threads.")

    # ── FTS5 virtual table ────────────────────────────────────────────────────
    cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='faq_fts'")
    if not cur.fetchone():
        cur.execute("""
            CREATE VIRTUAL TABLE faq_fts USING fts5(
                entry_id UNINDEXED,
                title,
                body,
                answers_text,
                tokenize='unicode61 remove_diacritics 2'
            )
        """)
        con.commit()
        print("Migration: created 'faq_fts' FTS5 virtual table.")

    # ── FTS Sync Triggers ─────────────────────────────────────────────────────
    # Create triggers to keep faq_fts in sync with faq_entries
    for event, suffix in [("INSERT", "ai"), ("DELETE", "ad"), ("UPDATE", "au")]:
        trigger_name = f"faq_entries_{suffix}"
        cur.execute(f"SELECT name FROM sqlite_master WHERE type='trigger' AND name='{trigger_name}'")
        if not cur.fetchone():
            if event == "INSERT":
                cur.execute(f"""
                    CREATE TRIGGER {trigger_name} AFTER INSERT ON faq_entries BEGIN
                        INSERT INTO faq_fts(entry_id, title, body) VALUES (new.id, new.title, new.body);
                    END;
                """)
            elif event == "DELETE":
                cur.execute(f"""
                    CREATE TRIGGER {trigger_name} AFTER DELETE ON faq_entries BEGIN
                        DELETE FROM faq_fts WHERE entry_id = old.id;
                    END;
                """)
            elif event == "UPDATE":
                cur.execute(f"""
                    CREATE TRIGGER {trigger_name} AFTER UPDATE ON faq_entries BEGIN
                        DELETE FROM faq_fts WHERE entry_id = old.id;
                        INSERT INTO faq_fts(entry_id, title, body) VALUES (new.id, new.title, new.body);
                    END;
                """)
            con.commit()
            print(f"Migration: created trigger {trigger_name}")

    # ── faq_suggestions (created by SQLAlchemy create_all, but ensure it exists) ─
    cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='faq_suggestions'")
    if not cur.fetchone():
        cur.execute("""
            CREATE TABLE IF NOT EXISTS faq_suggestions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                suggested_by TEXT NOT NULL REFERENCES users(id),
                title TEXT NOT NULL,
                body TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'PENDING',
                reviewed_by TEXT REFERENCES users(id),
                reviewed_at DATETIME,
                review_note TEXT,
                xp_paid INTEGER NOT NULL DEFAULT 0,
                faq_entry_id INTEGER REFERENCES faq_entries(id),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        con.commit()
        print("Migration: created 'faq_suggestions' table.")

    con.close()

def seed_db():
    from backend.models import User, RoleEnum, Course, StatusEnum, Module, Lesson, LessonTypeEnum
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

        course_count = db.query(Course).count()
        if course_count == 0:
            sample_questions = [
                {"id": "q1", "question": "What is the primary purpose of the onboarding program?", "options": ["To complete paperwork", "To integrate into the company culture and tools", "To choose your job role", "To meet HR only"], "correct": 1},
                {"id": "q2", "question": "Which tool does Farovon use for project management?", "options": ["Trello", "Asana", "Jira", "Basecamp"], "correct": 2},
                {"id": "q3", "question": "What should you do if you have a question about company policy?", "options": ["Figure it out yourself", "Ask your mentor or HR", "Search online", "Ignore it"], "correct": 1},
            ]

            # General onboarding for everyone
            general_course = Course(
                title="General Onboarding Program",
                description="Welcome to Farovon! This mandatory onboarding course covers company culture, tools, and key policies every new team member must complete.",
                author_id="hr1",
                status=StatusEnum.PUBLISHED,
                audience_tags=["ALL", "ONBOARDING"],
                cover_image_url=None,
                pass_percentage=70,
            )
            db.add(general_course)
            db.flush()

            m1 = Module(title="Welcome & Company Culture", order_index=0, course_id=general_course.id)
            db.add(m1)
            db.flush()
            db.add(Lesson(title="Welcome Video from CEO", order_index=0, type=LessonTypeEnum.VIDEO, is_mandatory=True,
                content_data={"type": "video", "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}, module_id=m1.id))
            db.add(Lesson(title="Our Values & Mission", order_index=1, type=LessonTypeEnum.ARTICLE, is_mandatory=False,
                content_data={"type": "article", "text": "# Our Mission\n\nFarovon is dedicated to empowering teams through continuous learning and development.\n\n## Our Core Values\n\n- **Excellence** — We strive for the highest quality in everything we do\n- **Collaboration** — We work together as one team\n- **Growth** — We invest in the development of every team member\n\n## What to Expect\n\nDuring your first weeks, you will meet your team, get set up with our tools, and complete this onboarding program."}, module_id=m1.id))

            m2 = Module(title="Tools & Processes", order_index=1, course_id=general_course.id)
            db.add(m2)
            db.flush()
            db.add(Lesson(title="Company Tools Overview", order_index=0, type=LessonTypeEnum.ARTICLE, is_mandatory=True,
                content_data={"type": "article", "text": "# Company Tools\n\nHere are the key tools you'll use every day:\n\n## Communication\n- **Slack** — Primary messaging platform.\n- **Email** — For formal communication.\n\n## Project Management\n- **Jira** — Track tasks, sprints, and project progress.\n\n## Documentation\n- **Notion** — Company wiki and runbooks.\n- **Google Drive** — File storage and collaboration.\n\nYour IT manager will send account invitations on your first day."}, module_id=m2.id))
            db.add(Lesson(title="Onboarding Knowledge Check", order_index=1, type=LessonTypeEnum.QUIZ, is_mandatory=True,
                content_data={"type": "quiz", "questions": sample_questions}, module_id=m2.id))

            m3 = Module(title="Final Assessment", order_index=2, course_id=general_course.id)
            db.add(m3)
            db.flush()
            db.add(Lesson(title="Onboarding Certification Exam", order_index=0, type=LessonTypeEnum.EXAM, is_mandatory=True,
                content_data={"type": "exam", "questions": sample_questions, "pass_percentage": 70}, module_id=m3.id))

            # Intern-specific onboarding
            intern_course = Course(
                title="Intern Onboarding Bootcamp",
                description="A focused 2-week bootcamp designed specifically for new interns. Covers department structure, mentorship program, and your first 30-day roadmap.",
                author_id="mentor1",
                status=StatusEnum.PUBLISHED,
                audience_tags=["INTERN", "ONBOARDING"],
                cover_image_url=None,
                pass_percentage=70,
            )
            db.add(intern_course)
            db.flush()

            im1 = Module(title="Your First Week", order_index=0, course_id=intern_course.id)
            db.add(im1)
            db.flush()
            db.add(Lesson(title="Meet Your Mentor", order_index=0, type=LessonTypeEnum.ARTICLE, is_mandatory=True,
                content_data={"type": "article", "text": "# Meet Your Mentor\n\nYou'll be paired with a senior mentor for the duration of your internship.\n\n## What Your Mentor Does\n\n- Answers your questions about processes and tools\n- Reviews your work and provides feedback\n- Meets with you weekly to track your progress"}, module_id=im1.id))

            db.commit()
            print("Database seeded with sample onboarding courses.")
    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()


def seed_ai_board():
    """Ensure the 🤖 AI Support forum board exists. Called once on startup."""
    from backend.models import Forum, User
    db = SessionLocal()
    try:
        existing = db.query(Forum).filter(Forum.name == "🤖 AI Support").first()
        if not existing:
            creator = db.query(User).first()
            if not creator:
                return  # No users yet — will be seeded on next startup
            board = Forum(
                name="🤖 AI Support",
                description="Threads created by the AI assistant. Open threads are awaiting human answers; archived threads were resolved by the AI.",
                creator_id=creator.id,
            )
            db.add(board)
            db.commit()
            print("Seeded '🤖 AI Support' forum board.")
    except Exception as e:
        print(f"Error seeding AI board: {e}")
        db.rollback()
    finally:
        db.close()
