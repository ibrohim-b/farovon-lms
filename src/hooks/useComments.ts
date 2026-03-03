import { useState, useCallback } from 'react';
import { commentsAPI } from '../services/api';

export interface LessonComment {
  id: number;
  lesson_id: number;
  user_id: string;
  content: string;
  parent_id: number | null;
  created_at: string;
  updated_at: string;
  user: {
    id: string;
    name: string;
    email: string | null;
  };
  replies: LessonComment[];
}

export const useComments = () => {
  const [comments, setComments] = useState<LessonComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get comments for a lesson
  const getComments = useCallback(async (lessonId: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await commentsAPI.getLessonComments(lessonId);
      setComments(response.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch comments');
    } finally {
      setLoading(false);
    }
  }, []);

  // Post a comment
  const postComment = useCallback(
    async (lessonId: number, content: string, parentId?: number) => {
      setError(null);
      try {
        const response = await commentsAPI.postComment(lessonId, {
          content,
          parent_id: parentId,
        });
        if (parentId) {
          // If it's a reply, add it to the parent's replies
          setComments(
            comments.map((c) => {
              if (c.id === parentId) {
                return {
                  ...c,
                  replies: [...(c.replies || []), response.data],
                };
              }
              return c;
            })
          );
        } else {
          setComments([response.data, ...comments]);
        }
        return response.data;
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to post comment');
      }
    },
    [comments]
  );

  // Delete a comment
  const deleteComment = useCallback(
    async (lessonId: number, commentId: number) => {
      setError(null);
      try {
        await commentsAPI.deleteComment(lessonId, commentId);
        setComments(
          comments.map((c) => {
            if (c.id === commentId) {
              return { ...c, deleted: true };
            }
            return c;
          })
        );
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to delete comment');
      }
    },
    [comments]
  );

  return {
    comments,
    loading,
    error,
    getComments,
    postComment,
    deleteComment,
  };
};
