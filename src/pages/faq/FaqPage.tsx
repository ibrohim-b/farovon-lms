import React, { useState, useEffect, useCallback } from 'react';
// Removed unused import Link
import { Search, MessageSquare, ChevronRight, Lightbulb, Plus, X, Check, AlertCircle, Clock, Heart, Bot, ThumbsUp, ThumbsDown } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import MainLayout from '../../components/layout/MainLayout';
import '../../pages/forum/ForumThreadList.css';
import './FaqPage.css';
import api from '../../services/api';

const REVIEWER_ROLES = ['ADMIN', 'HR', 'CEO', 'MENTOR'];

interface FaqAnswerOut {
    id: number;
    faq_id: number;
    author_id: string;
    author_name: string;
    content: string;
    like_count: number;
    is_accepted: boolean;
    mentor_xp_paid: boolean;
    created_at: string;
    liked_by_me: boolean;
}

interface FaqEntryOut {
    id: number;
    master_thread_id: number;
    title: string;
    body: string;
    view_count: number;
    is_published: boolean;
    answer_count: number;
    created_at: string;
    updated_at: string;
    answers: FaqAnswerOut[];
}

interface Suggestion {
    id: number;
    title: string;
    body: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    author_name: string;
    reviewer_name: string | null;
    review_note: string | null;
    reviewed_at: string | null;
    created_at: string;
}

const relativeTime = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const d = Math.floor(diff / 86400000);
    if (d === 0) return 'today';
    if (d === 1) return 'yesterday';
    return `${d}d ago`;
};

const FaqPage: React.FC = () => {
    const { user } = useAuth();
    const [entries, setEntries] = useState<FaqEntryOut[]>([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);

    // Suggestion modal state
    const [showSuggest, setShowSuggest] = useState(false);
    const [suggestTitle, setSuggestTitle] = useState('');
    const [suggestBody, setSuggestBody] = useState('');
    const [suggestLoading, setSuggestLoading] = useState(false);
    const [suggestSuccess, setSuggestSuccess] = useState(false);

    // Reviewer panel
    const isReviewer = REVIEWER_ROLES.includes((user?.role || '').toUpperCase());
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [suggTab, setSuggTab] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('APPROVED');
    const [rejectNote, setRejectNote] = useState<{ [id: number]: string }>({});
    const [rejectOpen, setRejectOpen] = useState<number | null>(null);

    // Accordion state
    const [expandedFaqId, setExpandedFaqId] = useState<number | null>(null);

    // View mode: 'ALL' (published) or 'MINE' (suggestions)
    const [viewMode, setViewMode] = useState<'ALL' | 'MINE'>('ALL');

    // AI Search state
    const [aiStatus, setAiStatus] = useState<'idle' | 'loading' | 'answered' | 'feedback_sent' | 'error'>('idle');
    const [aiAnswer, setAiAnswer] = useState('');
    const [aiSessionError, setAiSessionError] = useState('');
    const [aiFeedbackMsg, setAiFeedbackMsg] = useState('');
    const runAISearch = async (q: string) => {
        console.log('runAISearch called with:', q);
        if (!q.trim()) return;
        setAiStatus('loading');
        setAiSessionError('');
        try {
            const res = await api.post('/faq/ai-search', { question: q });
            setAiAnswer(res.data.answer);
            setAiStatus('answered');
        } catch (error) {
            console.error('AI Search failed', error);
            setAiSessionError('Sorry, the AI service is currently unavailable. Please check your backend connection or try again later.');
            setAiStatus('error');
            setTimeout(() => {
                if (aiStatus === 'error') setAiStatus('idle');
            }, 5000);
            runSearch(q);
        }
    };

    const handleAIFeedback = async (resolved: boolean) => {
        setAiStatus('loading');
        try {
            const res = await api.post('/faq/ai-feedback', {
                question: query,
                answer: aiAnswer,
                resolved
            });
            setAiFeedbackMsg(res.data.message);
            setAiStatus('feedback_sent');
        } catch (error) {
            console.error('Feedback failed', error);
            setAiSessionError('Failed to record feedback.');
            setAiStatus('answered');
        }
    };

    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/faq/?limit=50');
            setEntries(Array.isArray(res.data) ? res.data : []);
        } catch { setEntries([]); }
        finally { setLoading(false); }
    }, []);

    const runSearch = useCallback(async (q: string) => {
        if (!q.trim()) { fetchAll(); return; }
        setLoading(true);
        try {
            const res = await api.get(`/faq/search?q=${encodeURIComponent(q)}&limit=50`);
            setEntries(Array.isArray(res.data) ? res.data : []);
        } catch { setEntries([]); }
        finally { setLoading(false); }
    }, [fetchAll]);

    const fetchSuggestions = useCallback(async () => {
        try {
            // Backend handles filtering: reviewers see everything by status, users see their own
            const res = await api.get(`/faq/suggestions?status=${suggTab}`);
            setSuggestions(res.data);
        } catch (e) {
            console.error('Failed to fetch suggestions', e);
        }
    }, [suggTab]);

    useEffect(() => {
        if (user) {
            console.log('FAQ User role:', user.role, 'isReviewer:', isReviewer);
        }
    }, [user, isReviewer]);

    useEffect(() => {
        const t = setTimeout(() => runSearch(query), 400);
        return () => clearTimeout(t);
    }, [query]);

    useEffect(() => { fetchAll(); }, [fetchAll]);
    useEffect(() => {
        if (viewMode === 'MINE') fetchSuggestions();
    }, [suggTab, fetchSuggestions, viewMode]);

    const submitSuggestion = async () => {
        if (!suggestTitle.trim() || !suggestBody.trim()) return;
        setSuggestLoading(true);
        try {
            const res = await api.post('/faq/suggestions', {
                title: suggestTitle.trim(),
                body: suggestBody.trim()
            });
            if (res.status === 200 || res.status === 201) {
                setSuggestSuccess(true);
                setSuggestTitle('');
                setSuggestBody('');
                setTimeout(() => { setSuggestSuccess(false); setShowSuggest(false); }, 1800);
            }
        } catch (err) { console.error('Suggestion error:', err); }
        finally { setSuggestLoading(false); }
    };

    const approveSuggestion = async (id: number) => {
        try {
            await api.put(`/faq/suggestions/${id}/approve`);
            fetchSuggestions();
        } catch (err) { console.error('Approve error:', err); }
    };

    const rejectSuggestion = async (id: number) => {
        try {
            await api.put(`/faq/suggestions/${id}/reject`, { note: rejectNote[id] || '' });
            setRejectOpen(null);
            fetchSuggestions();
        } catch (err) { console.error('Reject error:', err); }
    };

    const handleLike = async (faqId: number, answerId: number) => {
        try {
            const res = await api.post(`/faq/${faqId}/answers/${answerId}/like`);
            const data = res.data;
            setEntries(prev => prev.map(e => {
                if (e.id === faqId) {
                    return {
                        ...e,
                        answers: e.answers.map(a =>
                            a.id === answerId ? { ...a, like_count: data.like_count, liked_by_me: data.liked_by_me } : a
                        )
                    };
                }
                return e;
            }));
        } catch { /* silent */ }
    };

    const handleAccept = async (faqId: number, answerId: number) => {
        try {
            await api.put(`/faq/${faqId}/answers/${answerId}/accept`);
            setEntries(prev => prev.map(e => {
                if (e.id === faqId) {
                    return {
                        ...e,
                        answers: e.answers.map(a => ({ ...a, is_accepted: a.id === answerId }))
                    };
                }
                return e;
            }));
        } catch { /* silent */ }
    };

    const statusBadge = (s: Suggestion) => {
        if (s.status === 'APPROVED') return <span className="badge open-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Check size={10} /> Approved</span>;
        if (s.status === 'REJECTED') return <span className="badge archived" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><X size={10} /> Rejected</span>;
        return <span className="badge pin" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Clock size={10} /> Pending</span>;
    };

    return (
        <MainLayout>
            <div className="faq-page">
                {/* Breadcrumb */}
                <nav className="forum-breadcrumb">
                    <span className="crumb-home">FAQ</span>
                </nav>

                <div className="forum-page-header">
                    <div>
                        <h1>Knowledge Base</h1>
                        <p>Automatically curated answers from internal forum discussions</p>
                    </div>
                    <div className="faq-header-actions">
                        <div className="faq-view-toggle">
                            <button
                                className={`toggle-btn ${viewMode === 'ALL' ? 'active' : ''}`}
                                onClick={() => {
                                    setViewMode('ALL');
                                    setQuery('');
                                    setExpandedFaqId(null);
                                }}
                            >
                                All FAQs
                            </button>
                            <button
                                className={`toggle-btn ${viewMode === 'MINE' ? 'active' : ''}`}
                                onClick={() => {
                                    setViewMode('MINE');
                                    setQuery('');
                                    setExpandedFaqId(null);
                                }}
                            >
                                My Contributions
                            </button>
                        </div>
                        <button className="btn-primary-action" onClick={() => setShowSuggest(true)}>
                            <Plus size={16} /> Suggest a Question
                        </button>
                    </div>
                </div>                {/* Search */}
                <div className="forum-search-bar-container" style={{ maxWidth: '700px', margin: '0 auto 24px', position: 'relative' }}>
                    <div className="forum-search-bar" style={{ position: 'relative', margin: 0 }}>
                        <Search size={16} className="search-icon" />
                        <input
                            id="faq-search-input"
                            type="text"
                            placeholder="Ask the AI a question, or search topics..."
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    runAISearch(query);
                                }
                            }}
                            style={{ paddingRight: '120px', maxWidth: 'none', width: '100%' }}
                        />
                        <button
                            className="btn-primary-action"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (!query.trim()) {
                                    document.getElementById('faq-search-input')?.focus();
                                    return;
                                }
                                runAISearch(query);
                            }}
                            style={{
                                position: 'absolute',
                                right: '6px',
                                top: '6px',
                                bottom: '6px',
                                padding: '0 16px',
                                borderRadius: '18px',
                                height: 'auto',
                                background: query.trim() ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'linear-gradient(135deg, #94a3b8, #cbd5e1)',
                                border: 'none',
                                color: 'white',
                                opacity: 1,
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                boxShadow: query.trim() ? '0 4px 12px rgba(99, 102, 241, 0.3)' : 'none',
                                zIndex: 100,
                                pointerEvents: 'auto'
                            }}
                            id="ask-ai-submit-btn"
                            disabled={aiStatus === 'loading'}
                        >
                            {aiStatus === 'loading' ? (
                                <div className="spinner" style={{ width: 14, height: 14, borderLeftColor: 'white' }} />
                            ) : (
                                <Bot size={16} />
                            )}
                            <span style={{ marginLeft: 6, fontWeight: 700 }}>Ask AI</span>
                        </button>
                    </div>
                </div>

                {/* AI Answer Panel */}
                {aiStatus !== 'idle' && (
                    <div className="ai-answer-panel mx-auto" style={{ maxWidth: '800px' }}>
                        {aiStatus === 'loading' ? (
                            <div className="ai-skeleton">
                                <div className="ai-panel-header">
                                    <div className="ai-bot-icon" style={{ background: '#e2e8f0', boxShadow: 'none' }}></div>
                                    <div className="ai-panel-title">
                                        <div style={{ height: '16px', width: '120px', background: '#e2e8f0', borderRadius: '4px', marginBottom: '6px' }} />
                                        <div style={{ height: '12px', width: '200px', background: '#e2e8f0', borderRadius: '4px' }} />
                                    </div>
                                </div>
                                <div className="ai-answer-body" style={{ background: 'white' }}>
                                    <div className="ai-skel-line" />
                                    <div className="ai-skel-line" />
                                    <div className="ai-skel-line" />
                                </div>
                            </div>
                        ) : aiStatus === 'answered' ? (
                            <>
                                <div className="ai-panel-header">
                                    <div className="ai-bot-icon"><Bot size={20} /></div>
                                    <div className="ai-panel-title">
                                        <h3>AI Support Assistant</h3>
                                        <p>I searched the Knowledge Base for you</p>
                                    </div>
                                    <button onClick={() => setAiStatus('idle')} className="icon-btn" style={{ marginLeft: 'auto' }}><X size={16} /></button>
                                </div>
                                <div className="ai-answer-body">
                                    <div dangerouslySetInnerHTML={{ __html: aiAnswer.replace(/\n/g, '<br />').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
                                </div>
                                <div className="ai-feedback-section">
                                    <p>Did this resolve your issue?</p>
                                    <div className="ai-feedback-actions">
                                        <button className="ai-btn resolved" onClick={() => handleAIFeedback(true)}>
                                            <ThumbsUp size={16} /> Yes, resolved
                                        </button>
                                        <button className="ai-btn unresolved" onClick={() => handleAIFeedback(false)}>
                                            <ThumbsDown size={16} /> No, I need human help
                                        </button>
                                    </div>
                                    {aiSessionError && <p style={{ color: 'var(--f-danger)', fontSize: '13px', marginTop: '8px' }}>{aiSessionError}</p>}
                                </div>
                            </>
                        ) : aiStatus === 'feedback_sent' ? (
                            <div className="ai-success-msg">
                                <div className="check-icon"><Check size={24} /></div>
                                <h4>{aiFeedbackMsg}</h4>
                                <button className="btn-ghost" onClick={() => { setAiStatus('idle'); setQuery(''); runSearch(''); }} style={{ marginTop: '8px' }}>
                                    Ask another question
                                </button>
                            </div>
                        ) : aiStatus === 'error' ? (
                            <div className="ai-success-msg" style={{ borderColor: 'var(--f-danger-soft)' }}>
                                <div className="check-icon" style={{ background: 'var(--f-danger)' }}><AlertCircle size={24} /></div>
                                <h4 style={{ color: 'var(--f-danger)' }}>AI Service Unavailable</h4>
                                <p>{aiSessionError}</p>
                                <button className="btn-ghost" onClick={() => setAiStatus('idle')} style={{ marginTop: '12px' }}>
                                    Dismiss
                                </button>
                            </div>
                        ) : null}
                    </div>
                )}

                {/* Content layout */}
                <div className="forum-content-layout">
                    {/* Main list */}
                    <div className="board-list-section">
                        {viewMode === 'MINE' ? (
                            <div className="faq-contribution-view">
                                <div className="workspace-header">
                                    <div className="workspace-title">
                                        <Search size={18} />
                                        <h2>{isReviewer ? 'Pending Review' : 'My Contributions'}</h2>
                                        <span className="count-badge">
                                            {suggestions.length}
                                        </span>
                                    </div>
                                    <div className="filter-tabs">
                                        {(['APPROVED', 'PENDING', 'REJECTED'] as const).map(tab => (
                                            <button key={tab} className={`filter-tab ${suggTab === tab ? 'active' : ''}`} onClick={() => setSuggTab(tab)}>
                                                {tab.charAt(0) + tab.slice(1).toLowerCase()}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="faq-entry-list">
                                    {suggestions.length === 0 ? (
                                        <div className="empty-suggestions" style={{ border: 'none', background: 'transparent' }}>
                                            <Check size={28} strokeWidth={1} />
                                            <p>No {suggTab.toLowerCase()} suggestions {isReviewer ? 'to show' : 'from you yet'}.</p>
                                        </div>
                                    ) : (
                                        suggestions.map((s, i) => (
                                            <div key={s.id} className={`faq-accordion-item ${expandedFaqId === -s.id ? 'expanded' : ''}`}>
                                                <div className="faq-entry-row" onClick={() => setExpandedFaqId(prev => prev === -s.id ? null : -s.id)}>
                                                    <div className="faq-entry-icon" style={{ background: s.status === 'APPROVED' ? 'var(--f-accent)' : s.status === 'REJECTED' ? 'var(--f-danger)' : '#94a3b8' }}>
                                                        {s.status === 'APPROVED' ? <Check size={18} /> : s.status === 'REJECTED' ? <X size={18} /> : <Clock size={18} />}
                                                    </div>
                                                    <div className="faq-entry-body">
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <h3 className="faq-entry-title">{s.title}</h3>
                                                            {statusBadge(s)}
                                                        </div>
                                                        <p className="faq-entry-preview">{s.body}</p>
                                                        <div className="faq-entry-meta">
                                                            <span><strong>{isReviewer ? s.author_name : 'Me'}</strong></span>
                                                            <span>•</span>
                                                            <span>{relativeTime(s.created_at)}</span>
                                                        </div>
                                                    </div>
                                                    <ChevronRight size={18} className="faq-entry-arrow" style={{ transform: expandedFaqId === -s.id ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} />
                                                </div>

                                                {expandedFaqId === -s.id && (
                                                    <div className="faq-accordion-content">
                                                        <div className="faq-question-detail" style={{ marginBottom: 0 }}>
                                                            <p>{s.body}</p>
                                                        </div>
                                                        {s.review_note && (
                                                            <div className="reviewer-note" style={{ marginTop: '16px' }}>
                                                                <AlertCircle size={12} /> {s.review_note}
                                                            </div>
                                                        )}
                                                        {isReviewer && s.status === 'PENDING' && (
                                                            <div className="suggestion-actions" style={{ marginTop: '16px', justifyContent: 'flex-start' }}>
                                                                {rejectOpen === s.id ? (
                                                                    <div className="reject-flow">
                                                                        <input
                                                                            className="forum-input"
                                                                            placeholder="Note (optional)"
                                                                            value={rejectNote[s.id] || ''}
                                                                            onChange={e => setRejectNote(prev => ({ ...prev, [s.id]: e.target.value }))}
                                                                        />
                                                                        <div className="action-btns">
                                                                            <button className="btn-ghost" onClick={() => setRejectOpen(null)}>Cancel</button>
                                                                            <button className="btn-primary-action reject-confirm" onClick={() => rejectSuggestion(s.id)}>Confirm Reject</button>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <>
                                                                        <button className="btn-ghost approve-btn" onClick={() => approveSuggestion(s.id)}>
                                                                            <Check size={14} /> Approve
                                                                        </button>
                                                                        <button className="btn-ghost reject-btn" onClick={() => setRejectOpen(s.id)}>
                                                                            <X size={14} /> Reject
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                                {i < suggestions.length - 1 && <div className="row-divider" />}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        ) : (
                            <>
                                {loading ? (
                                    <div className="forum-spinner"><div className="spinner" /></div>
                                ) : entries.length === 0 ? (
                                    <div className="empty-boards">
                                        <Lightbulb size={40} strokeWidth={1.5} />
                                        <p>{query ? 'No results match your search.' : 'No FAQ entries yet. Start a forum thread to get things going!'}</p>
                                    </div>
                                ) : (
                                    <>
                                        <p className="thread-count-label" style={{ marginBottom: 12 }}>
                                            {query
                                                ? `${entries.length} result${entries.length !== 1 ? 's' : ''} for "${query}"`
                                                : `${entries.length} question${entries.length !== 1 ? 's' : ''}`}
                                        </p>
                                        <div className="faq-entry-list">
                                            {entries.map((entry, i) => (
                                                <div key={entry.id} className={`faq-accordion-item ${expandedFaqId === entry.id ? 'expanded' : ''}`}>
                                                    <div className="faq-entry-row" onClick={() => setExpandedFaqId(prev => prev === entry.id ? null : entry.id)}>
                                                        <div className="faq-entry-icon">💡</div>
                                                        <div className="faq-entry-body">
                                                            <h3 className="faq-entry-title">{entry.title}</h3>
                                                            {expandedFaqId !== entry.id && (
                                                                <p className="faq-entry-preview">{entry.body}</p>
                                                            )}
                                                            <div className="faq-entry-meta">
                                                                <span><MessageSquare size={12} /> {entry.answers?.length || 0} answer{(entry.answers?.length || 0) !== 1 ? 's' : ''}</span>
                                                                <span><Heart size={12} /> {entry.answers?.reduce((acc, a) => acc + (a.like_count || 0), 0) || 0} likes</span>
                                                                <span>Updated {relativeTime(entry.updated_at)}</span>
                                                            </div>
                                                        </div>
                                                        <ChevronRight size={18} className="faq-entry-arrow" style={{ transform: expandedFaqId === entry.id ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} />
                                                    </div>

                                                    {expandedFaqId === entry.id && (
                                                        <div className="faq-accordion-content">
                                                            <div className="faq-question-detail">
                                                                <p>{entry.body}</p>
                                                            </div>

                                                            {entry.answers && entry.answers.length > 0 ? (
                                                                <div className="faq-answers-list">
                                                                    {entry.answers.map(ans => (
                                                                        <div key={ans.id} className={`faq-answer-card ${ans.is_accepted ? 'accepted-answer' : ''}`}>
                                                                            {ans.is_accepted && (
                                                                                <div className="accepted-badge">
                                                                                    <Check size={12} /> Official Answer
                                                                                </div>
                                                                            )}
                                                                            <p className="faq-answer-content">{ans.content}</p>
                                                                            <div className="faq-answer-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                    <span>Answered by <strong>{ans.author_name}</strong></span>
                                                                                    <span>•</span>
                                                                                    <span>{relativeTime(ans.created_at)}</span>
                                                                                </div>

                                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                                                    {isReviewer && !ans.is_accepted && (
                                                                                        <button
                                                                                            className="btn-ghost"
                                                                                            style={{ fontSize: 12, padding: '4px 8px', border: '1px solid var(--f-border)' }}
                                                                                            onClick={(e) => { e.stopPropagation(); handleAccept(entry.id, ans.id); }}
                                                                                        >
                                                                                            <Check size={12} /> Accept
                                                                                        </button>
                                                                                    )}
                                                                                    <button
                                                                                        className="faq-likes"
                                                                                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}
                                                                                        onClick={(e) => { e.stopPropagation(); handleLike(entry.id, ans.id); }}
                                                                                    >
                                                                                        <Heart size={14} fill={ans.liked_by_me ? "#ef4444" : "none"} color={ans.liked_by_me ? "#ef4444" : "currentColor"} />
                                                                                        {ans.like_count}
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <div className="faq-no-answers">
                                                                    <p>No answers yet.</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                    {i < entries.length - 1 && <div className="row-divider" />}
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </>
                        )}
                    </div>

                    {/* Right sidebar */}
                    <aside className="forum-side-panel">
                        <div className="side-widget">
                            <h4>📌 About FAQ</h4>
                            <p>Questions are automatically extracted from forum threads. Answers are ranked by community likes.</p>
                        </div>

                        {!isReviewer && (
                            <div className="side-widget">
                                <h4>💡 Suggest a Question</h4>
                                <p>Have a question the community should know? Submit it for review and earn <strong>10 points</strong> if accepted!</p>
                                <button className="btn-primary-action" style={{ marginTop: 10, width: '100%', justifyContent: 'center' }} onClick={() => setShowSuggest(true)}>
                                    <Plus size={14} /> Suggest
                                </button>
                            </div>
                        )}
                    </aside>
                </div>
            </div>

            {/* Suggest modal */}
            {showSuggest && (
                <div className="forum-modal-overlay" onClick={() => setShowSuggest(false)}>
                    <div className="forum-modal" onClick={e => e.stopPropagation()}>
                        <h2>Suggest a Knowledge Base Entry</h2>
                        <p style={{ margin: '-4px 0 4px', fontSize: 13, color: 'var(--f-muted)' }}>
                            If your suggestion is approved, you'll earn <strong>10 points</strong>!
                        </p>
                        {suggestSuccess ? (
                            <div className="faq-suggest-success">
                                <Check size={22} color="#059669" />
                                <p>Suggestion submitted! We'll review it soon.</p>
                            </div>
                        ) : (
                            <>
                                <input
                                    className="forum-input"
                                    placeholder="Question title"
                                    value={suggestTitle}
                                    onChange={e => setSuggestTitle(e.target.value)}
                                    autoFocus
                                    id="suggest-title-input"
                                />
                                <textarea
                                    className="forum-textarea"
                                    placeholder="Describe the question or topic in detail…"
                                    value={suggestBody}
                                    onChange={e => setSuggestBody(e.target.value)}
                                    rows={4}
                                    id="suggest-body-input"
                                />
                                <div className="modal-footer">
                                    <button className="btn-ghost" onClick={() => setShowSuggest(false)}>Cancel</button>
                                    <button
                                        className="btn-primary-action"
                                        disabled={!suggestTitle.trim() || !suggestBody.trim() || suggestLoading}
                                        onClick={submitSuggestion}
                                        id="suggest-submit-btn"
                                    >
                                        {suggestLoading ? 'Submitting…' : 'Submit Suggestion'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </MainLayout>
    );
};

export default FaqPage;
