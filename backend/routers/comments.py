from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from backend.database import get_db
from backend.models import User, Lesson, LessonComment, Enrollment, Module, Course
from backend.schemas.comment import LessonCommentCreate, LessonCommentOut
from backend.deps import get_current_user

router = APIRouter(prefix="/lessons", tags=["comments"])

@router.get("/{lesson_id}/comments", response_model=List[LessonCommentOut])
async def get_lesson_comments(lesson_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get all comments for a lesson"""
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found")
    
    # Check if user is enrolled in the course
    module = db.query(Module).filter(Module.id == lesson.module_id).first()
    course = db.query(Course).filter(Course.id == module.course_id).first()
    
    enrollment = db.query(Enrollment).filter(
        Enrollment.course_id == course.id,
        Enrollment.user_id == current_user.id
    ).first()
    
    if not enrollment and current_user.id != course.author_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not enrolled in this course")
    
    # Get only top-level comments (parent_id is None)
    comments = db.query(LessonComment).filter(
        LessonComment.lesson_id == lesson_id,
        LessonComment.parent_id == None
    ).order_by(LessonComment.created_at.desc()).all()
    
    return comments

@router.post("/{lesson_id}/comments", response_model=LessonCommentOut)
async def post_comment(lesson_id: int, comment_data: LessonCommentCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Post a comment on a lesson"""
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found")
    
    # Check if user is enrolled in the course
    module = db.query(Module).filter(Module.id == lesson.module_id).first()
    course = db.query(Course).filter(Course.id == module.course_id).first()
    
    enrollment = db.query(Enrollment).filter(
        Enrollment.course_id == course.id,
        Enrollment.user_id == current_user.id
    ).first()
    
    if not enrollment and current_user.id != course.author_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not enrolled in this course")
    
    new_comment = LessonComment(
        lesson_id=lesson_id,
        user_id=current_user.id,
        content=comment_data.content,
        parent_id=comment_data.parent_id
    )
    db.add(new_comment)
    db.commit()
    db.refresh(new_comment)
    return new_comment

@router.delete("/{lesson_id}/comments/{comment_id}")
async def delete_comment(lesson_id: int, comment_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Delete a comment"""
    comment = db.query(LessonComment).filter(
        LessonComment.id == comment_id,
        LessonComment.lesson_id == lesson_id
    ).first()
    
    if not comment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    
    if comment.user_id != current_user.id and current_user.role.value not in ["ADMIN", "MENTOR"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only delete your own comments")
    
    db.delete(comment)
    db.commit()
    return {"message": "Comment deleted successfully"}
