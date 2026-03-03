import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'react-toastify';
import { FaBookOpen, FaGraduationCap, FaLock, FaUserFriends, FaEdit, FaLayerGroup, FaCheckCircle, FaExclamationTriangle, FaClock } from 'react-icons/fa';

interface Module { id: number; lessons: any[]; }
interface Enrollment {
    progress: number;
    completed_lessons: number[];
    attempted_lessons: number[];
    is_mandatory: boolean;
    deadline?: string | null;
    missed_deadline?: boolean;
}

interface Course {
    id: number;
    title: string;
    description: string;
    status: string;
    author_id: string;
    audience_tags: string[];
    cover_image_url?: string | null;
    pass_percentage?: number;
    modules?: Module[];
    current_user_enrollment?: Enrollment | null;
}

const STATUS_COLORS: Record<string, string> = {
    PUBLISHED: 'bg-green-100 text-green-700',
    DRAFT: 'bg-amber-100 text-amber-700',
    ARCHIVED: 'bg-gray-100 text-gray-500',
};

const CoursesList: React.FC = () => {
    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);
    const [enrolling, setEnrolling] = useState<number | null>(null);
    const { user } = useAuth();
    const navigate = useNavigate();

    const isStaff = !['EMPLOYEE', 'INTERN'].includes(user?.role ?? '');

    // Mandatory gate: true when user has incomplete mandatory enrollments
    const hasPendingMandatory = courses.some(
        c => c.current_user_enrollment?.is_mandatory && (c.current_user_enrollment?.progress ?? 0) < 100
    );
    const isGated = !isStaff && hasPendingMandatory;
    const pendingMandatoryCount = courses.filter(
        c => c.current_user_enrollment?.is_mandatory && (c.current_user_enrollment?.progress ?? 0) < 100
    ).length;

    useEffect(() => { fetchCourses(); }, []);

    const fetchCourses = async () => {
        try {
            const res = await api.get('/courses');
            setCourses(res.data);
        } catch {
            toast.error('Failed to load courses.');
        } finally {
            setLoading(false);
        }
    };

    const handleEnroll = async (course: Course) => {
        setEnrolling(course.id);
        try {
            await api.post(`/courses/${course.id}/enroll`);
            toast.success(`Enrolled in "${course.title}"!`);
            navigate(`/courses/${course.id}/learn`);
        } catch (e: any) {
            toast.error(e.response?.data?.detail || 'Enrollment failed.');
            setEnrolling(null);
        }
    };

    const totalLessons = (course: Course) =>
        course.modules?.reduce((sum, m) => sum + (m.lessons?.length ?? 0), 0) ?? 0;

    const formatDeadline = (deadline: string) => {
        const d = new Date(deadline);
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    if (loading) {
        return (
            <MainLayout>
                <div className="flex items-center justify-center h-64">
                    <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                </div>
            </MainLayout>
        );
    }

    return (
        <MainLayout>
            {/* Header */}
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Course Library</h1>
                    <p className="text-gray-500 mt-1 text-sm">Browse and enroll in available training programs.</p>
                </div>
                {isStaff && (
                    <Button variant="primary" onClick={() => navigate('/manage/courses')} className="shadow-lg shadow-blue-100 shrink-0">
                        Manage Courses →
                    </Button>
                )}
            </div>

            {/* Mandatory gate banner */}
            {isGated && (
                <div className="mb-6 flex items-start gap-4 bg-amber-50 border border-amber-200 rounded-2xl px-6 py-4">
                    <span className="text-2xl mt-0.5">🔒</span>
                    <div className="flex-1">
                        <p className="font-bold text-amber-800">Complete your mandatory courses first</p>
                        <p className="text-amber-700 text-sm mt-0.5">
                            Optional courses will unlock once you finish all required training.
                            You have <strong>{pendingMandatoryCount}</strong> mandatory course{pendingMandatoryCount !== 1 ? 's' : ''} remaining.
                        </p>
                    </div>
                </div>
            )}

            {courses.length === 0 ? (
                <div className="text-center py-24 text-gray-400">
                    <FaGraduationCap size={64} className="mx-auto mb-4 opacity-20" />
                    <p className="text-lg font-medium">No courses available yet.</p>
                    {isStaff && <p className="text-sm mt-2">Create the first course in <button onClick={() => navigate('/manage/courses')} className="text-indigo-500 font-semibold underline">Course Management</button>.</p>}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {courses.map(course => {
                        const enrolled = !!course.current_user_enrollment;
                        const progress = course.current_user_enrollment?.progress ?? 0;
                        const lessons = totalLessons(course);
                        const modules = course.modules?.length ?? 0;
                        const mandatory = course.current_user_enrollment?.is_mandatory;
                        const deadline = course.current_user_enrollment?.deadline;
                        const missedDeadline = course.current_user_enrollment?.missed_deadline;
                        const isLockedOptional = isGated && !mandatory;
                        const isMine = course.author_id === user?.id;

                        return (
                            <Card
                                key={course.id}
                                hoverable={!isLockedOptional}
                                className={`flex flex-col overflow-hidden p-0 transition-all duration-300 ${isLockedOptional ? 'opacity-60 grayscale-[0.8] cursor-not-allowed' : ''}`}
                            >
                                {/* Thumbnail */}
                                <div
                                    className="h-44 relative flex items-center justify-center bg-gradient-to-br from-indigo-500 to-blue-600 overflow-hidden"
                                    style={course.cover_image_url ? {
                                        backgroundImage: `url(${course.cover_image_url})`,
                                        backgroundSize: 'cover', backgroundPosition: 'center'
                                    } : {}}
                                >
                                    {!course.cover_image_url && (
                                        <FaGraduationCap size={56} className="text-white/30" />
                                    )}
                                    {/* Status badge */}
                                    <span className={`absolute top-3 left-3 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-full ${STATUS_COLORS[course.status] ?? STATUS_COLORS.DRAFT}`}>
                                        {course.status}
                                    </span>
                                    {mandatory && (
                                        <span className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-full bg-red-500 text-white">
                                            <FaLock size={9} /> Required
                                        </span>
                                    )}
                                    {progress === 100 && (
                                        <div className="absolute inset-0 bg-green-600/10 flex items-center justify-center backdrop-blur-[1px]">
                                            <div className="bg-green-500 text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-xl scale-110 border-2 border-white/50">
                                                <FaCheckCircle /> <span className="text-xs font-black uppercase tracking-widest">Completed</span>
                                            </div>
                                        </div>
                                    )}
                                    {/* Progress overlay */}
                                    {enrolled && (
                                        <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/20">
                                            <div className="h-full bg-green-400 transition-all duration-700" style={{ width: `${progress}%` }} />
                                        </div>
                                    )}
                                </div>

                                {/* Card body */}
                                <div className="flex flex-col flex-1 p-5">
                                    <h3 className="font-bold text-gray-900 text-lg leading-snug mb-2 line-clamp-2">
                                        {course.title}
                                    </h3>
                                    <p className="text-sm text-gray-500 line-clamp-2 flex-1 mb-3">{course.description}</p>

                                    {/* Deadline badge */}
                                    {deadline && (
                                        <div className={`flex items-center gap-1.5 text-xs font-semibold mb-3 ${missedDeadline ? 'text-red-600' : 'text-amber-600'}`}>
                                            {missedDeadline
                                                ? <><FaExclamationTriangle size={10} /> Missed deadline · {formatDeadline(deadline)}</>
                                                : <><FaClock size={10} /> Due: {formatDeadline(deadline)}</>
                                            }
                                        </div>
                                    )}

                                    {/* Stats row */}
                                    <div className="flex items-center gap-4 text-xs font-semibold text-gray-400 mb-4">
                                        <span className="flex items-center gap-1.5">
                                            <FaLayerGroup size={11} /> {modules} {modules === 1 ? 'module' : 'modules'}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <FaBookOpen size={11} /> {lessons} {lessons === 1 ? 'lesson' : 'lessons'}
                                        </span>
                                        {enrolled && (
                                            <span className="ml-auto font-bold text-indigo-500">{progress}% done</span>
                                        )}
                                    </div>

                                    {/* Audience tags */}
                                    {(course.audience_tags?.length ?? 0) > 0 && (
                                        <div className="flex flex-wrap gap-1 mb-4">
                                            {course.audience_tags.slice(0, 3).map(t => (
                                                <span key={t} className="px-2 py-0.5 bg-gray-100 text-gray-500 rounded text-[11px] font-semibold">{t}</span>
                                            ))}
                                        </div>
                                    )}

                                    {/* Action */}
                                    {enrolled ? (
                                        isGated && !mandatory ? (
                                            // Already enrolled in optional course but mandatory ones are pending
                                            <div title="Complete your mandatory courses first to unlock optional ones.">
                                                <Button variant="ghost" fullWidth disabled>
                                                    <FaLock className="mr-1.5" size={11} /> Locked until mandatory done
                                                </Button>
                                            </div>
                                        ) : (
                                            <Button variant="primary" fullWidth onClick={() => navigate(`/courses/${course.id}/learn`)}>
                                                {progress === 100 ? '✓ Review Course' : 'Continue Learning →'}
                                            </Button>
                                        )
                                    ) : isStaff ? (
                                        <div className="flex gap-2">
                                            {isMine && (
                                                <Button variant="outline" fullWidth onClick={() => navigate(`/courses/${course.id}/edit`)}>
                                                    <FaEdit className="mr-1.5" size={12} /> Edit
                                                </Button>
                                            )}
                                            <Button variant="outline" fullWidth onClick={() => navigate(`/courses/${course.id}/preview`)}>
                                                <FaUserFriends className="mr-1.5" size={12} /> Preview
                                            </Button>
                                        </div>
                                    ) : isGated && !mandatory ? (
                                        <div title="Complete your mandatory courses first to unlock optional ones.">
                                            <Button variant="ghost" fullWidth disabled>
                                                <FaLock className="mr-1.5" size={11} /> Locked
                                            </Button>
                                        </div>
                                    ) : (
                                        <Button
                                            variant="outline"
                                            fullWidth
                                            onClick={() => handleEnroll(course)}
                                            disabled={enrolling === course.id}
                                        >
                                            {enrolling === course.id ? 'Enrolling...' : 'Enroll Now →'}
                                        </Button>
                                    )}
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}
        </MainLayout>
    );
};

export default CoursesList;
