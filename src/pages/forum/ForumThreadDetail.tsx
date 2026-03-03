import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronRight, Pencil, Trash2, Pin, Archive, Send, Check, X } from 'lucide-react';
import { useForum } from '../../hooks/useForum';
import type { ForumReply } from '../../hooks/useForum';
import { useAuth } from '../../hooks/useAuth';
import MainLayout from '../../components/layout/MainLayout';
import './ForumThreadDetail.css';

const PRIVILEGED = ['ADMIN', 'HR', 'MENTOR', 'CEO'];

const formatDate = (str: string) =>
    new Date(str).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

const timeAgo = (str: string) => {
    const diff = Date.now() - new Date(str).getTime();
    const m = Math.floor(diff / 60000);
    const h = Math.floor(m / 60);
    const d = Math.floor(h / 24);
    return d > 0 ? `${d}d ago` : h > 0 ? `${h}h ago` : m > 0 ? `${m}m ago` : 'just now';
};

const initials = (name: string) =>
    name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

export const ForumThreadDetailPage: React.FC = () => {
    const { forumId, threadId } = useParams<{ forumId: string; threadId: string }>();
    const navigate = useNavigate();
    const { forums, currentThread, loading, error, getForums, getThread, updateThread, deleteThread,
        archiveThread, pinThread, postReply, updateReply, deleteReply } = useForum();
    const { user } = useAuth();

    const [replyContent, setReplyContent] = useState('');
    const [editingReplyId, setEditingReplyId] = useState<number | null>(null);
    const [editReplyContent, setEditReplyContent] = useState('');
    const [editingThread, setEditingThread] = useState(false);
    const [editTitle, setEditTitle] = useState('');
    const [editBody, setEditBody] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const replyFormRef = useRef<HTMLTextAreaElement>(null);

    const fId = Number(forumId);
    const tId = Number(threadId);
    const isPrivileged = PRIVILEGED.includes(user?.role ?? '');
    const isOwner = currentThread?.author_id === user?.id;
    const forum = forums.find(f => f.id === fId);

    useEffect(() => {
        getForums();
        getThread(fId, tId);
    }, [fId, tId]);

    const handleReply = async () => {
        if (!replyContent.trim()) return;
        setSubmitting(true);
        await postReply(fId, tId, replyContent.trim());
        setReplyContent('');
        setSubmitting(false);
    };

    const handleSaveReply = async (replyId: number) => {
        if (!editReplyContent.trim()) return;
        await updateReply(fId, tId, replyId, editReplyContent.trim());
        setEditingReplyId(null);
    };

    const handleDeleteReply = async (replyId: number) => {
        if (!confirm('Delete this reply?')) return;
        await deleteReply(fId, tId, replyId);
    };

    const handleSaveThread = async () => {
        if (!editTitle.trim() || !editBody.trim()) return;
        await updateThread(fId, tId, editTitle, editBody);
        setEditingThread(false);
    };

    const handleDeleteThread = async () => {
        if (!confirm('Delete this entire thread and all its replies?')) return;
        await deleteThread(fId, tId);
        navigate(`/forum/${fId}`);
    };

    const isArchived = currentThread?.status === 'ARCHIVED';
    const replies = currentThread?.replies ?? [];

    if (loading && !currentThread) {
        return <MainLayout><div className="forum-spinner"><div className="spinner" /></div></MainLayout>;
    }

    return (
        <MainLayout>
            <div className="ftd-page">
                {/* Breadcrumbs */}
                <nav className="forum-breadcrumb">
                    <button onClick={() => navigate('/forum')}>Forum</button>
                    <ChevronRight size={14} />
                    <button onClick={() => navigate(`/forum/${fId}`)}>{forum?.name ?? 'Board'}</button>
                    <ChevronRight size={14} />
                    <span>{currentThread?.title ? currentThread.title.slice(0, 40) + (currentThread.title.length > 40 ? '…' : '') : '…'}</span>
                </nav>

                {error && <div className="forum-error">{error}</div>}

                {currentThread && (
                    <div className="forum-content-layout">
                        {/* Main column */}
                        <div className="thread-detail-section">
                            {/* ─── Original Post ─────────────────────────────────────── */}
                            <div className={`post-entry op-entry ${isArchived ? 'op-archived' : ''}`}>
                                <div className="post-author-col">
                                    <div className="post-avatar">{initials(currentThread.author.name)}</div>
                                    <span className="post-author-name">{currentThread.author.name}</span>
                                    <span className="badge-op">OP</span>
                                </div>

                                <div className="post-body-col">
                                    {/* Thread title */}
                                    <div className="thread-title-row">
                                        {editingThread ? (
                                            <input
                                                className="forum-input edit-title"
                                                value={editTitle}
                                                onChange={e => setEditTitle(e.target.value)}
                                                autoFocus
                                            />
                                        ) : (
                                            <>
                                                <h1 className="thread-main-title">
                                                    {currentThread.title}
                                                    {currentThread.is_pinned && <span className="badge pin"><Pin size={11} /> Pinned</span>}
                                                    {currentThread.status === 'ARCHIVED' && <span className="badge archived">Archived</span>}
                                                </h1>
                                                {(isOwner || isPrivileged) && (
                                                    <div className="thread-top-actions">
                                                        {isOwner && (
                                                            <button className="icon-btn" title="Edit thread" onClick={() => { setEditTitle(currentThread.title); setEditBody(currentThread.body); setEditingThread(true); }}>
                                                                <Pencil size={14} />
                                                            </button>
                                                        )}
                                                        {isPrivileged && (
                                                            <>
                                                                <button className={`icon-btn ${currentThread.is_pinned ? 'active' : ''}`} title={currentThread.is_pinned ? 'Unpin' : 'Pin'} onClick={async () => { await pinThread(fId, tId); getThread(fId, tId); }}>
                                                                    <Pin size={14} />
                                                                </button>
                                                                <button className={`icon-btn ${isArchived ? 'active' : ''}`} title={isArchived ? 'Reopen' : 'Archive'} onClick={async () => { await archiveThread(fId, tId); getThread(fId, tId); }}>
                                                                    <Archive size={14} />
                                                                </button>
                                                            </>
                                                        )}
                                                        {(isOwner || isPrivileged) && (
                                                            <button className="icon-btn danger" title="Delete thread" onClick={handleDeleteThread}>
                                                                <Trash2 size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    {/* Post meta */}
                                    <div className="post-meta-row">
                                        <span>{formatDate(currentThread.created_at)}</span>
                                        <span>·</span>
                                        <span>{currentThread.view_count} views</span>
                                        <span>·</span>
                                        <span>{replies.length} replies</span>
                                    </div>

                                    {/* Body */}
                                    {editingThread ? (
                                        <textarea
                                            className="forum-textarea edit-body"
                                            value={editBody}
                                            onChange={e => setEditBody(e.target.value)}
                                            rows={8}
                                        />
                                    ) : (
                                        <div className="post-text">{currentThread.body}</div>
                                    )}

                                    {/* Edit mode actions */}
                                    {editingThread && (
                                        <div className="post-actions-bar">
                                            <button className="action-btn primary" onClick={handleSaveThread}><Check size={14} /> Save</button>
                                            <button className="action-btn" onClick={() => setEditingThread(false)}><X size={14} /> Cancel</button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* ─── Replies ──────────────────────────────────────────── */}
                            {replies.length > 0 && (
                                <>
                                    <div className="replies-heading">
                                        {replies.length} {replies.length === 1 ? 'Reply' : 'Replies'}
                                    </div>
                                    {replies.map((reply: ForumReply, idx: number) => {
                                        const isMyReply = reply.author_id === user?.id;
                                        const isEditing = editingReplyId === reply.id;
                                        return (
                                            <div key={reply.id} className={`post-entry reply-entry ${isMyReply ? 'my-reply' : ''}`}>
                                                <div className="post-author-col">
                                                    <div className="post-avatar reply-avatar">{initials(reply.author.name)}</div>
                                                    <span className="post-author-name">{reply.author.name}</span>
                                                    <span className="reply-num">#{idx + 1}</span>
                                                </div>

                                                <div className="post-body-col">
                                                    <div className="post-meta-row">
                                                        <span>{formatDate(reply.created_at)}</span>
                                                        {reply.updated_at !== reply.created_at && <span>· edited</span>}
                                                        {/* Top-right actions */}
                                                        {!isEditing && (isMyReply || isPrivileged) && (
                                                            <div className="reply-top-actions">
                                                                {isMyReply && (
                                                                    <button className="icon-btn sm" title="Edit reply" onClick={() => { setEditingReplyId(reply.id); setEditReplyContent(reply.content); }}>
                                                                        <Pencil size={13} />
                                                                    </button>
                                                                )}
                                                                {(isMyReply || isPrivileged) && (
                                                                    <button className="icon-btn sm danger" title="Delete reply" onClick={() => handleDeleteReply(reply.id)}>
                                                                        <Trash2 size={13} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {isEditing ? (
                                                        <>
                                                            <textarea className="forum-textarea edit-body" value={editReplyContent} onChange={e => setEditReplyContent(e.target.value)} rows={4} autoFocus />
                                                            <div className="post-actions-bar">
                                                                <button className="action-btn primary" onClick={() => handleSaveReply(reply.id)}><Check size={14} /> Save</button>
                                                                <button className="action-btn" onClick={() => setEditingReplyId(null)}><X size={14} /> Cancel</button>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <div className="post-text">{reply.content}</div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </>
                            )}

                            {/* ─── Reply Form ────────────────────────────────────────── */}
                            {!isArchived ? (
                                <div className="reply-compose">
                                    <div className="post-author-col">
                                        <div className="post-avatar reply-avatar">{initials(user?.name ?? '')}</div>
                                        <span className="post-author-name">{user?.name}</span>
                                    </div>
                                    <div className="post-body-col">
                                        <textarea
                                            ref={replyFormRef}
                                            className="forum-textarea reply-input"
                                            placeholder="Write your reply… (Ctrl + Enter to submit)"
                                            rows={4}
                                            value={replyContent}
                                            onChange={e => setReplyContent(e.target.value)}
                                            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleReply(); }}
                                        />
                                        <div className="reply-submit-row">
                                            <button className="btn-primary-action" onClick={handleReply} disabled={submitting || !replyContent.trim()}>
                                                <Send size={14} /> {submitting ? 'Posting…' : 'Post Reply'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="archived-notice">
                                    🗄️ This thread is archived — no new replies can be posted.
                                </div>
                            )}
                        </div>

                        {/* Right sidebar */}
                        <aside className="forum-side-panel">
                            <div className="side-widget">
                                <h4>Thread Info</h4>
                                <div className="side-stats">
                                    <div><strong>{replies.length}</strong><span>Replies</span></div>
                                    <div><strong>{currentThread.view_count}</strong><span>Views</span></div>
                                </div>
                                <div className="side-detail-row"><span>Posted by</span><strong>{currentThread.author.name}</strong></div>
                                <div className="side-detail-row"><span>Board</span>
                                    <button className="side-link" onClick={() => navigate(`/forum/${fId}`)}>{forum?.name}</button>
                                </div>
                                <div className="side-detail-row"><span>Status</span>
                                    <span className={`badge ${isArchived ? 'archived' : 'open-badge'}`}>{currentThread.status}</span>
                                </div>
                            </div>
                            {replies.length > 0 && (
                                <div className="side-widget">
                                    <h4>Recent Replies</h4>
                                    {replies.slice(-3).reverse().map(r => (
                                        <div key={r.id} className="side-reply-preview">
                                            <strong>{r.author.name}</strong>
                                            <p>{r.content.slice(0, 60)}{r.content.length > 60 ? '…' : ''}</p>
                                            <span>{timeAgo(r.created_at)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </aside>
                    </div>
                )}
            </div>
        </MainLayout>
    );
};
