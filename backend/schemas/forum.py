from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime
from backend.schemas.user import UserOut

# ─── Forum Board Schemas ────────────────────────────────────────────────────

class ForumCreate(BaseModel):
    name: str
    description: Optional[str] = None

class ForumUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

class ForumMemberOut(BaseModel):
    forum_id: int
    user_id: str
    joined_at: datetime
    user: UserOut

    model_config = ConfigDict(from_attributes=True)

class ForumOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_at: datetime
    creator_id: str
    creator: UserOut
    members: List[ForumMemberOut] = []
    thread_count: Optional[int] = 0

    model_config = ConfigDict(from_attributes=True)

# ─── Thread Schemas ─────────────────────────────────────────────────────────

class ForumThreadCreate(BaseModel):
    title: str
    body: str

class ForumThreadUpdate(BaseModel):
    title: Optional[str] = None
    body: Optional[str] = None

class ForumReplyOut(BaseModel):
    id: int
    thread_id: int
    author_id: str
    content: str
    created_at: datetime
    updated_at: datetime
    author: UserOut

    model_config = ConfigDict(from_attributes=True)

class ForumThreadListOut(BaseModel):
    """Lightweight representation for thread list view"""
    id: int
    forum_id: int
    author_id: str
    title: str
    body: str
    status: str
    is_pinned: bool
    view_count: int
    created_at: datetime
    updated_at: datetime
    author: UserOut
    reply_count: int = 0
    last_reply: Optional[ForumReplyOut] = None

    model_config = ConfigDict(from_attributes=True)

class ForumThreadDetailOut(BaseModel):
    """Full thread with all replies"""
    id: int
    forum_id: int
    author_id: str
    title: str
    body: str
    status: str
    is_pinned: bool
    view_count: int
    created_at: datetime
    updated_at: datetime
    author: UserOut
    replies: List[ForumReplyOut] = []

    model_config = ConfigDict(from_attributes=True)

# ─── Reply Schemas ──────────────────────────────────────────────────────────

class ForumReplyCreate(BaseModel):
    content: str

class ForumReplyUpdate(BaseModel):
    content: str
