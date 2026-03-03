from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime
from backend.schemas.user import UserOut

class LessonCommentCreate(BaseModel):
    content: str
    parent_id: Optional[int] = None

class LessonCommentOut(BaseModel):
    id: int
    lesson_id: int
    user_id: str
    content: str
    parent_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    user: UserOut
    replies: List["LessonCommentOut"] = []

    model_config = ConfigDict(from_attributes=True)

LessonCommentOut.model_rebuild()
