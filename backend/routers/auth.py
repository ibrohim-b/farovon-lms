from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import User, Enrollment, Course, StatusEnum
from backend.deps import get_current_user, verify_password
from backend.schemas.user import UserOut
from typing import List

router = APIRouter(tags=["auth"])

@router.post("/token")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    
    # Auto-Onboarding: assign mandatory courses on first login for INTERN/EMPLOYEE
    if user.role.value in ["INTERN", "EMPLOYEE"]:
        existing_enrollments = db.query(Enrollment).filter(
            Enrollment.user_id == user.id
        ).count()
        if existing_enrollments == 0:
            # Find all published onboarding courses tagged for this role or tagged 'ONBOARDING'
            role_tag = user.role.value  # e.g. 'INTERN' or 'EMPLOYEE'
            all_published = db.query(Course).filter(Course.status == StatusEnum.PUBLISHED).all()
            onboarding_courses = [
                c for c in all_published
                if c.audience_tags and (
                    role_tag in c.audience_tags or
                    'ONBOARDING' in c.audience_tags or
                    'ALL' in c.audience_tags
                )
            ]
            for course in onboarding_courses:
                new_enrollment = Enrollment(
                    user_id=user.id,
                    course_id=course.id,
                    is_mandatory=True,
                    assigned_by=None  # system-assigned
                )
                db.add(new_enrollment)
            if onboarding_courses:
                db.commit()
                
    return {"access_token": user.id, "token_type": "bearer"}

@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.post("/users/tour-complete")
async def mark_tour_complete(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current_user.has_seen_onboarding_tour = True
    db.commit()
    return {"status": "success"}

@router.get("/users", response_model=List[UserOut])
async def list_users(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """List all users - available to all authenticated users (for assignment UI)"""
    return db.query(User).all()
