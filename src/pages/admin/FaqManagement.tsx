import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import MainLayout from '../../components/layout/MainLayout';
import api from '../../services/api';
import { Pencil, Trash2, Eye, EyeOff, Plus, X, Search } from 'lucide-react';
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
    const { user } = useAuth();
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
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">FAQ Management</h1>
                        <p className="text-gray-500 mt-1 dark:text-gray-400">Create, edit, and organize knowledge base entries.</p>
                    </div>
                    <button onClick={() => openModal()} className="create-faq-btn">
                        <Plus className="w-5 h-5 mr-2" />
                        Create FAQ
                    </button>
                </div>

                <div className="faq-management-toolbar mb-6 flex gap-4">
                    <div className="search-bar flex-grow bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-2 flex items-center">
                        <Search className="w-5 h-5 text-gray-400 ml-2 mr-3" />
                        <input
                            type="text"
                            placeholder="Search FAQs by title or content..."
                            className="bg-transparent border-none outline-none w-full text-gray-700 dark:text-gray-200"
                            value={searchQuery}
                            onChange={handleSearch}
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="flex justify-center py-12">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
                    </div>
                ) : (
                    <div className="faq-table-wrapper rounded-xl shadow-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 overflow-hidden">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                            <thead className="bg-gray-50 dark:bg-gray-900/50">
                                <tr>
                                    <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                    <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Target Question (Title)</th>
                                    <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Views / Likes</th>
                                    <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                                    <th scope="col" className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                                {filteredFaqs.length > 0 ? (
                                    filteredFaqs.map((faq) => {
                                        const acceptedLikes = faq.answers.find(a => a.is_accepted)?.like_count || 0;
                                        return (
                                            <tr key={faq.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <button
                                                        onClick={() => togglePublish(faq.id)}
                                                        className={`status-badge ${faq.is_published ? 'published' : 'draft'}`}
                                                        title={faq.is_published ? "Click to Unpublish" : "Click to Publish"}
                                                    >
                                                        {faq.is_published ? (
                                                            <><Eye className="w-3 h-3 mr-1" /> Published</>
                                                        ) : (
                                                            <><EyeOff className="w-3 h-3 mr-1" /> Draft</>
                                                        )}
                                                    </button>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="text-sm font-medium text-gray-900 dark:text-white line-clamp-2" title={faq.title}>{faq.title}</div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                                    <div className="flex flex-col">
                                                        <span>👁️ {faq.view_count || 0}</span>
                                                        <span>❤️ {acceptedLikes}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                                    {new Date(faq.created_at).toLocaleDateString()}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                    <div className="flex justify-end gap-3">
                                                        <button onClick={() => openModal(faq)} className="text-indigo-600 hover:text-indigo-900 p-2 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors" title="Edit">
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button onClick={() => deleteFaq(faq.id)} className="text-red-600 hover:text-red-900 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors" title="Delete">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                                            No FAQs found matching your criteria.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* FAQ Edit/Create Modal */}
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
                            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                                <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                                    {editingFaq ? 'Edit FAQ Entry' : 'Create New FAQ'}
                                </h3>
                                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto flex-grow">
                                <form id="faq-form" onSubmit={handleSave} className="space-y-6">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Topic / Title
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.title}
                                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                                            className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none dark:text-white"
                                            placeholder="E.g., How do I recover my password?"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Context / Question Details <span className="text-gray-400 font-normal">(Optional context added by user)</span>
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={formData.body}
                                            onChange={e => setFormData({ ...formData, body: e.target.value })}
                                            className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none dark:text-white resize-none"
                                            placeholder="Detailed version of the question..."
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Official Answer
                                        </label>
                                        <textarea
                                            rows={6}
                                            required
                                            value={formData.answer_content}
                                            onChange={e => setFormData({ ...formData, answer_content: e.target.value })}
                                            className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none dark:text-white resize-none"
                                            placeholder="Provide the definitive answer here..."
                                        />
                                    </div>
                                </form>
                            </div>

                            <div className="px-6 py-4 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-5 py-2.5 rounded-xl font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700 transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    form="faq-form"
                                    disabled={saving}
                                    className={`px-5 py-2.5 rounded-xl font-medium text-white transition tracking-wide flex items-center justify-center min-w-[120px] ${saving
                                        ? 'bg-indigo-400 cursor-not-allowed'
                                        : 'bg-indigo-600 hover:bg-indigo-700 shadow-md hover:shadow-lg'
                                        }`}
                                >
                                    {saving ? 'Saving...' : 'Save FAQ'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
};

export default FaqManagement;
