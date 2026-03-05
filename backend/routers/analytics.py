from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
from backend.database import get_db
from backend.models import User, Course, Enrollment, RoleEnum, QuizAttempt, Lesson
from backend.deps import get_current_user, require_role

router = APIRouter(prefix="/analytics", tags=["analytics"])

ANALYTICS_ROLES = [RoleEnum.ADMIN, RoleEnum.HR, RoleEnum.MENTOR, RoleEnum.CEO]

@router.get("/overview", dependencies=[Depends(require_role(ANALYTICS_ROLES))])
def get_analytics_overview(db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    total_courses = db.query(Course).count()
    total_enrollments = db.query(Enrollment).count()
    
    completed_enrollments = db.query(Enrollment).filter(Enrollment.progress == 100).count()
    active_enrollments = db.query(Enrollment).filter(Enrollment.progress > 0, Enrollment.progress < 100).count()
    missed_deadline_count = db.query(Enrollment).filter(Enrollment.missed_deadline == True).count()
    
    avg_progress = db.query(func.avg(Enrollment.progress)).scalar() or 0
    
    # Quiz failure stats
    total_attempts = db.query(QuizAttempt).count()
    failed_attempts = db.query(QuizAttempt).filter(QuizAttempt.passed == False).count()
    
    return {
        "total_users": total_users,
        "total_courses": total_courses,
        "total_enrollments": total_enrollments,
        "completed_count": completed_enrollments,
        "active_count": active_enrollments,
        "avg_progress": round(float(avg_progress), 1),
        "missed_deadline_count": missed_deadline_count,
        "total_quiz_attempts": total_attempts,
        "failed_quiz_attempts": failed_attempts,
    }

@router.get("/courses", dependencies=[Depends(require_role(ANALYTICS_ROLES))])
def get_courses_analytics(db: Session = Depends(get_db)):
    courses = db.query(Course).all()
    result = []
    
    for course in courses:
        enrollments = db.query(Enrollment).filter(Enrollment.course_id == course.id).all()
        student_count = len(enrollments)
        
        if student_count > 0:
            avg_progress = sum(e.progress for e in enrollments) / student_count
            completed_count = sum(1 for e in enrollments if e.progress == 100)
            missed_deadline_count = sum(1 for e in enrollments if e.missed_deadline)
        else:
            avg_progress = 0
            completed_count = 0
            missed_deadline_count = 0

        # Quiz failure count for this course
        failed_quiz_count = db.query(QuizAttempt).filter(
            QuizAttempt.course_id == course.id,
            QuizAttempt.passed == False
        ).count()
            
        result.append({
            "id": course.id,
            "title": course.title,
            "author_id": course.author_id,
            "student_count": student_count,
            "avg_progress": round(avg_progress, 1),
            "completed_count": completed_count,
            "completion_rate": round((completed_count / student_count * 100), 1) if student_count > 0 else 0,
            "missed_deadline_count": missed_deadline_count,
            "failed_quiz_count": failed_quiz_count,
        })
        
    return result

@router.get("/users", dependencies=[Depends(require_role(ANALYTICS_ROLES))])
def get_users_analytics(db: Session = Depends(get_db)):
    students = db.query(User).filter(User.role.in_([RoleEnum.EMPLOYEE, RoleEnum.INTERN])).all()
    result = []
    
    for student in students:
        enrollments = db.query(Enrollment).filter(Enrollment.user_id == student.id).all()
        total_enrolled = len(enrollments)
        
        if total_enrolled > 0:
            avg_progress = sum(e.progress for e in enrollments) / total_enrolled
            completed_count = sum(1 for e in enrollments if e.progress == 100)
            missed_deadline_count = sum(1 for e in enrollments if e.missed_deadline)
        else:
            avg_progress = 0
            completed_count = 0
            missed_deadline_count = 0
        
        # Count failed quiz attempts for this student
        failed_quiz_count = db.query(QuizAttempt).filter(
            QuizAttempt.user_id == student.id,
            QuizAttempt.passed == False
        ).count()
            
        result.append({
            "id": student.id,
            "name": student.name,
            "role": student.role,
            "total_enrolled": total_enrolled,
            "avg_progress": round(avg_progress, 1),
            "completed_count": completed_count,
            "missed_deadline_count": missed_deadline_count,
            "failed_quiz_count": failed_quiz_count,
            "courses": [
                {
                    "course_id": e.course_id,
                    "course_title": e.course.title,
                    "progress": e.progress,
                    "is_mandatory": e.is_mandatory,
                    "deadline": e.deadline.isoformat() if e.deadline else None,
                    "missed_deadline": e.missed_deadline,
                    "status": "COMPLETED" if e.progress == 100 else "IN_PROGRESS" if e.progress > 0 else "ASSIGNED",
                    "failed_quiz_count": db.query(QuizAttempt).filter(
                        QuizAttempt.user_id == student.id,
                        QuizAttempt.course_id == e.course_id,
                        QuizAttempt.passed == False
                    ).count()
                } for e in enrollments
            ]
        })
        
    return result

@router.get("/quiz-failures", dependencies=[Depends(require_role(ANALYTICS_ROLES))])
def get_quiz_failures(db: Session = Depends(get_db)):
    """Returns per-lesson failed attempt breakdown across all users."""
    attempts = db.query(QuizAttempt).order_by(QuizAttempt.created_at.desc()).all()
    
    # Group by (user_id, lesson_id, course_id)
    grouped: Dict[str, Any] = {}
    for a in attempts:
        # Skip orphaned records where related entities were deleted
        if not a.user or not a.course or not a.lesson:
            continue
        key = f"{a.user_id}_{a.lesson_id}"
        if key not in grouped:
            grouped[key] = {
                "user_id": a.user_id,
                "user_name": a.user.name,
                "course_id": a.course_id,
                "course_title": a.course.title,
                "lesson_id": a.lesson_id,
                "lesson_title": a.lesson.title,
                "lesson_type": a.lesson.type.value if a.lesson.type else "QUIZ",
                "attempts": 0,
                "best_score": 0,
                "passed": False,
            }
        entry = grouped[key]
        entry["attempts"] += 1
        entry["best_score"] = max(entry["best_score"], a.score)
        if a.passed:
            entry["passed"] = True

    # Only return entries that have at least one failed attempt (i.e. not always passed on first try)
    result = [v for v in grouped.values() if not v["passed"] or v["attempts"] > 1]
    # Sort: most attempts first, then by score ascending
    result.sort(key=lambda x: (-x["attempts"], x["best_score"]))
    return result

@router.get("/forums", dependencies=[Depends(require_role(ANALYTICS_ROLES))])
def get_forum_analytics(db: Session = Depends(get_db)):
    from backend.models import Forum, ForumThread, ForumReply
    
    total_forums = db.query(Forum).count()
    total_threads = db.query(ForumThread).count()
    total_replies = db.query(ForumReply).count()

    forums = db.query(Forum).all()
    forum_stats = []
    for f in forums:
        thread_count = db.query(ForumThread).filter(ForumThread.forum_id == f.id).count()
        reply_count = db.query(ForumReply).join(ForumThread).filter(ForumThread.forum_id == f.id).count()
        forum_stats.append({
            "id": f.id,
            "name": f.name,
            "thread_count": thread_count,
            "reply_count": reply_count
        })
        
    forum_stats.sort(key=lambda x: x["thread_count"], reverse=True)

    return {
        "total_forums": total_forums,
        "total_threads": total_threads,
        "total_replies": total_replies,
        "top_forums": forum_stats[:5], # Top 5 forums
        "all_forums": forum_stats,
    }

@router.get("/faq-ai", dependencies=[Depends(require_role(ANALYTICS_ROLES))])
def get_faq_ai_analytics(db: Session = Depends(get_db)):
    from backend.models import FaqEntry, FaqSuggestion, FaqMergedThread
    
    total_faqs = db.query(FaqEntry).count()
    published_faqs = db.query(FaqEntry).filter(FaqEntry.is_published.is_(True)).count()
    
    total_suggestions = db.query(FaqSuggestion).count()
    pending_suggestions = db.query(FaqSuggestion).filter(FaqSuggestion.status == "PENDING").count()
    approved_suggestions = db.query(FaqSuggestion).filter(FaqSuggestion.status == "APPROVED").count()
    rejected_suggestions = db.query(FaqSuggestion).filter(FaqSuggestion.status == "REJECTED").count()
    
    total_merged_threads = db.query(FaqMergedThread).count()
    
    return {
        "total_faqs": total_faqs,
        "published_faqs": published_faqs,
        "total_suggestions": total_suggestions,
        "pending_suggestions": pending_suggestions,
        "approved_suggestions": approved_suggestions,
        "rejected_suggestions": rejected_suggestions,
        "total_merged_threads": total_merged_threads,
    }

