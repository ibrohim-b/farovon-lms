"""
FAQ Engine Service
------------------
Handles deduplication, merging, FTS indexing, answer ranking, and Mentor XP hooks.

Deduplication strategy:
  - A new ForumThread's title+body is vectorised with TF-IDF.
  - Cosine similarity is computed against every existing FAQ master.
  - If similarity >= FAQ_SIM_THRESHOLD the new thread is merged into the master;
    otherwise a new FaqEntry is created for the thread.

Similarity cache:
  - Embeddings are stored as JSON in faq_similarity_cache to avoid re-computation.
  - After a merge the duplicate thread is ARCHIVED, its replies become FaqAnswers.

Mentor XP:
  - Each FaqAnswer is checked once (mentor_xp_paid guard).
  - If the author has MENTOR role and the FaqEntry is published, +FAQ_MENTOR_XP is credited.
"""

from __future__ import annotations

import json
import logging
import math
import os
from collections import Counter
from typing import Optional

from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.models import (
    FaqAnswer,
    FaqAnswerLike,
    FaqEntry,
    FaqMergedThread,
    FaqSimilarityCache,
    ForumReply,
    ForumThread,
    RoleEnum,
    ThreadStatusEnum,
    User,
    UserTokenLedger,
)

logger = logging.getLogger(__name__)

# ── Configuration ─────────────────────────────────────────────────────────────

FAQ_SIM_THRESHOLD: float = float(os.getenv("FAQ_SIM_THRESHOLD", "0.60"))
FAQ_MENTOR_XP: int = int(os.getenv("FAQ_MENTOR_XP", "25"))


# ── Pure-Python TF-IDF (no sklearn required at cold start) ────────────────────

def _tokenize(text: str) -> list[str]:
    import re
    tokens = re.findall(r"[a-zA-Z0-9']+", text.lower())
    stopwords = {"the", "a", "an", "is", "it", "in", "on", "at", "to", "and",
                 "or", "of", "for", "with", "my", "i", "how", "do", "does",
                 "what", "when", "where", "why", "who", "this", "that", "can"}
    return [t for t in tokens if t not in stopwords and len(t) > 1]


def _tfidf_vector(text: str, corpus: list[list[str]]) -> dict[str, float]:
    """Compute TF-IDF vector for *text* relative to *corpus* (list of token lists)."""
    tokens = _tokenize(text)
    if not tokens:
        return {}
    tf: dict[str, float] = {}
    token_count = Counter(tokens)
    total = len(tokens)
    for term, cnt in token_count.items():
        tf[term] = cnt / total

    # IDF: document frequency across corpus
    N = len(corpus) + 1  # include the new doc itself
    df: dict[str, int] = {}
    for doc_tokens in corpus:
        for t in set(doc_tokens):
            df[t] = df.get(t, 0) + 1

    vector: dict[str, float] = {}
    for term, tf_val in tf.items():
        idf = math.log((N + 1) / (df.get(term, 0) + 1)) + 1.0
        vector[term] = tf_val * idf
    return vector


def _cosine(a: dict[str, float], b: dict[str, float]) -> float:
    if not a or not b:
        return 0.0
    dot = sum(a.get(t, 0) * b.get(t, 0) for t in set(a) | set(b))
    mag_a = math.sqrt(sum(v * v for v in a.values()))
    mag_b = math.sqrt(sum(v * v for v in b.values()))
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot / (mag_a * mag_b)


# ── Embedding helpers ──────────────────────────────────────────────────────────

def _get_or_compute_embedding(
    db: Session, thread: ForumThread, corpus_token_lists: list[list[str]]
) -> dict[str, float]:
    """Return cached embedding or compute and cache a new one."""
    cached = db.query(FaqSimilarityCache).filter(
        FaqSimilarityCache.thread_id == thread.id
    ).first()
    if cached:
        return json.loads(cached.embedding_json)

    text = f"{thread.title} {thread.body}"
    vec = _tfidf_vector(text, corpus_token_lists)
    cache_row = db.query(FaqSimilarityCache).filter(
        FaqSimilarityCache.thread_id == thread.id
    ).first()
    if not cache_row:
        db.add(FaqSimilarityCache(
            thread_id=thread.id,
            embedding_json=json.dumps(vec),
        ))
    else:
        cache_row.embedding_json = json.dumps(vec)
    db.flush()
    return vec


# ── FTS5 helpers ───────────────────────────────────────────────────────────────

def _rebuild_search_vector(db: Session, faq: FaqEntry) -> None:
    """Re-index this FAQ entry in the faq_fts virtual table."""
    try:
        answers_blob = " | ".join(a.content for a in faq.answers)
        faq.search_vector = f"{faq.title} {faq.body} {answers_blob}"

        # Delete old row then insert fresh (FTS5 external-content pattern)
        db.execute(  # type: ignore[attr-defined]
            "DELETE FROM faq_fts WHERE entry_id = :eid",
            {"eid": faq.id}
        )
        db.execute(  # type: ignore[attr-defined]
            "INSERT INTO faq_fts(entry_id, title, body, answers_text) "
            "VALUES (:eid, :title, :body, :ans)",
            {"eid": faq.id, "title": faq.title, "body": faq.body, "ans": answers_blob}
        )
        db.flush()
    except Exception as exc:
        logger.warning("FTS rebuild failed for faq_id=%s: %s", faq.id, exc)


def rebuild_all_fts(db: Session) -> int:
    """Force-rebuild FTS index for all published FAQ entries. Returns count."""
    db.execute("DELETE FROM faq_fts")  # type: ignore[attr-defined]
    entries = db.query(FaqEntry).filter(FaqEntry.is_published.is_(True)).all()
    for faq in entries:
        _rebuild_search_vector(db, faq)
    db.commit()
    return len(entries)


# ── Mentor XP ─────────────────────────────────────────────────────────────────

def _maybe_pay_mentor_xp(db: Session, answer: FaqAnswer) -> None:
    """Award Mentor XP exactly once per answer (idempotency via mentor_xp_paid flag)."""
    if answer.mentor_xp_paid:
        return
    author: Optional[User] = db.query(User).filter(User.id == answer.author_id).first()
    if not author or author.role != RoleEnum.MENTOR:
        return
    faq: Optional[FaqEntry] = db.query(FaqEntry).filter(FaqEntry.id == answer.faq_id).first()
    if not faq or not faq.is_published:
        return
    db.add(UserTokenLedger(
        user_id=answer.author_id,
        delta=FAQ_MENTOR_XP,
        reason="faq_mentor_answer",
        metadata_json={
            "faq_entry_id": faq.id,
            "faq_answer_id": answer.id,
            "master_thread_id": faq.master_thread_id,
        },
    ))
    answer.mentor_xp_paid = True
    db.flush()


# ── Merging ───────────────────────────────────────────────────────────────────

def _merge_thread_into_master(
    db: Session,
    duplicate: ForumThread,
    master: ForumThread,
    similarity_int: int,
) -> None:
    """Absorb *duplicate* into *master*'s FAQ entry."""
    faq: Optional[FaqEntry] = db.query(FaqEntry).filter(
        FaqEntry.master_thread_id == master.id
    ).first()
    if not faq:
        logger.warning("Master thread %s has no FaqEntry — skipping merge", master.id)
        return

    # 1. Audit record
    db.add(FaqMergedThread(
        master_thread_id=master.id,
        duplicate_thread_id=duplicate.id,
        similarity_score=similarity_int,
    ))

    # 2. Migrate replies of duplicate → faq_answers
    for reply in duplicate.replies:
        already = db.query(FaqAnswer).filter(
            FaqAnswer.source_reply_id == reply.id
        ).first()
        if not already:
            new_answer = FaqAnswer(
                faq_id=faq.id,
                source_reply_id=reply.id,
                author_id=reply.author_id,
                content=reply.content,
                like_count=reply.like_count or 0,
            )
            db.add(new_answer)
            db.flush()
            _maybe_pay_mentor_xp(db, new_answer)

    # 3. Archive the duplicate
    duplicate.status = ThreadStatusEnum.ARCHIVED

    # 4. Refresh FTS
    db.flush()
    db.refresh(faq)
    _rebuild_search_vector(db, faq)

    logger.info(
        "Merged thread %s → master %s (sim=%s%%)", duplicate.id, master.id, similarity_int
    )


# ── Main entry points (called by forum router) ────────────────────────────────

def process_new_thread(db: Session, thread: ForumThread) -> None:
    """
    Called after a new ForumThread is committed.
    Computes similarity against all existing FAQ masters; merges or creates a new FaqEntry.
    """
    try:
        # Load all existing FAQ masters
        all_faqs = db.query(FaqEntry).all()

        # Build corpus for IDF computation
        corpus_token_lists: list[list[str]] = []
        master_threads: list[ForumThread] = []
        for faq in all_faqs:
            mt = db.query(ForumThread).filter(ForumThread.id == faq.master_thread_id).first()
            if mt and mt.id != thread.id:
                master_threads.append(mt)
                corpus_token_lists.append(_tokenize(f"{mt.title} {mt.body}"))

        new_vec = _get_or_compute_embedding(db, thread, corpus_token_lists)

        best_sim = 0.0
        best_master: Optional[ForumThread] = None
        for mt, mt_tokens in zip(master_threads, corpus_token_lists):
            mt_vec = _get_or_compute_embedding(db, mt, corpus_token_lists)
            sim = _cosine(new_vec, mt_vec)
            if sim > best_sim:
                best_sim = sim
                best_master = mt

        if best_sim >= FAQ_SIM_THRESHOLD and best_master is not None:
            # Determine true master (oldest thread)
            if thread.created_at < best_master.created_at:
                # The new thread is actually older — swap roles
                _merge_thread_into_master(db, best_master, thread, int(best_sim * 100))
                # Create FAQ entry for the new (older) thread
                faq = FaqEntry(
                    master_thread_id=thread.id,
                    title=thread.title,
                    body=thread.body,
                )
                db.add(faq)
                db.flush()
                _rebuild_search_vector(db, faq)
            else:
                _merge_thread_into_master(db, thread, best_master, int(best_sim * 100))
        else:
            # New unique question → new FAQ entry
            faq = FaqEntry(
                master_thread_id=thread.id,
                title=thread.title,
                body=thread.body,
            )
            db.add(faq)
            db.flush()
            _rebuild_search_vector(db, faq)
            logger.info("Created new FaqEntry for thread %s", thread.id)

        db.commit()
    except Exception as exc:
        logger.error("process_new_thread failed for thread %s: %s", thread.id, exc)
        db.rollback()


def process_new_reply(db: Session, reply: ForumReply) -> None:
    """
    Called after a new ForumReply is committed.
    If the parent thread is an FAQ master, add the reply as an FaqAnswer.
    """
    try:
        faq = db.query(FaqEntry).filter(
            FaqEntry.master_thread_id == reply.thread_id
        ).first()
        if not faq:
            return  # Parent thread is not an FAQ master

        # Avoid duplicates (idempotency)
        existing = db.query(FaqAnswer).filter(
            FaqAnswer.source_reply_id == reply.id
        ).first()
        if existing:
            return

        answer = FaqAnswer(
            faq_id=faq.id,
            source_reply_id=reply.id,
            author_id=reply.author_id,
            content=reply.content,
        )
        db.add(answer)
        db.flush()
        _maybe_pay_mentor_xp(db, answer)
        _rebuild_search_vector(db, faq)
        db.commit()
        logger.info("Added FaqAnswer from reply %s to faq_entry %s", reply.id, faq.id)
    except Exception as exc:
        logger.error("process_new_reply failed for reply %s: %s", reply.id, exc)
        db.rollback()


# ── Answer ranking ────────────────────────────────────────────────────────────

def get_ranked_answers(db: Session, faq_id: int) -> list[FaqAnswer]:
    """
    Returns FAQ answers sorted by:
      1. is_accepted DESC   (accepted answer always first)
      2. like_count DESC
      3. author is MENTOR  (tiebreaker +1)
      4. created_at ASC    (oldest first as final tiebreak)
    """
    answers = db.query(FaqAnswer).filter(FaqAnswer.faq_id == faq_id).all()
    mentor_ids = {
        u.id for u in db.query(User).filter(User.role == RoleEnum.MENTOR).all()
    }

    def sort_key(a: FaqAnswer):
        return (
            -int(a.is_accepted),
            -(a.like_count or 0),
            -int(a.author_id in mentor_ids),
            a.created_at,
        )

    return sorted(answers, key=sort_key)


# ── AI Search & Auto-Ticketing ────────────────────────────────────────────────

from backend.models import Forum, ForumMember  # noqa: E402


def _fts5_search(db: Session, question: str, limit: int = 5) -> list[FaqEntry]:
    """Run an FTS5 full-text search against the faq_fts virtual table."""
    try:
        # Prepare a flexible OR search for keywords
        # Split by spaces, remove very short words, escape quotes
        tokens = [t.replace('"', '""') for t in question.split() if len(t) > 1]
        if not tokens:
            # Fallback to simple match if no keywords
            safe_q = question.replace('"', '""')
        else:
            # Use default AND for better precision. 
            # Space between double-quoted tokens means they must ALL be present.
            safe_q = " ".join(f'"{t}"' for t in tokens)

        print(f"DEBUG: FTS5 query string: {safe_q}")
        
        rows = db.execute(
            text("SELECT entry_id FROM faq_fts WHERE faq_fts MATCH :q ORDER BY rank LIMIT :lim"),
            {"q": safe_q, "lim": limit},
        ).fetchall()
        if not rows:
            return []
        ids = [r[0] for r in rows]
        return db.query(FaqEntry).filter(
            FaqEntry.id.in_(ids),
            FaqEntry.is_published.is_(True),
        ).all()
    except Exception as exc:
        logger.warning("FTS5 search failed, falling back to LIKE: %s", exc)
        # Graceful fallback: simple LIKE search
        kw = f"%{question[:60]}%"
        return (
            db.query(FaqEntry)
            .filter(
                FaqEntry.is_published.is_(True),
                (FaqEntry.title.ilike(kw)) | (FaqEntry.body.ilike(kw)),
            )
            .limit(limit)
            .all()
        )


import os
from openai import OpenAI

# Initialize the OpenAI client
# Priority: Environment Var > Hardware-coded fallback (for dev)
openai_api_key = os.getenv("OPENAI_API_KEY", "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")
openai_base_url = os.getenv("OPENAI_BASE_URL", "https://openrouter.ai/api/v1")

openai_client = OpenAI(
  base_url=openai_base_url,
  api_key=openai_api_key,
)

def mock_llm_answer(question: str, context_entries: list[FaqEntry]) -> str:
    """
    Template-based answer assembly — no external API required.
    Fallback in case OPENAI_API_KEY is not set.
    """
    if not context_entries:
        return (
            "I wasn't able to find a direct answer in the knowledge base for your question. "
            "I've created a support ticket so a team member can help you shortly. "
            "You can track it in the 🤖 AI Support forum board."
        )

    # Build a readable summary from the top context entries
    parts: list[str] = []
    for entry in context_entries[:3]:
        # Pick the best answer (accepted or highest liked)
        best = None
        for a in sorted(
            entry.answers,
            key=lambda x: (-int(x.is_accepted), -(x.like_count or 0)),
        ):
            best = a
            break

        if best:
            parts.append(
                f"**{entry.title}**\n{best.content[:400]}"
                + ("…" if len(best.content) > 400 else "")
            )
        else:
            parts.append(f"**{entry.title}**\n{entry.body[:300]}")

    answer = (
        "Based on our knowledge base, here's what I found:\n\n"
        + "\n\n---\n\n".join(parts)
    )
    return answer

def generate_ai_answer(question: str, context_entries: list[FaqEntry]) -> str:
    """
    Generate an answer using OpenRouter (Gemma 3 27B).
    Falls back to mock if API key not configured or call fails.
    """
    if not context_entries:
        return (
            "I wasn't able to find a direct answer in our Knowledge Base for your question. "
            "I've created a support ticket so a team member can help you shortly. "
            "You can track it in the 🤖 AI Support forum board."
        )

    if not openai_client:
        print("DEBUG: OpenRouter client not initialized.")
        return mock_llm_answer(question, context_entries)

    # Build context text
    context_text = ""
    for i, entry in enumerate(context_entries[:20]):
        best_content = entry.body
        for a in sorted(entry.answers, key=lambda x: (-int(x.is_accepted), -(x.like_count or 0))):
            best_content = a.content
            break
        context_text += f"\n--- Entry {i+1}: {entry.title} ---\n{best_content}\n"

    print(f"DEBUG: Found {len(context_entries)} context entries for AI.")
    
    models_to_try = [
        "google/gemma-3-27b-it:free",
        "meta-llama/llama-3.2-3b-instruct:free",
        "mistralai/mistral-small-3.1-24b-instruct:free"
    ]

    context_payload = f"Context:\n{context_text}\n\nQuestion: {question}"

    for model_name in models_to_try:
        try:
            print(f"DEBUG: Attempting AI answer with {model_name}...")
            completion = openai_client.chat.completions.create(
                model=model_name,
            messages=[
                    {
                        "role": "user",
                        "content": f"""
                You are a Farovon LMS assistant.

                Answer ONLY using the provided context.
                Be concise and structured and keep answers short.

                {context_payload}
                """
                    }
                ],
                temperature=0.3,
                max_tokens=800,
            )

            if completion.choices and completion.choices[0].message.content:
                print(f"DEBUG: AI Success with {model_name}")
                return completion.choices[0].message.content
        except Exception as e:
            print(f"DEBUG: Model {model_name} failed: {e}")
            continue # Try next model

    print("DEBUG: All AI models failed. Falling back to mock LLM.")
    return mock_llm_answer(question, context_entries)


# def generate_ai_answer(question: str, context_entries: list[FaqEntry]) -> str:
#     """
#     Generate an answer using OpenAI, or fallback to the mock LLM if no API key is set.
#     """
#     if not context_entries:
#         return (
#             "I wasn't able to find a direct answer in the knowledge base for your question. "
#             "I've created a support ticket so a team member can help you shortly. "
#             "You can track it in the 🤖 AI Support forum board."
#         )

#     if not openai_client:
#         logger.warning("OPENAI_API_KEY is not set. Falling back to mock LLM.")
#         return mock_llm_answer(question, context_entries)

#     # Prepare the context for the AI
#     context_text = ""
#     for i, entry in enumerate(context_entries[:3]):
#         best_content = entry.body
#         for a in sorted(entry.answers, key=lambda x: (-int(x.is_accepted), -(x.like_count or 0))):
#             best_content = a.content
#             break
#         context_text += f"\n--- Entry {i+1}: {entry.title} ---\n{best_content}\n"

#     try:
#         response = openai_client.chat.completions.create(
#             model="google/gemma-3-27b-it:free",
#             messages=[
#                 {
#                     "role": "system",
#                     "content": (
#                         "You are an AI support assistant for Farovon LMS. "
#                         "Your job is to answer user questions based *only* on the provided knowledge base context. "
#                         "Be helpful, concise, and use formatting like bold text or bullet points to make your answer easy to read. "
#                         "Do not mention the words 'knowledge base' or 'context entries'. "
#                         "If the answer is not contained in the context, say that you cannot find the answer and have created a support ticket."
#                     )
#                 },
#                 {
#                     "role": "user",
#                     "content": f"Context:\n{context_text}\n\nQuestion: {question}"
#                 }
#             ],
#             temperature=0.3,
#             max_tokens=600,
#         )
#         print(response.choices[0].message.content)
#         return response.choices[0].message.content or mock_llm_answer(question, context_entries)
#     except Exception as e:
#         logger.error(f"OpenAI API error: {e}")
#         return mock_llm_answer(question, context_entries)


def ai_search(db: Session, question: str) -> dict:
    """
    Main AI search entry point.
    Returns: { answer: str, context_entries: list[FaqEntry], found: bool }
    """
    context_entries = _fts5_search(db, question, limit=5)
    found = len(context_entries) > 0
    
    ai_context = list(context_entries)
    if not found:
        print("DEBUG: No exact FTS5 matches. Falling back to full knowledge base for AI context.")
        ai_context = db.query(FaqEntry).filter(FaqEntry.is_published.is_(True)).limit(20).all()

    answer = generate_ai_answer(question, ai_context)
    return {
        "answer": answer,
        "context_entries": context_entries,
        "found": found,
    }


def get_or_create_ai_board(db: Session) -> Forum:
    """Return the 🤖 AI Support forum board, creating it if it doesn't exist."""
    board = db.query(Forum).filter(Forum.name == "🤖 AI Support").first()
    if not board:
        creator = db.query(User).first()
        if not creator:
            raise RuntimeError("No users exist — cannot create AI board.")
        board = Forum(
            name="🤖 AI Support",
            description=(
                "Threads created by the AI assistant. "
                "Open threads need a human answer; archived threads were resolved by AI."
            ),
            creator_id=creator.id,
        )
        db.add(board)
        db.flush()
    return board


def create_ai_support_thread(
    db: Session,
    question: str,
    ai_answer: str,
    resolved: bool,
    author_id: str,
) -> ForumThread:
    """
    Create a ForumThread in the AI Support board.
    - resolved=True  → status ARCHIVED (AI handled it)
    - resolved=False → status OPEN    (needs human attention)
    """
    board = get_or_create_ai_board(db)

    if resolved:
        body = (
            f"**AI Answer:**\n\n{ai_answer}\n\n"
            "---\n*User confirmed this resolved their issue. ✅*"
        )
        status = ThreadStatusEnum.ARCHIVED
    else:
        body = (
            f"**AI attempted answer:**\n\n{ai_answer}\n\n"
            "---\n*⚠️ The user indicated they still need help. "
            "Please reply below with a human answer.*"
        )
        status = ThreadStatusEnum.OPEN

    thread = ForumThread(
        forum_id=board.id,
        author_id=author_id,
        title=question[:250],  # cap title length
        body=body,
        status=status,
        is_pinned=False,
    )
    db.add(thread)
    db.flush()

    # Auto-join the author to the board so they see replies
    already_member = db.query(ForumMember).filter(
        ForumMember.forum_id == board.id,
        ForumMember.user_id == author_id,
    ).first()
    if not already_member:
        db.add(ForumMember(forum_id=board.id, user_id=author_id))
        db.flush()

    db.commit()
    db.refresh(thread)
    logger.info(
        "Created AI support thread %s (resolved=%s) in board %s",
        thread.id, resolved, board.id,
    )
    return thread

