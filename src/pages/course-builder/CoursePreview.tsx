
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layout/MainLayout';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { toast } from 'react-toastify';
import {
    FaArrowLeft, FaEdit, FaGraduationCap, FaVideo,
    FaVolumeUp, FaFileAlt, FaQuestionCircle, FaTrophy,
    FaCheckCircle, FaLayerGroup, FaUserFriends, FaBookOpen, FaPlay,
} from 'react-icons/fa';
import { useAuth } from '../../hooks/useAuth';

interface LessonData { id: number; title: string; type: string; is_mandatory: boolean; order_index: number; }
interface ModuleData { id: number; title: string; order_index: number; lessons: LessonData[]; }
interface CourseData {
    id: number; title: string; description: string; status: string;
    author_id: string; audience_tags: string[]; cover_image_url?: string | null;
    pass_percentage?: number; modules: ModuleData[];
}

const TYPE_META: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
    VIDEO: { icon: <FaVideo size={11} />, label: 'Video', color: 'text-blue-500' },
    AUDIO: { icon: <FaVolumeUp size={11} />, label: 'Audio', color: 'text-purple-500' },
    ARTICLE: { icon: <FaFileAlt size={11} />, label: 'Article', color: 'text-teal-500' },
    QUIZ: { icon: <FaQuestionCircle size={11} />, label: 'Quiz', color: 'text-amber-500' },
    EXAM: { icon: <FaTrophy size={11} />, label: 'Exam', color: 'text-red-500' },
};

const STATUS_STYLE: Record<string, string> = {
    PUBLISHED: 'bg-green-100 text-green-700',
    DRAFT: 'bg-amber-100 text-amber-700',
    ARCHIVED: 'bg-gray-100 text-gray-500',
};

const CoursePreview: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [course, setCourse] = useState<CourseData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get(`/courses/${id}`)
            .then(r => setCourse(r.data))
            .catch(() => { toast.error('Course not found.'); navigate('/manage/courses'); })
            .finally(() => setLoading(false));
    }, [id]);

    if (loading) {
        return (
            <MainLayout>
                <div className="flex items-center justify-center h-64">
                    <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                </div>
            </MainLayout>
        );
    }
    if (!course) return null;

    const totalLessons = course.modules.reduce((s, m) => s + m.lessons.length, 0);
    const examLesson = course.modules.flatMap(m => m.lessons).find(l => l.type === 'EXAM');
    const isMine = course.author_id === user?.id;
    const PRIVILEGED = ['HR', 'MENTOR', 'ADMIN', 'CEO'];
    const isPrivileged = PRIVILEGED.includes(user?.role ?? '');
    const canPlayPreview = isMine || isPrivileged;

    return (
        <MainLayout>
            {/* Back link */}
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-gray-400 hover:text-gray-700 font-semibold mb-6 transition-colors">
                <FaArrowLeft size={12} /> Back
            </button>

            {/* Header card */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden mb-6">
                {/* Cover banner */}
                <div
                    className="h-48 bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center relative"
                    style={course.cover_image_url ? { backgroundImage: `url(${course.cover_image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                >
                    {!course.cover_image_url && <FaGraduationCap size={80} className="text-white/20" />}
                    <span className={`absolute top-4 left-4 px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full ${STATUS_STYLE[course.status] ?? STATUS_STYLE.DRAFT}`}>
                        {course.status}
                    </span>
                </div>

                <div className="p-8">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div className="flex-1 min-w-0">
                            <h1 className="text-3xl font-black text-gray-900 mb-3">{course.title}</h1>
                            <p className="text-gray-500 leading-relaxed max-w-2xl">{course.description}</p>
                        </div>
                        <div className="flex gap-2 shrink-0 flex-wrap">
                            {canPlayPreview && (
                                <Button variant="primary" onClick={() => navigate(`/courses/${course.id}/learn`)}>
                                    <FaPlay className="mr-2" size={11} /> Preview Course
                                </Button>
                            )}
                            {isMine && (
                                <Button variant="outline" onClick={() => navigate(`/courses/${course.id}/edit`)}>
                                    <FaEdit className="mr-2" size={13} /> Edit
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="flex flex-wrap gap-6 mt-6 pt-6 border-t border-gray-100 text-sm font-semibold text-gray-500">
                        <span className="flex items-center gap-2"><FaLayerGroup className="text-indigo-400" /> {course.modules.length} modules</span>
                        <span className="flex items-center gap-2"><FaBookOpen className="text-blue-400" /> {totalLessons} lessons</span>
                        {examLesson && <span className="flex items-center gap-2"><FaTrophy className="text-red-400" /> Has final exam</span>}
                        {course.pass_percentage && <span className="flex items-center gap-2"><FaCheckCircle className="text-green-400" /> Pass: {course.pass_percentage}%</span>}
                        {(course.audience_tags?.length ?? 0) > 0 && (
                            <span className="flex items-center gap-2">
                                <FaUserFriends className="text-purple-400" />
                                {course.audience_tags.join(', ')}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Curriculum */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                <h2 className="text-xl font-black text-gray-900 mb-6">Course Curriculum</h2>
                {course.modules.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                        <FaLayerGroup size={40} className="mx-auto mb-3 opacity-20" />
                        <p>No modules yet.</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {course.modules.map((mod, mi) => (
                            <div key={mod.id}>
                                <div className="flex items-center gap-3 mb-3">
                                    <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 text-xs font-black flex items-center justify-center shrink-0">{mi + 1}</span>
                                    <h3 className="font-bold text-gray-800">{mod.title}</h3>
                                    <span className="text-xs text-gray-400 ml-auto">{mod.lessons.length} lessons</span>
                                </div>
                                <div className="ml-10 space-y-2">
                                    {mod.lessons.map(les => {
                                        const meta = TYPE_META[les.type] ?? TYPE_META.ARTICLE;
                                        return (
                                            <div key={les.id} className="flex items-center gap-3 px-4 py-2.5 bg-gray-50 rounded-xl">
                                                <span className={meta.color}>{meta.icon}</span>
                                                <span className="text-sm font-medium text-gray-700 flex-1">{les.title}</span>
                                                <span className={`text-[10px] font-bold uppercase tracking-widest ${meta.color}`}>{meta.label}</span>
                                                {les.is_mandatory && (
                                                    <span className="text-[10px] bg-red-100 text-red-600 font-bold px-2 py-0.5 rounded-full">Required</span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </MainLayout>
    );
};

export default CoursePreview;
