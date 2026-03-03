import React, { useEffect } from 'react';
import { useComments } from '../../hooks/useComments';
import { useAuth } from '../../hooks/useAuth';
import './CommentsSection.css';

interface CommentsSectionProps {
  lessonId: number;
}

export const CommentsSection: React.FC<CommentsSectionProps> = ({ lessonId }) => {
  const { comments, loading, error, getComments, postComment, deleteComment } = useComments();
  const { user } = useAuth();
  const [newComment, setNewComment] = React.useState('');
  const [replyingTo, setReplyingTo] = React.useState<number | null>(null);
  const [replyContent, setReplyContent] = React.useState('');

  useEffect(() => {
    getComments(lessonId);
  }, [lessonId, getComments]);

  const handlePostComment = async () => {
    if (newComment.trim()) {
      await postComment(lessonId, newComment);
      setNewComment('');
    }
  };

  const handleReply = async (parentId: number) => {
    if (replyContent.trim()) {
      await postComment(lessonId, replyContent, parentId);
      setReplyContent('');
      setReplyingTo(null);
    }
  };

  const renderComments = (commentList: any[], parentId: number | null = null, level: number = 0) => {
    return commentList
      .filter((c) => c.parent_id === parentId)
      .map((comment) => (
        <div key={comment.id} className={`comment-thread level-${Math.min(level, 3)}`}>
          <div className="comment">
            <div className="comment-header">
              <strong className="comment-author">{comment.user.name}</strong>
              <span className="comment-date">
                {new Date(comment.created_at).toLocaleDateString()}
              </span>
            </div>
            <p className="comment-content">{comment.content}</p>
            <div className="comment-actions">
              <button
                className="btn-reply"
                onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
              >
                Reply
              </button>
              {user?.id === comment.user_id && (
                <button
                  className="btn-delete"
                  onClick={() => deleteComment(lessonId, comment.id)}
                >
                  Delete
                </button>
              )}
            </div>

            {replyingTo === comment.id && (
              <div className="reply-form">
                <textarea
                  placeholder="Write your reply..."
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  className="reply-textarea"
                />
                <div className="reply-actions">
                  <button
                    className="btn-primary"
                    onClick={() => handleReply(comment.id)}
                  >
                    Reply
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setReplyingTo(null);
                      setReplyContent('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {comment.replies && comment.replies.length > 0 && (
              <div className="replies">
                {renderComments(comment.replies, comment.id, level + 1)}
              </div>
            )}
          </div>
        </div>
      ));
  };

  return (
    <div className="comments-section">
      <h3>Comments & Discussion</h3>

      <div className="new-comment-form">
        <textarea
          placeholder="Share your thoughts on this lesson..."
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          className="comment-textarea"
        />
        <button className="btn-primary" onClick={handlePostComment}>
          Post Comment
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="comments-list">
        {loading ? (
          <p className="loading">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="no-comments">No comments yet. Be the first to comment!</p>
        ) : (
          renderComments(comments)
        )}
      </div>
    </div>
  );
};
