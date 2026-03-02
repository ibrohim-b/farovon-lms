from sqlalchemy import Column, String, Integer, Boolean, ForeignKey, Enum, DateTime, JSON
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

class Enrollment(Base):
    __tablename__ = "enrollments"

    user_id = Column(String, ForeignKey("users.id"), primary_key=True)
    course_id = Column(Integer, ForeignKey("courses.id"), primary_key=True)
    is_mandatory = Column(Boolean, default=False)
    assigned_by = Column(String, ForeignKey("users.id"), nullable=True) # nullable means self-enrollment
    progress = Column(Integer, default=0) # 0-100
    completed_lessons = Column(JSON, default=list) # Array of lesson IDs
    completed_at = Column(DateTime, nullable=True)

    user = relationship("User", foreign_keys=[user_id])
    course = relationship("Course", back_populates="enrollments")
    assigner = relationship("User", foreign_keys=[assigned_by])
