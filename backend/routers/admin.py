from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import datetime
from backend.database import get_db
from backend.models import User, Enrollment
from backend.schemas.user import UserOut, UserCreate, UserUpdate
from backend.schemas.course import AssignRequest, EnrollmentOut
from backend.deps import require_role, get_password_hash, get_current_user

router = APIRouter(prefix="/admin", tags=["admin"])

@router.get("/users", response_model=List[UserOut])
async def get_users(db: Session = Depends(get_db), current_user: User = Depends(require_role(["ADMIN", "HR", "MENTOR"]))):
    return db.query(User).all()

@router.post("/users", response_model=UserOut)
async def create_user(user_in: UserCreate, db: Session = Depends(get_db), current_user: User = Depends(require_role(["ADMIN", "HR", "CEO"]))):
    existing = db.query(User).filter(User.id == user_in.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="User already exists")
    
    user_data = user_in.model_dump()
    password = user_data.pop("password")
    user_data["hashed_password"] = get_password_hash(password)
    
    new_user = User(**user_data)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@router.put("/users/{user_id}", response_model=UserOut)
async def update_user(user_id: str, user_in: UserUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_role(["ADMIN", "HR", "CEO"]))):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update_data = user_in.model_dump(exclude_unset=True)
    if "password" in update_data:
        password = update_data.pop("password")
        update_data["hashed_password"] = get_password_hash(password)
        
    for key, value in update_data.items():
        setattr(user, key, value)
        
    db.commit()
    db.refresh(user)
    return user

@router.delete("/users/{user_id}")
async def delete_user(user_id: str, db: Session = Depends(get_db), current_user: User = Depends(require_role(["ADMIN", "HR", "CEO"]))):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
        
    db.delete(user)
    db.commit()
    return {"status": "deleted"}

@router.post("/assign", response_model=EnrollmentOut)
async def assign_course(req: AssignRequest, db: Session = Depends(get_db), current_user: User = Depends(require_role(["ADMIN", "HR", "CEO", "MENTOR"]))):
    deadline = None
    if req.deadline_weeks:
        deadline = datetime.datetime.utcnow() + datetime.timedelta(weeks=req.deadline_weeks)

    existing = db.query(Enrollment).filter(Enrollment.user_id == req.user_id, Enrollment.course_id == req.course_id).first()
    if existing:
        existing.is_mandatory = req.is_mandatory
        existing.assigned_by = current_user.id
        if deadline:
            existing.deadline = deadline
        db.commit()
        db.refresh(existing)
        return existing
        
    new_enrollment = Enrollment(
        user_id=req.user_id,
        course_id=req.course_id,
        is_mandatory=req.is_mandatory,
        assigned_by=current_user.id,
        deadline=deadline,
    )
    db.add(new_enrollment)
    db.commit()
    db.refresh(new_enrollment)
    return new_enrollment

@router.delete("/assign")
async def unassign_course(user_id: str, course_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_role(["ADMIN", "HR", "MENTOR"]))):
    enrollment = db.query(Enrollment).filter(Enrollment.user_id == user_id, Enrollment.course_id == course_id).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")
    db.delete(enrollment)
    db.commit()
    return {"status": "unassigned"}

@router.get("/courses/{course_id}/enrollments", response_model=List[EnrollmentOut])
async def get_course_enrollments(course_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_role(["ADMIN", "HR", "MENTOR"]))):
    return db.query(Enrollment).filter(Enrollment.course_id == course_id).all()
