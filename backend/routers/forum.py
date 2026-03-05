from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from backend.database import get_db
from backend.models import User, Forum, ForumMember, ForumThread, ForumReply, ThreadStatusEnum
from backend.schemas.forum import (
    ForumCreate, ForumUpdate, ForumOut,
    ForumThreadCreate, ForumThreadUpdate, ForumThreadListOut, ForumThreadDetailOut,
    ForumReplyCreate, ForumReplyUpdate, ForumReplyOut
)
from backend.deps import get_current_user
from backend.services import faq_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/forums", tags=["forums"])

PRIVILEGED_ROLES = ["ADMIN", "HR", "MENTOR", "CEO"]

def _is_privileged(user: User) -> bool:
    return user.role.value in PRIVILEGED_ROLES

def _ensure_forum(forum_id: int, db: Session) -> Forum:
    forum = db.query(Forum).filter(Forum.id == forum_id).first()
    if not forum:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Forum not found")
    return forum

def _ensure_thread(thread_id: int, forum_id: int, db: Session) -> ForumThread:
    thread = db.query(ForumThread).filter(
        ForumThread.id == thread_id,
        ForumThread.forum_id == forum_id
    ).first()
    if not thread:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Thread not found")
    return thread

# ─── Forum Board Endpoints ──────────────────────────────────────────────────

@router.get("/", response_model=List[ForumOut])
async def get_forums(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get all forum boards."""
    forums = db.query(Forum).all()
    result = []
    for f in forums:
        thread_count = db.query(ForumThread).filter(ForumThread.forum_id == f.id).count()
        out = ForumOut(
            id=f.id,
            name=f.name,
            description=f.description,
            created_at=f.created_at,
            creator_id=f.creator_id,
            creator=f.creator,
            members=f.members,
            thread_count=thread_count,
        )
        result.append(out)
    return result

@router.post("/", response_model=ForumOut, status_code=status.HTTP_201_CREATED)
async def create_forum(
    forum_data: ForumCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new forum board. Any authenticated user may create one."""
    new_forum = Forum(
        name=forum_data.name,
        description=forum_data.description,
        creator_id=current_user.id
    )
    db.add(new_forum)
    db.flush()
    member = ForumMember(forum_id=new_forum.id, user_id=current_user.id)
    db.add(member)
    db.commit()
    db.refresh(new_forum)
    out = ForumOut(
        id=new_forum.id,
        name=new_forum.name,
        description=new_forum.description,
        created_at=new_forum.created_at,
        creator_id=new_forum.creator_id,
        creator=new_forum.creator,
        members=new_forum.members,
        thread_count=0,
    )
    return out

@router.put("/{forum_id}", response_model=ForumOut)
async def update_forum(
    forum_id: int,
    forum_data: ForumUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update forum board. Only creator or privileged user."""
    forum = _ensure_forum(forum_id, db)
    if forum.creator_id != current_user.id and not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    if forum_data.name:
        forum.name = forum_data.name
    if forum_data.description is not None:
        forum.description = forum_data.description
    db.commit()
    db.refresh(forum)
    thread_count = db.query(ForumThread).filter(ForumThread.forum_id == forum.id).count()
    return ForumOut(
        id=forum.id,
        name=forum.name,
        description=forum.description,
        created_at=forum.created_at,
        creator_id=forum.creator_id,
        creator=forum.creator,
        members=forum.members,
        thread_count=thread_count,
    )

@router.delete("/{forum_id}")
async def delete_forum(
    forum_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a forum board. Only creator or privileged user."""
    forum = _ensure_forum(forum_id, db)
    if forum.creator_id != current_user.id and not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    db.delete(forum)
    db.commit()
    return {"message": "Forum deleted"}

@router.post("/{forum_id}/join")
async def join_forum(
    forum_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Join a forum board."""
    _ensure_forum(forum_id, db)
    existing = db.query(ForumMember).filter(
        ForumMember.forum_id == forum_id,
        ForumMember.user_id == current_user.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already a member")
    db.add(ForumMember(forum_id=forum_id, user_id=current_user.id))
    db.commit()
    return {"message": "Joined forum"}

# ─── Thread Endpoints ───────────────────────────────────────────────────────

def _thread_to_list_out(thread: ForumThread, db: Session) -> ForumThreadListOut:
    reply_count = db.query(ForumReply).filter(ForumReply.thread_id == thread.id).count()
    last_reply = (
        db.query(ForumReply)
        .filter(ForumReply.thread_id == thread.id)
        .order_by(ForumReply.created_at.desc())
        .first()
    )
    return ForumThreadListOut(
        id=thread.id,
        forum_id=thread.forum_id,
        author_id=thread.author_id,
        title=thread.title,
        body=thread.body,
        status=thread.status.value,
        is_pinned=thread.is_pinned,
        view_count=thread.view_count,
        created_at=thread.created_at,
        updated_at=thread.updated_at,
        author=thread.author,
        reply_count=reply_count,
        last_reply=last_reply,
    )

@router.get("/{forum_id}/threads", response_model=List[ForumThreadListOut])
async def get_threads(
    forum_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all threads in a forum board, pinned first then newest."""
    _ensure_forum(forum_id, db)
    threads = (
        db.query(ForumThread)
        .filter(ForumThread.forum_id == forum_id)
        .order_by(ForumThread.is_pinned.desc(), ForumThread.created_at.desc())
        .all()
    )
    return [_thread_to_list_out(t, db) for t in threads]

@router.post("/{forum_id}/threads", response_model=ForumThreadDetailOut, status_code=status.HTTP_201_CREATED)
async def create_thread(
    forum_id: int,
    thread_data: ForumThreadCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new thread. Any authenticated user may post."""
    _ensure_forum(forum_id, db)
    # Auto-join if needed
    member = db.query(ForumMember).filter(
        ForumMember.forum_id == forum_id, ForumMember.user_id == current_user.id
    ).first()
    if not member:
        db.add(ForumMember(forum_id=forum_id, user_id=current_user.id))
        db.flush()
    thread = ForumThread(
        forum_id=forum_id,
        author_id=current_user.id,
        title=thread_data.title,
        body=thread_data.body,
    )
    db.add(thread)
    db.commit()
    db.refresh(thread)

    # FAQ Engine hook — runs after commit, errors are logged not surfaced
    try:
        faq_service.process_new_thread(db, thread)
    except Exception as exc:
        logger.error("FAQ hook failed for thread %s: %s", thread.id, exc)

    return ForumThreadDetailOut(
        id=thread.id,
        forum_id=thread.forum_id,
        author_id=thread.author_id,
        title=thread.title,
        body=thread.body,
        status=thread.status.value,
        is_pinned=thread.is_pinned,
        view_count=thread.view_count,
        created_at=thread.created_at,
        updated_at=thread.updated_at,
        author=thread.author,
        replies=[],
    )

@router.get("/{forum_id}/threads/{thread_id}", response_model=ForumThreadDetailOut)
async def get_thread(
    forum_id: int,
    thread_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a thread with all its replies. Increment view count."""
    thread = _ensure_thread(thread_id, forum_id, db)
    thread.view_count = (thread.view_count or 0) + 1
    db.commit()
    db.refresh(thread)
    return ForumThreadDetailOut(
        id=thread.id,
        forum_id=thread.forum_id,
        author_id=thread.author_id,
        title=thread.title,
        body=thread.body,
        status=thread.status.value,
        is_pinned=thread.is_pinned,
        view_count=thread.view_count,
        created_at=thread.created_at,
        updated_at=thread.updated_at,
        author=thread.author,
        replies=thread.replies,
    )

@router.put("/{forum_id}/threads/{thread_id}", response_model=ForumThreadDetailOut)
async def update_thread(
    forum_id: int,
    thread_id: int,
    thread_data: ForumThreadUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Edit thread title/body. Author or privileged."""
    thread = _ensure_thread(thread_id, forum_id, db)
    if thread.author_id != current_user.id and not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    if thread_data.title:
        thread.title = thread_data.title
    if thread_data.body:
        thread.body = thread_data.body
    db.commit()
    db.refresh(thread)
    return ForumThreadDetailOut(
        id=thread.id, forum_id=thread.forum_id, author_id=thread.author_id,
        title=thread.title, body=thread.body, status=thread.status.value,
        is_pinned=thread.is_pinned, view_count=thread.view_count,
        created_at=thread.created_at, updated_at=thread.updated_at,
        author=thread.author, replies=thread.replies,
    )

@router.delete("/{forum_id}/threads/{thread_id}")
async def delete_thread(
    forum_id: int,
    thread_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a thread. Author or privileged."""
    thread = _ensure_thread(thread_id, forum_id, db)
    if thread.author_id != current_user.id and not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    db.delete(thread)
    db.commit()
    return {"message": "Thread deleted"}

@router.patch("/{forum_id}/threads/{thread_id}/archive")
async def archive_thread(
    forum_id: int,
    thread_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Archive or reopen a thread. Privileged users only."""
    if not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    thread = _ensure_thread(thread_id, forum_id, db)
    if thread.status == ThreadStatusEnum.ARCHIVED:
        thread.status = ThreadStatusEnum.OPEN
    else:
        thread.status = ThreadStatusEnum.ARCHIVED
    db.commit()
    return {"message": "Thread status updated", "status": thread.status.value}

@router.patch("/{forum_id}/threads/{thread_id}/pin")
async def pin_thread(
    forum_id: int,
    thread_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Pin or unpin a thread. Privileged users only."""
    if not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    thread = _ensure_thread(thread_id, forum_id, db)
    thread.is_pinned = not thread.is_pinned
    db.commit()
    return {"message": "Thread pin status updated", "is_pinned": thread.is_pinned}

# ─── Reply Endpoints ────────────────────────────────────────────────────────

@router.post("/{forum_id}/threads/{thread_id}/replies", response_model=ForumReplyOut, status_code=status.HTTP_201_CREATED)
async def post_reply(
    forum_id: int,
    thread_id: int,
    reply_data: ForumReplyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Post a reply to a thread."""
    thread = _ensure_thread(thread_id, forum_id, db)
    if thread.status == ThreadStatusEnum.ARCHIVED:
        raise HTTPException(status_code=400, detail="Thread is archived")
    reply = ForumReply(
        thread_id=thread_id,
        author_id=current_user.id,
        content=reply_data.content,
    )
    db.add(reply)
    db.commit()
    db.refresh(reply)

    # FAQ Engine hook — runs after commit, errors are logged not surfaced
    try:
        faq_service.process_new_reply(db, reply)
    except Exception as exc:
        logger.error("FAQ hook failed for reply %s: %s", reply.id, exc)

    return reply

@router.put("/{forum_id}/threads/{thread_id}/replies/{reply_id}", response_model=ForumReplyOut)
async def update_reply(
    forum_id: int,
    thread_id: int,
    reply_id: int,
    reply_data: ForumReplyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Edit a reply. Author or privileged."""
    _ensure_thread(thread_id, forum_id, db)
    reply = db.query(ForumReply).filter(
        ForumReply.id == reply_id, ForumReply.thread_id == thread_id
    ).first()
    if not reply:
        raise HTTPException(status_code=404, detail="Reply not found")
    if reply.author_id != current_user.id and not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    reply.content = reply_data.content
    db.commit()
    db.refresh(reply)
    return reply

@router.delete("/{forum_id}/threads/{thread_id}/replies/{reply_id}")
async def delete_reply(
    forum_id: int,
    thread_id: int,
    reply_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a reply. Author or privileged."""
    _ensure_thread(thread_id, forum_id, db)
    reply = db.query(ForumReply).filter(
        ForumReply.id == reply_id, ForumReply.thread_id == thread_id
    ).first()
    if not reply:
        raise HTTPException(status_code=404, detail="Reply not found")
    if reply.author_id != current_user.id and not _is_privileged(current_user):
        raise HTTPException(status_code=403, detail="Permission denied")
    db.delete(reply)
    db.commit()
    return {"message": "Reply deleted"}
