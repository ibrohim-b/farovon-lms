from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import User, Enrollment
from backend.deps import get_current_user, verify_password

router = APIRouter(tags=["auth"])

@router.post("/token")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # Mocking: User exists if ID matches username
    user = db.query(User).filter(User.id == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    
    # Auto-Onboarding trigger
    if user.role.value in ["INTERN", "EMPLOYEE"]:
        general_onboarding = db.query(Enrollment).filter(
            Enrollment.user_id == user.id, 
            Enrollment.is_mandatory == True
        ).first()
        if not general_onboarding:
            # For demonstration, we'd find a "General Onboarding" course here
            pass
            
    return {"access_token": user.id, "token_type": "bearer"}

@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.post("/users/tour-complete")
async def mark_tour_complete(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current_user.has_seen_onboarding_tour = True
    db.commit()
    return {"status": "success"}
