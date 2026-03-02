import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import CreateCourseModal from '../../components/features/CreateCourseModal';
import AssignCourseModal from '../../components/features/AssignCourseModal';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';
import { toast } from 'react-toastify';
import {
    FaEdit, FaCopy, FaTrash, FaPlus, FaUserFriends,
    FaGraduationCap, FaFilter, FaSearch, FaEye
} from 'react-icons/fa';

interface Course {
    id: number;
    title: string;
    description: string;
    audience_tags: string[];
    status: string;
    author_id: string;
    cover_image_url?: string | null;
    modules?: any[];
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
    DRAFT: { label: 'Draft', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
    PUBLISHED: { label: 'Published', color: 'text-green-700', bg: 'bg-green-50 border-green-200' },
    ARCHIVED: { label: 'Archived', color: 'text-gray-500', bg: 'bg-gray-50 border-gray-200' },
};

const CourseManagement: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'ALL' | 'MINE'>('MINE');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED'>('ALL');
    const [search, setSearch] = useState('');

    const [createOpen, setCreateOpen] = useState(false);
    const [assignTarget, setAssignTarget] = useState<{ id: number; title: string } | null>(null);

    const fetchCourses = async () => {
        try {
            setLoading(true);
            const res = await api.get('/courses');
            setCourses(res.data);
        } catch (e) {
            toast.error('Failed to load courses.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCourses();
    }, []);

    const handleDuplicate = async (id: number, title: string) => {
        try {
            await api.post(`/courses/${id}/duplicate`);
            toast.success(`"${title}" duplicated as draft.`);
            fetchCourses();
        } catch (e) {
            toast.error('Failed to duplicate course.');
        }
    };

    const handleDelete = async (id: number, title: string) => {
        if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
        try {
            await api.delete(`/courses/${id}`);
            toast.success('Course deleted.');
            fetchCourses();
        } catch (e: any) {
            toast.error(e.response?.data?.detail || 'Failed to delete course.');
        }
    };

    const filteredCourses = courses.filter(c => {
        if (filter === 'MINE' && c.author_id !== user?.id) return false;
        if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
        if (search) {
            const q = search.toLowerCase();
            if (!c.title.toLowerCase().includes(q) && !c.description.toLowerCase().includes(q)) return false;
        }
        return true;
    });

    const myCoursesCount = courses.filter(c => c.author_id === user?.id).length;
    const publishedCount = courses.filter(c => c.status === 'PUBLISHED').length;
    const draftCount = courses.filter(c => c.status === 'DRAFT').length;

    return (
        <MainLayout>
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Course Management</h1>
                    <p className="text-gray-500 mt-1">Create, edit, and manage your training programs.</p>
                </div>
                <Button
                    variant="primary"
                    onClick={() => setCreateOpen(true)}
                    className="shrink-0 shadow-lg shadow-blue-200"
                    id="btn-create-course"
                >
                    <FaPlus className="mr-2" /> New Course
                </Button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-4 mb-6">
                {[
                    { label: 'My Courses', value: myCoursesCount, icon: <FaGraduationCap />, color: 'text-blue-600 bg-blue-100' },
                    { label: 'Published', value: publishedCount, icon: <FaEye />, color: 'text-green-600 bg-green-100' },
                    { label: 'Drafts', value: draftCount, icon: <FaEdit />, color: 'text-amber-600 bg-amber-100' },
                ].map(stat => (
                    <Card key={stat.label} className="p-4 flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${stat.color}`}>
                            {stat.icon}
                        </div>
                        <div>
                            <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
                            <div className="text-xs text-gray-500">{stat.label}</div>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Filters Bar */}
            <Card className="p-4 mb-4">
                <div className="flex flex-wrap items-center gap-3">
                    {/* Ownership Filter */}
                    <div className="flex bg-gray-100 rounded-lg p-1">
                        {(['MINE', 'ALL'] as const).map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all ${filter === f ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                                    }`}
                            >
                                {f === 'MINE' ? 'My Courses' : 'All Courses'}
                            </button>
                        ))}
                    </div>

                    {/* Status Filter */}
                    <div className="flex items-center gap-1.5">
                        <FaFilter size={12} className="text-gray-400" />
                        {(['ALL', 'PUBLISHED', 'DRAFT'] as const).map(s => (
                            <button
                                key={s}
                                onClick={() => setStatusFilter(s)}
                                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${statusFilter === s
                                    ? s === 'PUBLISHED' ? 'bg-green-500 border-green-500 text-white'
                                        : s === 'DRAFT' ? 'bg-amber-500 border-amber-500 text-white'
                                            : 'bg-gray-800 border-gray-800 text-white'
                                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                    }`}
                            >
                                {s === 'ALL' ? 'All' : STATUS_CONFIG[s]?.label}
                            </button>
                        ))}
                    </div>

                    {/* Search */}
                    <div className="relative flex-1 min-w-48">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                        <input
                            type="text"
                            placeholder="Search courses..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>
            </Card>

            {/* Course Table */}
            <Card className="overflow-hidden">
                {loading ? (
                    <div className="p-16 text-center">
                        <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
                        <p className="text-gray-500 text-sm">Loading courses...</p>
                    </div>
                ) : filteredCourses.length === 0 ? (
                    <div className="p-16 text-center">
                        <FaGraduationCap size={48} className="mx-auto text-gray-200 mb-4" />
                        <h3 className="text-gray-500 font-medium mb-2">
                            {search ? 'No courses match your search' : 'No courses found'}
                        </h3>
                        <p className="text-sm text-gray-400 mb-6">
                            {filter === 'MINE' && !search ? "You haven't created any courses yet." : 'Try adjusting your filters.'}
                        </p>
                        {filter === 'MINE' && !search && (
                            <Button variant="primary" onClick={() => setCreateOpen(true)}>
                                <FaPlus className="mr-2" /> Create Your First Course
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Course</th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Audience</th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Modules</th>
                                    <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredCourses.map(course => {
                                    const statusCfg = STATUS_CONFIG[course.status] || STATUS_CONFIG.DRAFT;
                                    return (
                                        <tr key={course.id} className="hover:bg-gray-50/80 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    {/* Thumbnail */}
                                                    <div
                                                        className="w-12 h-12 rounded-xl shrink-0 overflow-hidden bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center"
                                                        style={course.cover_image_url ? {
                                                            backgroundImage: `url(${course.cover_image_url})`,
                                                            backgroundSize: 'cover',
                                                            backgroundPosition: 'center'
                                                        } : {}}
                                                    >
                                                        {!course.cover_image_url && <FaGraduationCap size={20} className="text-white/80" />}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-gray-900">{course.title}</p>
                                                        <p className="text-xs text-gray-400 mt-0.5 line-clamp-1 max-w-xs">{course.description}</p>
                                                        {course.author_id === user?.id && (
                                                            <span className="text-xs text-blue-500 font-medium">Your course</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusCfg.bg} ${statusCfg.color}`}>
                                                    {statusCfg.label}
                                                </span>
                                            </td>

                                            <td className="px-6 py-4">
                                                {course.audience_tags.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {course.audience_tags.slice(0, 3).map(tag => (
                                                            <span key={tag} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs font-medium">
                                                                {tag}
                                                            </span>
                                                        ))}
                                                        {course.audience_tags.length > 3 && (
                                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-400 rounded text-xs">
                                                                +{course.audience_tags.length - 3}
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-400">All users</span>
                                                )}
                                            </td>

                                            <td className="px-6 py-4">
                                                <span className="text-sm font-medium text-gray-700">
                                                    {course.modules?.length ?? 0}
                                                    <span className="text-gray-400 font-normal"> modules</span>
                                                </span>
                                            </td>

                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                                                    {/* Assign */}
                                                    <button
                                                        onClick={() => setAssignTarget({ id: course.id, title: course.title })}
                                                        title="Assign to users"
                                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors"
                                                    >
                                                        <FaUserFriends size={12} /> Assign
                                                    </button>
                                                    {/* Edit */}
                                                    <button
                                                        onClick={() => navigate(`/courses/${course.id}/edit`)}
                                                        title="Edit course"
                                                        className="p-2 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
                                                    >
                                                        <FaEdit size={15} />
                                                    </button>
                                                    {/* Duplicate */}
                                                    <button
                                                        onClick={() => handleDuplicate(course.id, course.title)}
                                                        title="Duplicate"
                                                        className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                                                    >
                                                        <FaCopy size={15} />
                                                    </button>
                                                    {/* Delete */}
                                                    <button
                                                        onClick={() => handleDelete(course.id, course.title)}
                                                        title="Delete"
                                                        className="p-2 rounded-lg text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                                                    >
                                                        <FaTrash size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {/* Modals */}
            <CreateCourseModal
                isOpen={createOpen}
                onClose={() => setCreateOpen(false)}
                onCreated={fetchCourses}
            />

            {assignTarget && (
                <AssignCourseModal
                    isOpen={!!assignTarget}
                    onClose={() => setAssignTarget(null)}
                    courseId={assignTarget.id}
                    courseTitle={assignTarget.title}
                />
            )}
        </MainLayout>
    );
};

export default CourseManagement;
