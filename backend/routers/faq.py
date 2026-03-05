"""
FAQ Router
----------
Exposes the Automated FAQ Engine to the frontend.

All authenticated users can:
  - Browse and search FAQ entries
  - Toggle likes on FAQ answers

ADMIN / HR only:
  - Publish / unpublish entries
  - Rebuild the FTS5 index
  - View the merge audit log

ADMIN / MENTOR only:
  - Mark a best answer (is_accepted)
"""

from __future__ import annotations

from typing import Optional
import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import text

from backend.database import get_db
from backend.deps import get_current_user, require_role
from backend.models import (
    FaqAnswer,
    FaqAnswerLike,
    FaqEntry,
    FaqMergedThread,
    FaqSuggestion,
    ForumThread,
    ForumReply,
    User,
    UserTokenLedger,
    RoleEnum,
    Forum,
)
from backend.services import faq_service

router = APIRouter(prefix="/faq", tags=["faq"])

STAFF_ROLES = ["ADMIN", "HR", "CEO"]
MENTOR_ROLES = ["ADMIN", "MENTOR"]
REVIEWER_ROLES = ["ADMIN", "HR", "CEO", "MENTOR"]
SUGGESTION_XP = 10


# ── Pydantic output schemas ───────────────────────────────────────────────────

class FaqAnswerOut(BaseModel):
    id: int
    faq_id: int
    author_id: str
    author_name: str
    content: str
    like_count: int
    is_accepted: bool
    mentor_xp_paid: bool
    created_at: datetime.datetime
    liked_by_me: bool = False

    class Config:
        from_attributes = True


class FaqEntryOut(BaseModel):
    id: int
    master_thread_id: int
    title: str
    body: str
    view_count: int
    is_published: bool
    answer_count: int
    created_at: datetime.datetime
    updated_at: datetime.datetime

    class Config:
        from_attributes = True


class FaqEntryDetailOut(FaqEntryOut):
    answers: list[FaqAnswerOut] = []


# ── Helper ────────────────────────────────────────────────────────────────────

def _build_answer_out(answer: FaqAnswer, current_user_id: str, db: Session) -> FaqAnswerOut:
    author = db.query(User).filter(User.id == answer.author_id).first()
    liked = db.query(FaqAnswerLike).filter(
        FaqAnswerLike.answer_id == answer.id,
        FaqAnswerLike.user_id == current_user_id,
    ).first() is not None
    return FaqAnswerOut(
        id=answer.id,
        faq_id=answer.faq_id,
        author_id=answer.author_id,
        author_name=author.name if author else "Unknown",
        content=answer.content,
        like_count=answer.like_count or 0,
        is_accepted=answer.is_accepted,
        mentor_xp_paid=answer.mentor_xp_paid,
        created_at=answer.created_at,
        liked_by_me=liked,
    )


# ── Knowledge Base Suggestions ────────────────────────────────────────────────

class SuggestionCreate(BaseModel):
    title: str
    body: str


class SuggestionRejectBody(BaseModel):
    note: str = ""


@router.post("/suggestions")
def submit_suggestion(
    body: SuggestionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Any authenticated user can submit a knowledge-base suggestion."""
    if not body.title.strip() or not body.body.strip():
        raise HTTPException(status_code=422, detail="Title and body are required.")
    suggestion = FaqSuggestion(
        suggested_by=current_user.id,
        title=body.title.strip(),
        body=body.body.strip(),
    )
    db.add(suggestion)
    db.commit()
    db.refresh(suggestion)
    return {"id": suggestion.id, "status": suggestion.status, "message": "Suggestion submitted for review."}


# ── Direct FAQ Management (HR/CEO/Mentors) ────────────────────────────────────

class FaqEntryCreate(BaseModel):
    title: str
    body: str
    answer_content: str | None = None

class FaqEntryUpdate(BaseModel):
    title: str | None = None
    body: str | None = None
    answer_content: str | None = None

@router.get("/admin/all", response_model=list[FaqEntryDetailOut])
def list_all_faqs(
    current_user: User = Depends(require_role(REVIEWER_ROLES)),
    db: Session = Depends(get_db),
):
    """List all FAQs regardless of publish status for management."""
    entries = db.query(FaqEntry).order_by(FaqEntry.created_at.desc()).all()
    result = []
    for e in entries:
        ranked = faq_service.get_ranked_answers(db, e.id)
        answers_out = [_build_answer_out(a, current_user.id, db) for a in ranked]
        result.append(FaqEntryDetailOut(
            id=e.id,
            master_thread_id=e.master_thread_id,
            title=e.title,
            body=e.body,
            view_count=e.view_count or 0,
            is_published=e.is_published,
            answer_count=len(answers_out),
            created_at=e.created_at,
            updated_at=e.updated_at,
            answers=answers_out,
        ))
    return result

@router.post("/admin", response_model=FaqEntryDetailOut)
def create_faq_directly(
    body: FaqEntryCreate,
    current_user: User = Depends(require_role(REVIEWER_ROLES)),
    db: Session = Depends(get_db),
):
    """Directly create an FAQ without going through suggestions."""
    if not body.title.strip() or not body.body.strip():
        raise HTTPException(status_code=422, detail="Title and body are required.")

    kb_forum = db.query(Forum).filter(Forum.name == "Knowledge Base").first()
    if not kb_forum:
        kb_forum = db.query(Forum).first()

    new_thread = ForumThread(
        forum_id=kb_forum.id if kb_forum else 1,
        author_id=current_user.id,
        title=body.title.strip(),
        body=body.body.strip(),
    )
    db.add(new_thread)
    db.flush()

    new_faq = FaqEntry(
        master_thread_id=new_thread.id,
        title=body.title.strip(),
        body=body.body.strip(),
        is_published=True
    )
    db.add(new_faq)
    db.flush()

    _answer_raw = body.answer_content or ""
    answer_text = _answer_raw.strip() if _answer_raw.strip() else body.body.strip()
    new_answer = FaqAnswer(
        faq_id=new_faq.id,
        author_id=current_user.id,
        content=answer_text,
        is_accepted=True
    )
    db.add(new_answer)
    db.flush()

    faq_service._rebuild_search_vector(db, new_faq)
    db.commit()

    return get_faq(new_faq.id, current_user, db)

@router.put("/admin/{faq_id}", response_model=FaqEntryDetailOut)
def update_faq_directly(
    faq_id: int,
    body: FaqEntryUpdate,
    current_user: User = Depends(require_role(REVIEWER_ROLES)),
    db: Session = Depends(get_db),
):
    """Update FAQ title, body, and optionally the accepted answer."""
    faq = db.query(FaqEntry).filter(FaqEntry.id == faq_id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found.")

    if body.title is not None:
        faq.title = body.title.strip()
    if body.body is not None:
        faq.body = body.body.strip()
    
    if body.answer_content is not None:
        # Update the accepted answer (or the oldest one)
        ans = db.query(FaqAnswer).filter(FaqAnswer.faq_id == faq.id, FaqAnswer.is_accepted == True).first()
        if not ans:
             ans = db.query(FaqAnswer).filter(FaqAnswer.faq_id == faq.id).order_by(FaqAnswer.created_at).first()
        
        if ans:
             ans.content = body.answer_content.strip()
        else:
             # Create one if missing somehow
             db.add(FaqAnswer(
                 faq_id=faq.id,
                 author_id=current_user.id,
                 content=body.answer_content.strip(),
                 is_accepted=True
             ))

    db.flush()
    faq_service._rebuild_search_vector(db, faq)
    db.commit()

    return get_faq(faq.id, current_user, db)

@router.delete("/admin/{faq_id}", status_code=204)
def delete_faq_directly(
    faq_id: int,
    current_user: User = Depends(require_role(REVIEWER_ROLES)),
    db: Session = Depends(get_db),
):
    """Delete an FAQ and its answers permanently."""
    faq = db.query(FaqEntry).filter(FaqEntry.id == faq_id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found.")
    
    # Cascade delete is configured for FaqEntry -> FaqAnswer, but verify search_vector removal
    db.execute(text("DELETE FROM faq_fts WHERE entry_id = :eid").bindparams(eid=faq.id))
    db.delete(faq)
    db.commit()
    return None


@router.get("/suggestions")
def list_suggestions(
    status: str = "PENDING",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List suggestions. Reviewers see all; users see only their own."""
    role_str = str(current_user.role.value).upper()
    is_reviewer = role_str in REVIEWER_ROLES
    q = db.query(FaqSuggestion)
    if not is_reviewer:
        # Regular users only see their own submissions
        q = q.filter(FaqSuggestion.suggested_by == current_user.id)
    
    if status in ("PENDING", "APPROVED", "REJECTED"):
        q = q.filter(FaqSuggestion.status == status)
    rows = q.order_by(FaqSuggestion.created_at.desc()).all()
    result = []
    for s in rows:
        author = db.query(User).filter(User.id == s.suggested_by).first()
        reviewer = db.query(User).filter(User.id == s.reviewed_by).first() if s.reviewed_by else None
        result.append({
            "id": s.id,
            "title": s.title,
            "body": s.body,
            "status": s.status,
            "suggested_by": s.suggested_by,
            "author_name": author.name if author else "Unknown",
            "reviewed_by": s.reviewed_by,
            "reviewer_name": reviewer.name if reviewer else None,
            "reviewed_at": s.reviewed_at,
            "review_note": s.review_note,
            "created_at": s.created_at,
        })
    return result


@router.put("/suggestions/{suggestion_id}/approve")
def approve_suggestion(
    suggestion_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Approve a suggestion. Awards SUGGESTION_XP to the author. REVIEWER roles only."""
    role_str = str(current_user.role.value).upper()
    if role_str not in REVIEWER_ROLES:
        raise HTTPException(status_code=403, detail="Permission denied.")
    suggestion = db.query(FaqSuggestion).filter(FaqSuggestion.id == suggestion_id).first()
    if not suggestion:
        raise HTTPException(status_code=404, detail="Suggestion not found.")
    if suggestion.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Suggestion is already {suggestion.status}.")

    import datetime as dt
    suggestion.status = "APPROVED"
    suggestion.reviewed_by = current_user.id
    suggestion.reviewed_at = dt.datetime.utcnow()
    db.flush()

    # 1. Create a "Shadow" Forum Thread for this suggestion (FAQ entries usually link to threads)
    # We'll use the 'Knowledge Base' forum if it exists, or just any forum
    kb_forum = db.query(Forum).filter(Forum.name == "Knowledge Base").first()
    if not kb_forum:
        kb_forum = db.query(Forum).first()

    new_thread = ForumThread(
        forum_id=kb_forum.id if kb_forum else 1,
        author_id=suggestion.suggested_by,
        title=suggestion.title,
        body=suggestion.body,
    )
    db.add(new_thread)
    db.flush()

    # 2. Create the FAQ Entry
    new_faq = FaqEntry(
        master_thread_id=new_thread.id,
        title=suggestion.title,
        body=suggestion.body,
        is_published=True
    )
    db.add(new_faq)
    db.flush()
    suggestion.faq_entry_id = new_faq.id

    # 3. Create an initial answer (The body of the suggestion is often the answer too, or we leave it empty)
    # For now, we'll create one answer placeholder so it's not empty in the UI
    new_answer = FaqAnswer(
        faq_id=new_faq.id,
        author_id=current_user.id, # Reviewer provides the "official" answer
        content=f"Approved knowledge base entry: {suggestion.body}",
    )
    db.add(new_answer)
    db.flush()

    # Award 10 XP to the suggester (idempotency via xp_paid)
    if not suggestion.xp_paid:
        db.add(UserTokenLedger(
            user_id=suggestion.suggested_by,
            delta=SUGGESTION_XP,
            reason="faq_suggestion_approved",
            metadata_json={"suggestion_id": suggestion.id},
        ))
        suggestion.xp_paid = True

    # Rebuild FTS for the new entry
    faq_service._rebuild_search_vector(db, new_faq)

    db.commit()
    return {"id": suggestion.id, "status": "APPROVED", "xp_awarded": SUGGESTION_XP}


@router.put("/suggestions/{suggestion_id}/reject")
def reject_suggestion(
    suggestion_id: int,
    body: SuggestionRejectBody,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Reject a suggestion with an optional note. REVIEWER roles only."""
    role_str = str(current_user.role.value).upper()
    if role_str not in REVIEWER_ROLES:
        raise HTTPException(status_code=403, detail="Permission denied.")
    suggestion = db.query(FaqSuggestion).filter(FaqSuggestion.id == suggestion_id).first()
    if not suggestion:
        raise HTTPException(status_code=404, detail="Suggestion not found.")
    if suggestion.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Suggestion is already {suggestion.status}.")

    import datetime as dt
    suggestion.status = "REJECTED"
    suggestion.reviewed_by = current_user.id
    suggestion.reviewed_at = dt.datetime.utcnow()
    suggestion.review_note = body.note
    db.commit()
    return {"id": suggestion.id, "status": "REJECTED"}


# ── Public endpoints ──────────────────────────────────────────────────────────

@router.get("/", response_model=list[FaqEntryDetailOut])
def list_faqs(
    limit: int = 20,
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List published FAQ entries, newest first."""
    entries = (
        db.query(FaqEntry)
        .filter(FaqEntry.is_published.is_(True))
        .order_by(FaqEntry.created_at.desc())
        .limit(limit)
        .offset(offset)
        .all()
    )
    result = []
    for e in entries:
        ranked = faq_service.get_ranked_answers(db, e.id)
        answers_out = [_build_answer_out(a, current_user.id, db) for a in ranked]
        result.append(FaqEntryDetailOut(
            id=e.id,
            master_thread_id=e.master_thread_id,
            title=e.title,
            body=e.body,
            view_count=e.view_count or 0,
            is_published=e.is_published,
            answer_count=len(answers_out),
            created_at=e.created_at,
            updated_at=e.updated_at,
            answers=answers_out,
        ))
    return result


@router.get("/search", response_model=list[FaqEntryDetailOut])
def search_faq(
    q: str,
    limit: int = 20,
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Full-text search over FAQ entries using SQLite FTS5 BM25 ranking."""
    if not q or not q.strip():
        return []
    try:
        # Prepare a flexible AND search for keywords
        tokens = [t.replace('"', '""') for t in q.strip().split() if len(t) > 1]
        if not tokens:
            safe_q = q.strip().replace('"', '""')
        else:
            # Join with space (default AND)
            safe_q = " ".join(f'"{t}"' for t in tokens)

        print(f"DEBUG: Standard search FTS5 query: {safe_q}")
        
        rows = db.execute(
            text("SELECT entry_id FROM faq_fts WHERE faq_fts MATCH :q ORDER BY rank LIMIT :lim OFFSET :off"),
            {"q": safe_q, "lim": limit, "off": offset},
        ).fetchall()
        ids = [r[0] for r in rows]
    except Exception as e:
        print(f"DEBUG: Standard FTS5 search failed, using LIKE fallback: {e}")
        # FTS table empty or query syntax error — fall back to LIKE search
        pattern = f"%{q.strip()}%"
        entries_like = (
            db.query(FaqEntry)
            .filter(
                FaqEntry.is_published.is_(True),
                (FaqEntry.title.ilike(pattern) | FaqEntry.body.ilike(pattern)),
            )
            .limit(limit)
            .offset(offset)
            .all()
        )
        ids = [e.id for e in entries_like]

    entries = db.query(FaqEntry).filter(FaqEntry.id.in_(ids), FaqEntry.is_published.is_(True)).all()
    result = []
    for e in entries:
        ranked = faq_service.get_ranked_answers(db, e.id)
        answers_out = [_build_answer_out(a, current_user.id, db) for a in ranked]
        result.append(FaqEntryDetailOut(
            id=e.id,
            master_thread_id=e.master_thread_id,
            title=e.title,
            body=e.body,
            view_count=e.view_count or 0,
            is_published=e.is_published,
            answer_count=len(answers_out),
            created_at=e.created_at,
            updated_at=e.updated_at,
            answers=answers_out,
        ))
    return result


@router.get("/{faq_id}", response_model=FaqEntryDetailOut)
def get_faq(
    faq_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a single FAQ entry with ranked answers. Increments view count."""
    faq = db.query(FaqEntry).filter(FaqEntry.id == faq_id, FaqEntry.is_published.is_(True)).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ entry not found")
    faq.view_count = (faq.view_count or 0) + 1
    db.commit()
    db.refresh(faq)

    ranked = faq_service.get_ranked_answers(db, faq.id)
    answers_out = [_build_answer_out(a, current_user.id, db) for a in ranked]
    return FaqEntryDetailOut(
        id=faq.id,
        master_thread_id=faq.master_thread_id,
        title=faq.title,
        body=faq.body,
        view_count=faq.view_count,
        is_published=faq.is_published,
        answer_count=len(answers_out),
        created_at=faq.created_at,
        updated_at=faq.updated_at,
        answers=answers_out,
    )


@router.post("/{faq_id}/answers/{answer_id}/like")
def toggle_like(
    faq_id: int,
    answer_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Toggle like on an FAQ answer. Returns current like_count and liked_by_me."""
    answer = db.query(FaqAnswer).filter(
        FaqAnswer.id == answer_id, FaqAnswer.faq_id == faq_id
    ).first()
    if not answer:
        raise HTTPException(status_code=404, detail="Answer not found")

    existing_like = db.query(FaqAnswerLike).filter(
        FaqAnswerLike.answer_id == answer_id,
        FaqAnswerLike.user_id == current_user.id,
    ).first()

    if existing_like:
        db.delete(existing_like)
        answer.like_count = max(0, (answer.like_count or 0) - 1)
        liked = False
    else:
        db.add(FaqAnswerLike(answer_id=answer_id, user_id=current_user.id))
        answer.like_count = (answer.like_count or 0) + 1
        liked = True

    db.commit()
    return {"liked_by_me": liked, "like_count": answer.like_count}


# ── ADMIN / HR endpoints ──────────────────────────────────────────────────────

@router.put("/{faq_id}/publish")
def toggle_publish(
    faq_id: int,
    current_user: User = Depends(require_role(REVIEWER_ROLES)),
    db: Session = Depends(get_db),
):
    """Publish or unpublish a FAQ entry. On publish, pays any pending Mentor XP."""
    faq = db.query(FaqEntry).filter(FaqEntry.id == faq_id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ entry not found")
    faq.is_published = not faq.is_published
    db.flush()

    if faq.is_published:
        for answer in faq.answers:
            faq_service._maybe_pay_mentor_xp(db, answer)

    db.commit()
    return {"is_published": faq.is_published, "faq_id": faq.id}


@router.put("/{faq_id}/answers/{answer_id}/accept")
def accept_answer(
    faq_id: int,
    answer_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark an answer as accepted. ADMIN or MENTOR only."""
    if current_user.role not in (RoleEnum.ADMIN, RoleEnum.MENTOR):
        raise HTTPException(status_code=403, detail="Permission denied")
    answer = db.query(FaqAnswer).filter(
        FaqAnswer.id == answer_id, FaqAnswer.faq_id == faq_id
    ).first()
    if not answer:
        raise HTTPException(status_code=404, detail="Answer not found")

    # Unmark any previously accepted answer in this FAQ
    db.query(FaqAnswer).filter(
        FaqAnswer.faq_id == faq_id, FaqAnswer.is_accepted.is_(True)
    ).update({"is_accepted": False})
    answer.is_accepted = True
    db.commit()
    return {"accepted_answer_id": answer.id}


@router.get("/admin/merged-threads")
def get_merged_threads(
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    """Audit log of all thread merges."""
    rows = db.query(FaqMergedThread).order_by(FaqMergedThread.merged_at.desc()).all()
    return [
        {
            "id": r.id,
            "master_thread_id": r.master_thread_id,
            "duplicate_thread_id": r.duplicate_thread_id,
            "similarity_score": r.similarity_score,
            "merged_at": r.merged_at,
        }
        for r in rows
    ]


@router.post("/admin/rebuild-index")
def rebuild_index(
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Force-rebuild the FTS5 search index for all FAQ entries."""
    count = faq_service.rebuild_all_fts(db)
    return {"rebuilt": count, "message": f"Re-indexed {count} FAQ entries"}


# ── Leaderboard of Mentor FAQ contributors ────────────────────────────────────

@router.get("/mentors/leaderboard")
def mentor_leaderboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Top Mentors by XP earned from FAQ contributions."""
    from sqlalchemy import func
    rows = (
        db.query(UserTokenLedger.user_id, func.sum(UserTokenLedger.delta).label("total_xp"))
        .filter(UserTokenLedger.reason == "faq_mentor_answer")
        .group_by(UserTokenLedger.user_id)
        .order_by(func.sum(UserTokenLedger.delta).desc())
        .limit(10)
        .all()
    )
    mentor_ids = [r.user_id for r in rows]
    users = {u.id: u for u in db.query(User).filter(User.id.in_(mentor_ids)).all()}
    result = []
    for r in rows:
        mentor = users.get(r.user_id)
        result.append({
            "mentor_id": r.user_id,
            "name": mentor.name if mentor else "Unknown",
            "faq_xp": int(r.total_xp)
        })
    return result


# ── AI Knowledge Search & Auto-Ticketing ──────────────────────────────────────

class AISearchRequest(BaseModel):
    question: str


class AIContextEntry(BaseModel):
    id: int
    title: str
    body: str

    class Config:
        from_attributes = True


class AISearchResponse(BaseModel):
    answer: str
    found: bool
    context_entries: list[AIContextEntry]


class AIFeedbackRequest(BaseModel):
    question: str
    answer: str
    resolved: bool


class AIFeedbackResponse(BaseModel):
    thread_id: int
    forum_id: int
    status: str
    message: str


@router.post("/ai-search", response_model=AISearchResponse)
def ai_search_endpoint(
    body: AISearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    AI-powered FAQ search.
    Uses SQLite FTS5 to retrieve relevant knowledge-base entries and synthesises
    a helpful answer via the built-in mock LLM (no external API required).
    """
    if not body.question.strip():
        raise HTTPException(status_code=422, detail="Question cannot be empty.")

    result = faq_service.ai_search(db, body.question.strip())

    context_out = [
        AIContextEntry(id=e.id, title=e.title, body=e.body)
        for e in result["context_entries"]
    ]

    return AISearchResponse(
        answer=result["answer"],
        found=result["found"],
        context_entries=context_out,
    )


@router.post("/ai-feedback", response_model=AIFeedbackResponse)
def ai_feedback_endpoint(
    body: AIFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Records user feedback on the AI answer and creates a Forum thread.
    - resolved=True  → thread is ARCHIVED in the 🤖 AI Support board.
    - resolved=False → thread is OPEN so HR / Mentors can provide a human answer.
    """
    if not body.question.strip():
        raise HTTPException(status_code=422, detail="Question cannot be empty.")

    try:
        thread = faq_service.create_ai_support_thread(
            db=db,
            question=body.question.strip(),
            ai_answer=body.answer,
            resolved=body.resolved,
            author_id=current_user.id,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to create support thread: {exc}")

    if body.resolved:
        msg = "Great! Your issue has been recorded as resolved. ✅"
    else:
        msg = "Got it! An open ticket has been created. Our team will follow up in the 🤖 AI Support forum."

    return AIFeedbackResponse(
        thread_id=thread.id,
        forum_id=thread.forum_id,
        status=thread.status.value,
        message=msg,
    )
