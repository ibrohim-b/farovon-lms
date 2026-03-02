from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
from backend.database import get_db
from backend.models import User, Course, Enrollment, RoleEnum
from backend.deps import get_current_user, require_role

router = APIRouter(prefix="/analytics", tags=["analytics"])

@router.get("/overview", dependencies=[Depends(require_role([RoleEnum.ADMIN, RoleEnum.HR, RoleEnum.MENTOR]))])
def get_analytics_overview(db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    total_courses = db.query(Course).count()
    total_enrollments = db.query(Enrollment).count()
    
    completed_enrollments = db.query(Enrollment).filter(Enrollment.progress == 100).count()
    active_enrollments = db.query(Enrollment).filter(Enrollment.progress > 0, Enrollment.progress < 100).count()
    
    # Calculate average progress across all enrollments
    avg_progress = db.query(func.avg(Enrollment.progress)).scalar() or 0
    
    return {
        "total_users": total_users,
        "total_courses": total_courses,
        "total_enrollments": total_enrollments,
        "completed_count": completed_enrollments,
        "active_count": active_enrollments,
        "avg_progress": round(float(avg_progress), 1)
    }

@router.get("/courses", dependencies=[Depends(require_role([RoleEnum.ADMIN, RoleEnum.HR, RoleEnum.MENTOR]))])
def get_courses_analytics(db: Session = Depends(get_db)):
    courses = db.query(Course).all()
    result = []
    
    for course in courses:
        enrollments = db.query(Enrollment).filter(Enrollment.course_id == course.id).all()
        student_count = len(enrollments)
        
        if student_count > 0:
            avg_progress = sum(e.progress for e in enrollments) / student_count
            completed_count = sum(1 for e in enrollments if e.progress == 100)
        else:
            avg_progress = 0
            completed_count = 0
            
        result.append({
            "id": course.id,
            "title": course.title,
            "author_id": course.author_id,
            "student_count": student_count,
            "avg_progress": round(avg_progress, 1),
            "completed_count": completed_count,
            "completion_rate": round((completed_count / student_count * 100), 1) if student_count > 0 else 0
        })
        
    return result

@router.get("/users", dependencies=[Depends(require_role([RoleEnum.ADMIN, RoleEnum.HR, RoleEnum.MENTOR]))])
def get_users_analytics(db: Session = Depends(get_db)):
    # Only show non-staff users in analytics
    students = db.query(User).filter(User.role.in_([RoleEnum.EMPLOYEE, RoleEnum.INTERN])).all()
    result = []
    
    for student in students:
        enrollments = db.query(Enrollment).filter(Enrollment.user_id == student.id).all()
        total_enrolled = len(enrollments)
        
        if total_enrolled > 0:
            avg_progress = sum(e.progress for e in enrollments) / total_enrolled
            completed_count = sum(1 for e in enrollments if e.progress == 100)
        else:
            avg_progress = 0
            completed_count = 0
            
        result.append({
            "id": student.id,
            "name": student.name,
            "role": student.role,
            "total_enrolled": total_enrolled,
            "avg_progress": round(avg_progress, 1),
            "completed_count": completed_count,
            "courses": [
                {
                    "course_id": e.course_id,
                    "course_title": e.course.title,
                    "progress": e.progress,
                    "status": "COMPLETED" if e.progress == 100 else "IN_PROGRESS" if e.progress > 0 else "ASSIGNED"
                } for e in enrollments
            ]
        })
        
    return result
