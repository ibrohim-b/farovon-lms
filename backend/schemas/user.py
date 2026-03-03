from pydantic import BaseModel, ConfigDict, EmailStr
from typing import Optional
import enum

class RoleEnum(str, enum.Enum):
    ADMIN = "ADMIN"
    HR = "HR"
    MENTOR = "MENTOR"
    EMPLOYEE = "EMPLOYEE"
    INTERN = "INTERN"
    CEO = "CEO"
    STUDENT = "STUDENT"
    TEACHER = "TEACHER"

class UserBase(BaseModel):
    id: str
    name: str
    email: Optional[EmailStr] = None
    role: RoleEnum = RoleEnum.EMPLOYEE
    has_seen_onboarding_tour: bool = False

class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[RoleEnum] = None
    password: Optional[str] = None
