from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import datetime
from backend.database import get_db
from backend.models import User, Course, Module, Lesson, Enrollment, QuizAttempt
from backend.schemas.course import CourseOut, CourseCreate, CourseUpdate, AssignRequest
from backend.deps import get_current_user, require_role
from backend.routers.gamification import award_tokens, check_and_award_badges

router = APIRouter(prefix="/courses", tags=["courses"])

STUDENT_ROLES = {"EMPLOYEE", "INTERN", "STUDENT"}

def _has_incomplete_mandatory(user_id: str, db: Session) -> bool:
    """Returns True if the user has any mandatory enrollment that is not 100% complete."""
    return db.query(Enrollment).filter(
        Enrollment.user_id == user_id,
        Enrollment.is_mandatory == True,
        Enrollment.progress < 100
    ).count() > 0

@router.get("/", response_model=List[CourseOut])
async def get_courses(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role.value in ["ADMIN", "HR", "CEO"]:
        courses = db.query(Course).all()
    elif current_user.role.value == "MENTOR":
        courses = db.query(Course).filter((Course.status == "PUBLISHED") | (Course.author_id == current_user.id)).all()
    else:
        # EMPLOYEE / INTERN: show all published courses.
        # Logic for locking will be handled by individual access/enroll endpoints and frontend.
        courses = db.query(Course).filter(Course.status == "PUBLISHED").all()

    for c in courses:
        enrollment = db.query(Enrollment).filter(Enrollment.course_id == c.id, Enrollment.user_id == current_user.id).first()
        if enrollment:
            # Get attempted lessons for this course
            attempts = db.query(QuizAttempt.lesson_id).filter(
                QuizAttempt.user_id == current_user.id,
                QuizAttempt.course_id == c.id
            ).distinct().all()
            enrollment.attempted_lessons = [a[0] for a in attempts]
            
        c.current_user_enrollment = enrollment
        c.modules.sort(key=lambda m: m.order_index)
        for m in c.modules:
            m.lessons.sort(key=lambda l: l.order_index)

    return courses

@router.post("/", response_model=CourseOut)
async def create_course(course_data: CourseCreate, current_user: User = Depends(require_role(["ADMIN", "HR", "MENTOR"])), db: Session = Depends(get_db)):
    new_course = Course(
        title=course_data.title,
        description=course_data.description,
        cover_image_url=course_data.cover_image_url,
        status=course_data.status,
        audience_tags=course_data.audience_tags,
        author_id=current_user.id
    )
    db.add(new_course)
    db.flush()
    
    if course_data.modules:
        for m_data in course_data.modules:
            new_module = Module(title=m_data.title, order_index=m_data.order_index, course_id=new_course.id)
            db.add(new_module)
            db.flush()
            for l_data in m_data.lessons:
                new_lesson = Lesson(
                    title=l_data.title,
                    order_index=l_data.order_index,
                    type=l_data.type,
                    is_mandatory=l_data.is_mandatory,
                    content_data=l_data.content_data,
                    module_id=new_module.id
                )
                db.add(new_lesson)
    
    db.commit()
    db.refresh(new_course)
    return new_course

@router.get("/{course_id}", response_model=CourseOut)
async def get_course(course_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    enrollment = db.query(Enrollment).filter(Enrollment.course_id == course_id, Enrollment.user_id == current_user.id).first()
    if enrollment:
        # Get attempted lessons for this course
        attempts = db.query(QuizAttempt.lesson_id).filter(
            QuizAttempt.user_id == current_user.id,
            QuizAttempt.course_id == course_id
        ).distinct().all()
        enrollment.attempted_lessons = [a[0] for a in attempts]

    # Gate: block student from accessing an optional course while mandatory ones are incomplete
    if current_user.role.value in STUDENT_ROLES and enrollment and not enrollment.is_mandatory:
        if _has_incomplete_mandatory(current_user.id, db):
            raise HTTPException(
                status_code=403,
                detail="Complete your mandatory courses before accessing optional ones."
            )

    course.current_user_enrollment = enrollment
    course.modules.sort(key=lambda m: m.order_index)
    for m in course.modules:
        m.lessons.sort(key=lambda l: l.order_index)
    return course

@router.put("/{course_id}", response_model=CourseOut)
async def update_course(course_id: int, course_data: CourseUpdate, current_user: User = Depends(require_role(["ADMIN", "HR", "MENTOR"])), db: Session = Depends(get_db)):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
        
    if current_user.role.value == "MENTOR" and course.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot edit courses created by other mentors")
        
    for key, value in course_data.model_dump(exclude={"modules"}, exclude_unset=True).items():
        setattr(course, key, value)
        
    if course_data.modules is not None:
        for m in course.modules:
            db.delete(m)
        db.flush()
        for m_data in course_data.modules:
            new_module = Module(title=m_data.title, order_index=m_data.order_index, course_id=course.id)
            db.add(new_module)
            db.flush()
            for l_data in m_data.lessons:
                new_lesson = Lesson(
                    title=l_data.title,
                    order_index=l_data.order_index,
                    type=l_data.type,
                    is_mandatory=l_data.is_mandatory,
                    content_data=l_data.content_data,
                    module_id=new_module.id
                )
                db.add(new_lesson)
                
    db.commit()
    db.refresh(course)
    return course

@router.post("/{course_id}/duplicate")
async def duplicate_course(course_id: int, current_user: User = Depends(require_role(["ADMIN", "HR", "MENTOR"])), db: Session = Depends(get_db)):
    source = db.query(Course).filter(Course.id == course_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Course not found")
        
    new_course = Course(
        title=f"Copy of {source.title}",
        description=source.description,
        cover_image_url=source.cover_image_url,
        status="DRAFT",
        audience_tags=source.audience_tags,
        author_id=current_user.id
    )
    db.add(new_course)
    db.flush()
    
    for m in source.modules:
        new_module = Module(title=m.title, order_index=m.order_index, course_id=new_course.id)
        db.add(new_module)
        db.flush()
        for l in m.lessons:
            new_lesson = Lesson(
                title=l.title,
                order_index=l.order_index,
                type=l.type,
                is_mandatory=l.is_mandatory,
                content_data=l.content_data,
                module_id=new_module.id
            )
            db.add(new_lesson)
            
    db.commit()
    return {"id": new_course.id, "status": "copied"}

@router.delete("/{course_id}")
async def delete_course(course_id: int, current_user: User = Depends(require_role(["ADMIN", "HR", "MENTOR"])), db: Session = Depends(get_db)):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
        
    if current_user.role.value == "MENTOR" and course.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot delete other mentors' courses")
        
    db.delete(course)
    db.commit()
    return {"status": "deleted"}

@router.post("/{course_id}/enroll")
async def enroll_course(course_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.query(Enrollment).filter(Enrollment.course_id == course_id, Enrollment.user_id == current_user.id).first()
    if existing:
        return {"status": "already enrolled"}
    
    # Gate: EMPLOYEE/INTERN cannot self-enroll in optional courses until mandatory ones are done
    if current_user.role.value in STUDENT_ROLES and _has_incomplete_mandatory(current_user.id, db):
        raise HTTPException(
            status_code=403,
            detail="You must complete all mandatory courses before enrolling in optional ones."
        )
        
    new_enrollment = Enrollment(user_id=current_user.id, course_id=course_id, is_mandatory=False)
    db.add(new_enrollment)
    db.commit()
    return {"status": "enrolled"}

@router.post("/{course_id}/lessons/{lesson_id}/complete")
async def complete_lesson(course_id: int, lesson_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    enrollment = db.query(Enrollment).filter(Enrollment.course_id == course_id, Enrollment.user_id == current_user.id).first()
    if not enrollment:
        raise HTTPException(status_code=403, detail="Not enrolled in this course")
        
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
        
    if not enrollment.completed_lessons:
        enrollment.completed_lessons = []
        
    completed = list(enrollment.completed_lessons)
    is_new_completion = lesson_id not in completed
    if is_new_completion:
        completed.append(lesson_id)
        enrollment.completed_lessons = completed
        
        total_lessons = sum([len(m.lessons) for m in course.modules])
        if total_lessons > 0:
            enrollment.progress = int((len(completed) / total_lessons) * 100)
            
        if enrollment.progress == 100:
            enrollment.completed_at = datetime.datetime.utcnow()
            if enrollment.deadline and not enrollment.missed_deadline:
                if datetime.datetime.utcnow() > enrollment.deadline:
                    enrollment.missed_deadline = True

        # — Award G-Tokens —
        awarded = 10
        award_tokens(current_user.id, 10, "lesson_complete", db, {"lesson_id": lesson_id, "course_id": course_id})
        if enrollment.progress == 100:
            awarded += 100
            award_tokens(current_user.id, 100, "course_complete", db, {"course_id": course_id})
        new_badges = check_and_award_badges(current_user.id, db)

        db.commit()
        db.refresh(enrollment)
        
    return {
        "status": "success", 
        "progress": enrollment.progress, 
        "completed_lessons": enrollment.completed_lessons,
        "points_awarded": awarded if is_new_completion else 0,
        "new_badges": new_badges if is_new_completion else []
    }

@router.post("/{course_id}/lessons/{lesson_id}/quiz-attempt")
async def record_quiz_attempt(
    course_id: int,
    lesson_id: int,
    score: int,
    passed: bool,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Record a quiz/exam attempt for analytics purposes. Awards tokens on pass."""
    attempt = QuizAttempt(
        user_id=current_user.id,
        lesson_id=lesson_id,
        course_id=course_id,
        score=score,
        passed=passed,
    )
    db.add(attempt)

    awarded = 0
    new_badges = []
    # Award tokens only on pass, first-try check is handled by badge logic
    if passed:
        lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
        lesson_type = lesson.type.value if lesson else "QUIZ"
        delta = 50 if lesson_type == "EXAM" else 25
        awarded = delta
        award_tokens(current_user.id, delta, f"{lesson_type.lower()}_pass", db, {"lesson_id": lesson_id, "score": score})
        new_badges = check_and_award_badges(current_user.id, db)

    db.commit()
    return {"status": "recorded", "points_awarded": awarded, "new_badges": new_badges}
