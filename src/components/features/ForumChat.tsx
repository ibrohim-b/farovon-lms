import React, { useEffect, useRef } from 'react';
import { useForum } from '../../hooks/useForum';
import { useAuth } from '../../hooks/useAuth';
import './ForumChat.css';

interface ForumChatProps {
  forumId: number;
  onBack: () => void;
}

export const ForumChat: React.FC<ForumChatProps> = ({ forumId, onBack }) => {
  const { currentForum, messages, loading, error, getForum, getMessages, postMessage, deleteMessage } =
    useForum();
  const { user } = useAuth();
  const [messageContent, setMessageContent] = React.useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    getForum(forumId);
    getMessages(forumId);
    // Poll for new messages every 3 seconds
    const interval = setInterval(() => getMessages(forumId), 3000);
    return () => clearInterval(interval);
  }, [forumId, getForum, getMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handlePostMessage = async () => {
    if (messageContent.trim()) {
      const content = messageContent.trim();
      setMessageContent('');
      await postMessage(forumId, content);
      getMessages(forumId);
    }
  };

  const handleDeleteMessage = async (messageId: number) => {
    if (window.confirm('Delete this message?')) {
      await deleteMessage(forumId, messageId);
    }
  };

  const isManager = () => {
    const role = user?.role;
    return role === 'ADMIN' || role === 'HR' || role === 'MENTOR' || role === 'CEO';
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };

  if (loading && !currentForum) return (
    <div className="forum-chat loading">
      <div className="loader"></div>
    </div>
  );

  return (
    <div className="forum-chat-container">
      <div className="forum-chat-glass">
        <div className="forum-chat-header">
          <button className="btn-back-modern" onClick={onBack} title="Back to forums">
            ←
          </button>
          <div className="forum-info-modern">
            <h2>{currentForum?.name}</h2>
            <p className="forum-desc">{currentForum?.description || 'Community discussion'}</p>
          </div>
          <div className="forum-meta-modern">
            <span className="member-count">👥 {currentForum?.members?.length || 0}</span>
          </div>
        </div>

        <div className="messages-viewport">
          {error && <div className="error-badge">{error}</div>}
          <div className="messages-list">
            {messages.length === 0 ? (
              <div className="no-messages-vibe">
                <div className="icon">💬</div>
                <p>No messages yet. Be the first to start the conversation!</p>
              </div>
            ) : (
              messages.map((msg, index) => {
                const isOwn = msg.user_id === user?.id;
                const showAvatar = index === 0 || messages[index - 1].user_id !== msg.user_id;

                return (
                  <div
                    key={msg.id}
                    className={`message-row ${isOwn ? 'own' : ''} ${!showAvatar ? 'compact' : ''}`}
                  >
                    {showAvatar && !isOwn && (
                      <div className="avatar" title={msg.user.name}>
                        {getInitials(msg.user.name)}
                      </div>
                    )}
                    <div className="message-bubble-wrapper">
                      {showAvatar && !isOwn && <span className="sender-name">{msg.user.name}</span>}
                      <div className="message-bubble">
                        <p>{msg.content}</p>
                        <div className="bubble-footer">
                          <span className="msg-time">
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {(isOwn || isManager()) && (
                            <button
                              className="btn-delete-msg"
                              onClick={() => handleDeleteMessage(msg.id)}
                              title="Delete message"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="chat-input-area">
          <div className="input-wrapper">
            <textarea
              placeholder={`Message #${currentForum?.name}...`}
              value={messageContent}
              onChange={(e) => setMessageContent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handlePostMessage();
                }
              }}
            />
            <button
              className={`btn-send ${messageContent.trim() ? 'active' : ''}`}
              onClick={handlePostMessage}
              disabled={!messageContent.trim()}
            >
              <span className="send-icon">➤</span>
            </button>
          </div>
          <p className="input-hint">Press Enter to send, Shift + Enter for new line</p>
        </div>
      </div>
    </div>
  );
};
