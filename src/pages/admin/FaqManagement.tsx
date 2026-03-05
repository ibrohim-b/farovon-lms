import React, { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import api from '../../services/api';
import { Pencil, Trash2, Eye, EyeOff, Plus, X, Search, ChevronRight } from 'lucide-react';
import '../../pages/forum/ForumThreadList.css';
import './FaqManagement.css';

interface FaqAnswerOut {
    id: number;
    faq_id: number;
    author_id: string;
    author_name: string;
    content: string;
    like_count: number;
    is_accepted: boolean;
    created_at: string;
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

const FaqManagement: React.FC = () => {
    const [faqs, setFaqs] = useState<FaqEntryOut[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingFaq, setEditingFaq] = useState<FaqEntryOut | null>(null);
    const [formData, setFormData] = useState({ title: '', body: '', answer_content: '' });
    const [saving, setSaving] = useState(false);

    const fetchFaqs = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/faq/admin/all');
            setFaqs(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            console.error('Failed to fetch FAQs:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchFaqs();
    }, [fetchFaqs]);

    const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value.toLowerCase());
    };

    const filteredFaqs = faqs.filter(f =>
        f.title.toLowerCase().includes(searchQuery) ||
        f.body.toLowerCase().includes(searchQuery)
    );

    const openModal = (faq?: FaqEntryOut) => {
        if (faq) {
            setEditingFaq(faq);
            const acceptedAnswer = faq.answers.find(a => a.is_accepted) || faq.answers[0];
            setFormData({
                title: faq.title,
                body: faq.body,
                answer_content: acceptedAnswer ? acceptedAnswer.content : ''
            });
        } else {
            setEditingFaq(null);
            setFormData({ title: '', body: '', answer_content: '' });
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingFaq(null);
        setFormData({ title: '', body: '', answer_content: '' });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (editingFaq) {
                // Update
                const res = await api.put(`/faq/admin/${editingFaq.id}`, formData);
                setFaqs(faqs.map(f => f.id === editingFaq.id ? res.data : f));
            } else {
                // Create
                const res = await api.post('/faq/admin', formData);
                setFaqs([res.data, ...faqs]);
            }
            closeModal();
        } catch (error) {
            console.error('Failed to save FAQ:', error);
            alert('Error saving FAQ. Please check inputs.');
        } finally {
            setSaving(false);
        }
    };

    const togglePublish = async (id: number) => {
        try {
            const res = await api.put(`/faq/${id}/publish`);
            setFaqs(faqs.map(f => f.id === id ? { ...f, is_published: res.data.is_published } : f));
        } catch (error) {
            console.error('Failed to toggle publish status:', error);
        }
    };

    const deleteFaq = async (id: number) => {
        if (!window.confirm('Are you sure you want to permanently delete this FAQ?')) return;
        try {
            await api.delete(`/faq/admin/${id}`);
            setFaqs(faqs.filter(f => f.id !== id));
        } catch (error) {
            console.error('Failed to delete FAQ:', error);
        }
    };

    return (
        <MainLayout>
            <div className="faq-management-container animate-fade-in mx-auto max-w-6xl p-6">
                {/* Breadcrumb */}
                <nav className="forum-breadcrumb">
                    <span className="crumb-home">Admin</span>
                    <ChevronRight size={14} />
                    <span>FAQ Management</span>
                </nav>

                <div className="forum-page-header">
                    <div>
                        <h1>FAQ Management</h1>
                        <p>Create, edit, and organize knowledge base entries for the entire organization.</p>
                    </div>
                    <button onClick={() => openModal()} className="btn-primary-action">
                        <Plus className="w-4 h-4" />
                        New FAQ
                    </button>
                </div>

                <div className="forum-search-bar">
                    <Search className="search-icon" size={16} />
                    <input
                        type="text"
                        placeholder="Search FAQs by title or content..."
                        value={searchQuery}
                        onChange={handleSearch}
                    />
                </div>

                {loading ? (
                    <div className="forum-spinner"><div className="spinner" /></div>
                ) : (
                    <div className="board-list">
                        {filteredFaqs.length > 0 ? (
                            filteredFaqs.map((faq, i) => {
                                return (
                                    <div key={faq.id}>
                                        <div className="board-row faq-mgmt-row" style={{ cursor: 'default' }}>
                                            {/* Status Icon */}
                                            <div
                                                className={`board-icon ${faq.is_published ? '' : 'draft-icon'}`}
                                                style={{ background: faq.is_published ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #94a3b8, #64748b)' }}
                                            >
                                                {faq.is_published ? <Eye size={18} /> : <EyeOff size={18} />}
                                            </div>

                                            {/* Content */}
                                            <div className="board-info">
                                                <div className="board-name-row">
                                                    <h3>{faq.title}</h3>
                                                    <button
                                                        onClick={() => togglePublish(faq.id)}
                                                        className={`badge ${faq.is_published ? 'open-badge' : 'archived'}`}
                                                        style={{ border: 'none', cursor: 'pointer' }}
                                                    >
                                                        {faq.is_published ? 'Published' : 'Draft'}
                                                    </button>
                                                </div>
                                                <p className="board-desc" style={{ whiteSpace: 'normal', overflow: 'visible', lineClamp: 'none', display: 'block', color: 'var(--f-text)', fontSize: '14px', marginTop: '4px' }}>
                                                    {faq.body}
                                                </p>
                                                <div className="board-meta" style={{ marginTop: '8px' }}>
                                                    <span>❤️ {faq.answers.reduce((acc, a) => acc + (a.like_count || 0), 0)} total likes</span>
                                                    <span>Updated {new Date(faq.updated_at).toLocaleDateString()}</span>
                                                </div>
                                            </div>

                                            {/* Actions */}
                                            <div className="board-right">
                                                <div className="board-actions" style={{ opacity: 1 }}>
                                                    <button className="icon-btn" title="Edit" onClick={() => openModal(faq)}>
                                                        <Pencil size={14} />
                                                    </button>
                                                    <button className="icon-btn danger" title="Delete" onClick={() => deleteFaq(faq.id)}>
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        {i < filteredFaqs.length - 1 && <div className="row-divider" />}
                                    </div>
                                )
                            })
                        ) : (
                            <div className="empty-boards">
                                <Search size={40} strokeWidth={1.5} />
                                <p>No FAQs found matching your criteria.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* FAQ Edit/Create Modal */}
                {isModalOpen && (
                    <div className="forum-modal-overlay" onClick={closeModal}>
                        <div className="forum-modal" style={{ width: 'min(700px, 95vw)', padding: '24px' }} onClick={e => e.stopPropagation()}>
                            <div className="flex justify-between items-center mb-4">
                                <h2>{editingFaq ? 'Edit FAQ Entry' : 'Create New FAQ'}</h2>
                                <button onClick={closeModal} className="icon-btn">
                                    <X size={18} />
                                </button>
                            </div>

                            <form id="faq-form" onSubmit={handleSave} className="flex flex-col gap-5">
                                <div>
                                    <label className="faq-form-label">Topic / Title</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.title}
                                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                                        className="forum-input"
                                        placeholder="E.g., How do I recover my password?"
                                    />
                                </div>

                                <div>
                                    <label className="faq-form-label">
                                        Context / Question Details <span style={{ color: 'var(--f-muted)', fontWeight: 'normal' }}>(Optional context)</span>
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={formData.body}
                                        onChange={e => setFormData({ ...formData, body: e.target.value })}
                                        className="forum-textarea"
                                        placeholder="Detailed version of the question..."
                                    />
                                </div>

                                <div>
                                    <label className="faq-form-label">Official Answer</label>
                                    <textarea
                                        rows={6}
                                        required
                                        value={formData.answer_content}
                                        onChange={e => setFormData({ ...formData, answer_content: e.target.value })}
                                        className="forum-textarea"
                                        placeholder="Provide the definitive answer here..."
                                    />
                                </div>

                                <div className="modal-footer" style={{ borderTop: '1px solid var(--f-border)', paddingTop: '16px' }}>
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="btn-ghost"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="btn-primary-action"
                                    >
                                        {saving ? 'Saving...' : 'Save FAQ'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
};

export default FaqManagement;
