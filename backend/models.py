from sqlalchemy import Column, String, Integer, Boolean, ForeignKey, Enum, DateTime, JSON, Text
from sqlalchemy.orm import relationship
import enum
import datetime
from backend.database import Base

class RoleEnum(str, enum.Enum):
    ADMIN = "ADMIN"
    HR = "HR"
    MENTOR = "MENTOR"
    EMPLOYEE = "EMPLOYEE"
    INTERN = "INTERN"
    CEO = "CEO"
    STUDENT = "STUDENT"
    TEACHER = "TEACHER"

class StatusEnum(str, enum.Enum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED = "ARCHIVED"

class LessonTypeEnum(str, enum.Enum):
    ARTICLE = "ARTICLE"
    VIDEO = "VIDEO"
    AUDIO = "AUDIO"
    QUIZ = "QUIZ"
    EXAM = "EXAM"

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=True)
    name = Column(String)
    role = Column(Enum(RoleEnum), default=RoleEnum.EMPLOYEE)
    hashed_password = Column(String)
    has_seen_onboarding_tour = Column(Boolean, default=False)

class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(String) # Rich Text
    cover_image_url = Column(String)
    author_id = Column(String, ForeignKey("users.id"))
    status = Column(Enum(StatusEnum), default=StatusEnum.DRAFT)
    audience_tags = Column(JSON) # Array of Strings
    pass_percentage = Column(Integer, default=80, nullable=True) # Qualification pass threshold

    author = relationship("User")
    modules = relationship("Module", back_populates="course", cascade="all, delete-orphan")
    enrollments = relationship("Enrollment", back_populates="course", cascade="all, delete-orphan")

class Module(Base):
    __tablename__ = "modules"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"))
    title = Column(String)
    order_index = Column(Integer)

    course = relationship("Course", back_populates="modules")
    lessons = relationship("Lesson", back_populates="module", cascade="all, delete-orphan")

class Lesson(Base):
    __tablename__ = "lessons"

    id = Column(Integer, primary_key=True, index=True)
    module_id = Column(Integer, ForeignKey("modules.id"))
    title = Column(String)
    order_index = Column(Integer)
    type = Column(Enum(LessonTypeEnum))
    is_mandatory = Column(Boolean, default=False)
    content_data = Column(JSON) # Store schema-less properties (duration, questions, options)

    module = relationship("Module", back_populates="lessons")
    comments = relationship("LessonComment", back_populates="lesson", cascade="all, delete-orphan")

class Enrollment(Base):
    __tablename__ = "enrollments"

    user_id = Column(String, ForeignKey("users.id"), primary_key=True)
    course_id = Column(Integer, ForeignKey("courses.id"), primary_key=True)
    is_mandatory = Column(Boolean, default=False)
    assigned_by = Column(String, ForeignKey("users.id"), nullable=True) # nullable means self-enrollment
    progress = Column(Integer, default=0) # 0-100
    completed_lessons = Column(JSON, default=list) # Array of lesson IDs
    completed_at = Column(DateTime, nullable=True)
    deadline = Column(DateTime, nullable=True)  # Set when HR/Mentor assigns with a deadline
    missed_deadline = Column(Boolean, default=False)  # Flagged true if completed after deadline

    user = relationship("User", foreign_keys=[user_id])
    course = relationship("Course", back_populates="enrollments")
    assigner = relationship("User", foreign_keys=[assigned_by])

class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"))
    lesson_id = Column(Integer, ForeignKey("lessons.id"))
    course_id = Column(Integer, ForeignKey("courses.id"))
    score = Column(Integer)  # 0-100
    passed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User")
    lesson = relationship("Lesson")
    course = relationship("Course")

class ThreadStatusEnum(str, enum.Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"
    ARCHIVED = "ARCHIVED"

class Forum(Base):
    __tablename__ = "forums"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    description = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    creator_id = Column(String, ForeignKey("users.id"))

    creator = relationship("User")
    members = relationship("ForumMember", back_populates="forum", cascade="all, delete-orphan")
    threads = relationship("ForumThread", back_populates="forum", cascade="all, delete-orphan")

class ForumMember(Base):
    __tablename__ = "forum_members"

    forum_id = Column(Integer, ForeignKey("forums.id"), primary_key=True)
    user_id = Column(String, ForeignKey("users.id"), primary_key=True)
    joined_at = Column(DateTime, default=datetime.datetime.utcnow)

    forum = relationship("Forum", back_populates="members")
    user = relationship("User")

class ForumThread(Base):
    __tablename__ = "forum_threads"

    id = Column(Integer, primary_key=True, index=True)
    forum_id = Column(Integer, ForeignKey("forums.id"))
    author_id = Column(String, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    body = Column(Text, nullable=False)
    status = Column(Enum(ThreadStatusEnum), default=ThreadStatusEnum.OPEN)
    is_pinned = Column(Boolean, default=False)
    view_count = Column(Integer, default=0)
    faq_entry_id = Column(Integer, ForeignKey("faq_entries.id"), nullable=True)  # Set when this thread becomes an FAQ master
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    forum = relationship("Forum", back_populates="threads")
    author = relationship("User")
    replies = relationship("ForumReply", back_populates="thread", cascade="all, delete-orphan")
    faq_entry = relationship("FaqEntry", foreign_keys=[faq_entry_id], backref="threads")

class ForumReply(Base):
    __tablename__ = "forum_replies"

    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(Integer, ForeignKey("forum_threads.id"))
    author_id = Column(String, ForeignKey("users.id"))
    content = Column(Text, nullable=False)
    like_count = Column(Integer, default=0)  # Denormalized for fast sorting
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    thread = relationship("ForumThread", back_populates="replies")
    author = relationship("User")

class LessonComment(Base):
    __tablename__ = "lesson_comments"

    id = Column(Integer, primary_key=True, index=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"))
    user_id = Column(String, ForeignKey("users.id"))
    content = Column(Text)
    parent_id = Column(Integer, ForeignKey("lesson_comments.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    lesson = relationship("Lesson", back_populates="comments")
    user = relationship("User")
    parent = relationship("LessonComment", remote_side=[id], back_populates="replies")
    replies = relationship("LessonComment", back_populates="parent", cascade="all, delete-orphan")

# ── Gamification ────────────────────────────────────────────────────────────────

class UserTokenLedger(Base):
    """Append-only ledger of Points events. Balance = SUM(delta) for a user."""
    __tablename__ = "user_token_ledger"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), index=True)
    delta = Column(Integer, nullable=False)          # positive = earn, negative = spend
    reason = Column(String, nullable=False)          # e.g. "lesson_complete", "shop_purchase"
    metadata_json = Column(JSON, nullable=True)      # extra context (lesson_id, item_id, etc.)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User")

class UserBadge(Base):
    """Records badge unlocks per user. badge_id matches BADGE_DEFINITIONS keys."""
    __tablename__ = "user_badges"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), index=True)
    badge_id = Column(String, nullable=False)        # e.g. "steady_learner"
    unlocked_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User")



class ShopPurchase(Base):
    """Records each Rewards Shop redemption."""
    __tablename__ = "shop_purchases"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), index=True)
    item_id = Column(String, nullable=False)         # matches SHOP_CATALOG item ids
    cost = Column(Integer, nullable=False)
    status = Column(String, default="PENDING")       # PENDING, APPROVED, REJECTED
    reviewed_by = Column(String, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    review_note = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])
    reviewer = relationship("User", foreign_keys=[reviewed_by])

class ShopItem(Base):
    """A reward shop item managed by HR/CEO. Students purchase with points."""
    __tablename__ = "shop_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    tagline = Column(String, nullable=False)
    cost = Column(Integer, nullable=False)               # In points
    item_type = Column(String, default="consumable")     # consumable | permanent | monthly
    emoji = Column(String, default="🎁")
    color = Column(String, default="from-gray-500 to-gray-700")
    monthly_limit = Column(Integer, nullable=True)       # None = unlimited
    stock = Column(Integer, nullable=True)               # None = unlimited; decremented on approve
    is_active = Column(Boolean, default=True)
    requires_approval = Column(Boolean, default=True)
    created_by = Column(String, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    creator = relationship("User")


# ── FAQ Engine ────────────────────────────────────────────────────────────────

class FaqEntry(Base):
    """Canonical FAQ record. master_thread_id points to the oldest 'parent' ForumThread."""
    __tablename__ = "faq_entries"

    id = Column(Integer, primary_key=True, index=True)
    master_thread_id = Column(Integer, ForeignKey("forum_threads.id"), unique=True, nullable=False)
    title = Column(String, nullable=False)
    body = Column(Text, nullable=False)
    search_vector = Column(Text, nullable=True)
    view_count = Column(Integer, default=0)
    is_published = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    master_thread = relationship("ForumThread", foreign_keys=[master_thread_id])
    answers = relationship("FaqAnswer", back_populates="faq_entry", cascade="all, delete-orphan")


class FaqAnswer(Base):
    """Ranked, deduplicated answer harvested from a ForumReply."""
    __tablename__ = "faq_answers"

    id = Column(Integer, primary_key=True, index=True)
    faq_id = Column(Integer, ForeignKey("faq_entries.id"), nullable=False)
    source_reply_id = Column(Integer, ForeignKey("forum_replies.id"), nullable=True)
    author_id = Column(String, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    like_count = Column(Integer, default=0)
    is_accepted = Column(Boolean, default=False)
    mentor_xp_paid = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    faq_entry = relationship("FaqEntry", back_populates="answers")
    source_reply = relationship("ForumReply")
    author = relationship("User")
    likes = relationship("FaqAnswerLike", back_populates="answer", cascade="all, delete-orphan")


class FaqAnswerLike(Base):
    """1 like per user per FAQ answer — prevents ballot-stuffing."""
    __tablename__ = "faq_answer_likes"

    answer_id = Column(Integer, ForeignKey("faq_answers.id"), primary_key=True)
    user_id = Column(String, ForeignKey("users.id"), primary_key=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    answer = relationship("FaqAnswer", back_populates="likes")
    user = relationship("User")


class FaqMergedThread(Base):
    """Audit trail — every duplicate thread folded into a master."""
    __tablename__ = "faq_merged_threads"

    id = Column(Integer, primary_key=True, index=True)
    master_thread_id = Column(Integer, ForeignKey("forum_threads.id"), nullable=False)
    duplicate_thread_id = Column(Integer, ForeignKey("forum_threads.id"), nullable=False)
    similarity_score = Column(Integer, nullable=False)
    merged_at = Column(DateTime, default=datetime.datetime.utcnow)

    master_thread = relationship("ForumThread", foreign_keys=[master_thread_id])
    duplicate_thread = relationship("ForumThread", foreign_keys=[duplicate_thread_id])


class FaqSimilarityCache(Base):
    """Stores per-thread TF-IDF embedding vector as a JSON blob."""
    __tablename__ = "faq_similarity_cache"

    thread_id = Column(Integer, ForeignKey("forum_threads.id"), primary_key=True)
    embedding_json = Column(Text, nullable=False)
    computed_at = Column(DateTime, default=datetime.datetime.utcnow)

    thread = relationship("ForumThread")


class FaqSuggestion(Base):
    """User-submitted FAQ suggestion awaiting HR/CEO/Mentor review."""
    __tablename__ = "faq_suggestions"

    id = Column(Integer, primary_key=True, index=True)
    suggested_by = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    body = Column(Text, nullable=False)
    # PENDING | APPROVED | REJECTED
    status = Column(String, default="PENDING", nullable=False)
    reviewed_by = Column(String, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    review_note = Column(Text, nullable=True)
    # Guards against double-paying the XP reward
    xp_paid = Column(Boolean, default=False, nullable=False)
    # Linked FAQ entry created on approval (optional)
    faq_entry_id = Column(Integer, ForeignKey("faq_entries.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    author = relationship("User", foreign_keys=[suggested_by])
    reviewer = relationship("User", foreign_keys=[reviewed_by])
    faq_entry = relationship("FaqEntry")
