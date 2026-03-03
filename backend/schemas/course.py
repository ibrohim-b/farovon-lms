from pydantic import BaseModel, ConfigDict
from typing import List, Optional, Any, Dict
import datetime

class LessonBase(BaseModel):
    title: str
    order_index: int = 0
    type: str
    is_mandatory: bool = False
    content_data: Dict[str, Any] = {}

class LessonCreate(LessonBase):
    pass

class LessonOut(LessonBase):
    id: int
    module_id: int
    model_config = ConfigDict(from_attributes=True)

class ModuleBase(BaseModel):
    title: str
    order_index: int = 0

class ModuleCreate(ModuleBase):
    lessons: List[LessonCreate] = []

class ModuleOut(ModuleBase):
    id: int
    course_id: int
    lessons: List[LessonOut] = []
    model_config = ConfigDict(from_attributes=True)

class CourseBase(BaseModel):
    title: str
    description: str
    cover_image_url: Optional[str] = None
    status: str = "DRAFT"
    audience_tags: List[str] = []
    pass_percentage: Optional[int] = 80

class CourseCreate(CourseBase):
    modules: Optional[List[ModuleCreate]] = None

class CourseUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    cover_image_url: Optional[str] = None
    status: Optional[str] = None
    audience_tags: Optional[List[str]] = None
    pass_percentage: Optional[int] = None
    modules: Optional[List[ModuleCreate]] = None

class EnrollmentOut(BaseModel):
    user_id: str
    course_id: int
    is_mandatory: bool
    assigned_by: Optional[str] = None
    progress: int
    completed_lessons: List[int] = []
    attempted_lessons: List[int] = []
    deadline: Optional[datetime.datetime] = None
    missed_deadline: bool = False
    model_config = ConfigDict(from_attributes=True)

class CourseOut(CourseBase):
    id: int
    author_id: str
    modules: List[ModuleOut] = []
    current_user_enrollment: Optional[EnrollmentOut] = None
    model_config = ConfigDict(from_attributes=True)

class AssignRequest(BaseModel):
    user_id: str
    course_id: int
    is_mandatory: bool = True
    deadline_weeks: Optional[int] = None  # Number of weeks from now
