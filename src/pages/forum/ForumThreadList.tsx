import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Pin, Archive, Trash2, ChevronRight, Eye, MessageSquare } from 'lucide-react';
import { useForum } from '../../hooks/useForum';
import type { ForumThread } from '../../hooks/useForum';
import { useAuth } from '../../hooks/useAuth';
import MainLayout from '../../components/layout/MainLayout';
import './ForumThreadList.css';

const PRIVILEGED = ['ADMIN', 'HR', 'MENTOR', 'CEO'];

const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const m = Math.floor(diff / 60000);
    const h = Math.floor(m / 60);
    const d = Math.floor(h / 24);
    if (d > 0) return `${d}d ago`;
    if (h > 0) return `${h}h ago`;
    if (m > 0) return `${m}m ago`;
    return 'just now';
};

const initials = (name: string) =>
    name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

export const ForumThreadListPage: React.FC = () => {
    const { forumId } = useParams<{ forumId: string }>();
    const navigate = useNavigate();
    const { forums, threads, loading, error, getForums, getThreads, createThread,
        deleteThread, archiveThread, pinThread } = useForum();
    const { user } = useAuth();

    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({ title: '', body: '' });
    const [submitting, setSubmitting] = useState(false);
    const [filterStatus, setFilterStatus] = useState<'ALL' | 'OPEN' | 'ARCHIVED'>('ALL');

    const id = Number(forumId);
    const forum = forums.find(f => f.id === id);
    const isPrivileged = PRIVILEGED.includes(user?.role ?? '');

    useEffect(() => {
        getForums();
        getThreads(id);
    }, [id]);

    const handleCreate = async () => {
        if (!formData.title.trim() || !formData.body.trim()) return;
        setSubmitting(true);
        const result = await createThread(id, formData.title, formData.body);
        setSubmitting(false);
        if (result) {
            setFormData({ title: '', body: '' });
            setShowForm(false);
            getThreads(id);
        }
    };

    const handleDelete = async (e: React.MouseEvent, threadId: number) => {
        e.stopPropagation();
        if (!confirm('Delete this thread?')) return;
        await deleteThread(id, threadId);
        getThreads(id);
    };

    const handleArchive = async (e: React.MouseEvent, threadId: number) => {
        e.stopPropagation();
        await archiveThread(id, threadId);
        getThreads(id);
    };

    const handlePin = async (e: React.MouseEvent, threadId: number) => {
        e.stopPropagation();
        await pinThread(id, threadId);
        getThreads(id);
    };

    const filtered = threads.filter(t =>
        filterStatus === 'ALL' ? true : t.status === filterStatus
    );

    return (
        <MainLayout>
            <div className="ftl-page">
                {/* Breadcrumbs */}
                <nav className="forum-breadcrumb">
                    <button onClick={() => navigate('/forum')}>Forum</button>
                    <ChevronRight size={14} />
                    <span>{forum?.name ?? '…'}</span>
                </nav>

                {/* Page header */}
                <div className="forum-page-header">
                    <div>
                        <h1>{forum?.name ?? 'Threads'}</h1>
                        {forum?.description && <p>{forum.description}</p>}
                    </div>
                    <button className="btn-primary-action" onClick={() => setShowForm(true)}>
                        <Plus size={16} /> New Thread
                    </button>
                </div>

                {/* Layout: threads + sidebar */}
                <div className="forum-content-layout">
                    <div className="thread-list-section">
                        {/* Filter tabs */}
                        <div className="filter-row">
                            <div className="filter-tabs">
                                {(['ALL', 'OPEN', 'ARCHIVED'] as const).map(s => (
                                    <button key={s} className={`filter-tab ${filterStatus === s ? 'active' : ''}`} onClick={() => setFilterStatus(s)}>
                                        {s}
                                    </button>
                                ))}
                            </div>
                            <span className="thread-count-label">{filtered.length} thread{filtered.length !== 1 ? 's' : ''}</span>
                        </div>

                        {error && <div className="forum-error">{error}</div>}

                        {loading && threads.length === 0 ? (
                            <div className="forum-spinner"><div className="spinner" /></div>
                        ) : filtered.length === 0 ? (
                            <div className="empty-threads">
                                <MessageSquare size={36} strokeWidth={1.5} />
                                <p>No threads yet. Start the first discussion!</p>
                            </div>
                        ) : (
                            <div className="thread-list-flat">
                                {filtered.map((thread: ForumThread, i: number) => (
                                    <div key={thread.id}>
                                        <div
                                            className={`thread-row-flat ${thread.is_pinned ? 'pinned' : ''} ${thread.status === 'ARCHIVED' ? 'archived' : ''}`}
                                            onClick={() => navigate(`/forum/${id}/threads/${thread.id}`)}
                                        >
                                            {/* Status indicator line */}
                                            <div className={`thread-status-bar ${thread.is_pinned ? 'pinned' : thread.status === 'ARCHIVED' ? 'archived' : 'open'}`} />

                                            {/* Avatar */}
                                            <div className="thread-avatar" title={thread.author.name}>{initials(thread.author.name)}</div>

                                            {/* Content */}
                                            <div className="thread-content">
                                                <div className="thread-title-row">
                                                    <span className="thread-title">{thread.title}</span>
                                                    {thread.is_pinned && <span className="badge pin"><Pin size={10} /> Pinned</span>}
                                                    {thread.status === 'ARCHIVED' && <span className="badge archived">Archived</span>}
                                                </div>
                                                <div className="thread-meta">
                                                    <span className="meta-author">{thread.author.name}</span>
                                                    <span className="meta-dot">·</span>
                                                    <span>{timeAgo(thread.created_at)}</span>
                                                    {thread.last_reply && (
                                                        <>
                                                            <span className="meta-dot">·</span>
                                                            <span>last reply {timeAgo(thread.last_reply.created_at)} by <strong>{thread.last_reply.author.name}</strong></span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Stats */}
                                            <div className="thread-stats">
                                                <span title="Replies"><MessageSquare size={13} /> {thread.reply_count ?? 0}</span>
                                                <span title="Views"><Eye size={13} /> {thread.view_count}</span>
                                            </div>

                                            {/* Manager actions */}
                                            {(isPrivileged || thread.author_id === user?.id) && (
                                                <div className="thread-row-actions" onClick={e => e.stopPropagation()}>
                                                    {isPrivileged && (
                                                        <>
                                                            <button className={`icon-btn sm ${thread.is_pinned ? 'active' : ''}`} title={thread.is_pinned ? 'Unpin' : 'Pin'} onClick={e => handlePin(e, thread.id)}>
                                                                <Pin size={13} />
                                                            </button>
                                                            <button className={`icon-btn sm ${thread.status === 'ARCHIVED' ? 'active' : ''}`} title={thread.status === 'ARCHIVED' ? 'Reopen' : 'Archive'} onClick={e => handleArchive(e, thread.id)}>
                                                                <Archive size={13} />
                                                            </button>
                                                        </>
                                                    )}
                                                    <button className="icon-btn sm danger" title="Delete" onClick={e => handleDelete(e, thread.id)}>
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                        {i < filtered.length - 1 && <div className="row-divider" />}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right panel */}
                    <aside className="forum-side-panel">
                        <div className="side-widget">
                            <h4>Board Info</h4>
                            <p className="side-board-desc">{forum?.description || 'General discussion board.'}</p>
                            <div className="side-stats">
                                <div><strong>{forum?.thread_count ?? 0}</strong><span>Threads</span></div>
                                <div><strong>{forum?.members?.length ?? 0}</strong><span>Members</span></div>
                            </div>
                        </div>
                        <div className="side-widget">
                            <h4>📜 Rules</h4>
                            <ol className="side-rules">
                                <li>Be respectful and constructive.</li>
                                <li>Stay on topic.</li>
                                <li>No spam or self-promotion.</li>
                                <li>Search before posting.</li>
                            </ol>
                        </div>
                    </aside>
                </div>
            </div>

            {/* New Thread modal */}
            {showForm && (
                <div className="forum-modal-overlay" onClick={() => setShowForm(false)}>
                    <div className="forum-modal" onClick={e => e.stopPropagation()}>
                        <h2>Start a New Thread</h2>
                        <input className="forum-input" placeholder="Title…" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} autoFocus />
                        <textarea className="forum-textarea" placeholder="Describe your question or topic in detail…" rows={7} value={formData.body} onChange={e => setFormData({ ...formData, body: e.target.value })} />
                        <div className="modal-footer">
                            <button className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
                            <button className="btn-primary-action" onClick={handleCreate} disabled={submitting}>
                                {submitting ? 'Posting…' : 'Post Thread'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </MainLayout>
    );
};
