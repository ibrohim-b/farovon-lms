import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../common/Modal';
import Button from '../common/Button';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FaImage, FaTags, FaAlignLeft, FaGraduationCap } from 'react-icons/fa';

const AUDIENCE_PRESETS = ['INTERN', 'EMPLOYEE', 'MENTOR', 'HR', 'ONBOARDING', 'ALL'];

interface CreateCourseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreated?: () => void;
}

const CreateCourseModal: React.FC<CreateCourseModalProps> = ({ isOpen, onClose, onCreated }) => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({
        title: '',
        description: '',
        status: 'DRAFT',
        cover_image_url: '',
        audience_tags: [] as string[],
    });

    const toggleTag = (tag: string) => {
        setForm(f => ({
            ...f,
            audience_tags: f.audience_tags.includes(tag)
                ? f.audience_tags.filter(t => t !== tag)
                : [...f.audience_tags, tag],
        }));
    };

    const handleSubmit = async (e: React.FormEvent, action: 'save' | 'edit') => {
        e.preventDefault();
        if (!form.title.trim()) {
            toast.error('Course title is required.');
            return;
        }
        if (!form.description.trim()) {
            toast.error('Course description is required.');
            return;
        }

        setLoading(true);
        try {
            const res = await api.post('/courses', {
                title: form.title.trim(),
                description: form.description.trim(),
                status: form.status,
                cover_image_url: form.cover_image_url.trim() || null,
                audience_tags: form.audience_tags,
            });

            toast.success('Course created successfully!');
            onClose();
            setForm({ title: '', description: '', status: 'DRAFT', cover_image_url: '', audience_tags: [] });

            if (action === 'edit') {
                navigate(`/courses/${res.data.id}/edit`);
            } else {
                onCreated?.();
            }
        } catch (err: any) {
            toast.error(err.response?.data?.detail || 'Failed to create course.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Create New Course" size="lg">
            <form className="space-y-6">
                {/* Cover Image Preview Banner */}
                <div
                    className="relative w-full h-36 rounded-xl overflow-hidden bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center"
                    style={form.cover_image_url ? { backgroundImage: `url(${form.cover_image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                >
                    {!form.cover_image_url && (
                        <div className="flex flex-col items-center text-white/70">
                            <FaGraduationCap size={40} />
                            <p className="text-sm mt-2 font-medium">Course Cover</p>
                        </div>
                    )}
                    <div className="absolute inset-0 bg-black/20" />
                </div>

                {/* Title */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                        Course Title <span className="text-red-500">*</span>
                    </label>
                    <input
                        type="text"
                        placeholder="e.g. General Onboarding Program"
                        className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        value={form.title}
                        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                        autoFocus
                        maxLength={100}
                    />
                    <p className="text-xs text-gray-400 mt-1 text-right">{form.title.length}/100</p>
                </div>

                {/* Description */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                        <FaAlignLeft className="inline mr-1.5 text-gray-400" />
                        Description <span className="text-red-500">*</span>
                    </label>
                    <textarea
                        placeholder="Briefly describe what learners will gain from this course..."
                        rows={3}
                        className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                        value={form.description}
                        onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                        maxLength={500}
                    />
                    <p className="text-xs text-gray-400 mt-1 text-right">{form.description.length}/500</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    {/* Status */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Initial Status</label>
                        <select
                            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
                            value={form.status}
                            onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                        >
                            <option value="DRAFT">📝 Draft</option>
                            <option value="PUBLISHED">🌍 Published</option>
                        </select>
                    </div>

                    {/* Cover Image URL */}
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                            <FaImage className="inline mr-1.5 text-gray-400" />
                            Cover Image URL
                        </label>
                        <input
                            type="url"
                            placeholder="https://images.unsplash.com/..."
                            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            value={form.cover_image_url}
                            onChange={e => setForm(f => ({ ...f, cover_image_url: e.target.value }))}
                        />
                    </div>
                </div>

                {/* Audience Tags */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                        <FaTags className="inline mr-1.5 text-gray-400" />
                        Target Audience
                        <span className="ml-2 text-xs font-normal text-gray-400">
                            (used for auto-enrollment on new user login)
                        </span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                        {AUDIENCE_PRESETS.map(tag => (
                            <button
                                key={tag}
                                type="button"
                                onClick={() => toggleTag(tag)}
                                className={`px-3 py-1.5 rounded-full text-sm font-medium border-2 transition-all ${form.audience_tags.includes(tag)
                                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                                        : 'bg-white border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-600'
                                    }`}
                            >
                                {tag}
                            </button>
                        ))}
                    </div>
                    {form.audience_tags.length > 0 && (
                        <p className="text-xs text-blue-600 mt-2">
                            ✓ Tagged for: {form.audience_tags.join(', ')}
                        </p>
                    )}
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={e => handleSubmit(e as any, 'save')}
                        isLoading={loading}
                    >
                        Create & Save
                    </Button>
                    <Button
                        type="button"
                        variant="primary"
                        onClick={e => handleSubmit(e as any, 'edit')}
                        isLoading={loading}
                    >
                        Create & Edit Content →
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default CreateCourseModal;
