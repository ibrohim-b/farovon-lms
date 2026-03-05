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
