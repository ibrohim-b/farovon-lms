import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { useAuth } from '../../hooks/useAuth';
import { CommentsSection } from '../../components/features/CommentsSection';
import {
    FaArrowLeft, FaCheckCircle, FaLock, FaVideo,
    FaVolumeUp, FaFileAlt, FaQuestionCircle, FaTrophy,
    FaPlayCircle, FaCheck, FaTimes, FaCircle,
    FaMedal, FaChevronDown, FaChevronRight, FaTimesCircle, FaClock, FaExclamationTriangle
} from 'react-icons/fa';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Question {
    id: string;
    question: string;
    options: string[];
    correct: number;
}

interface LessonData {
    id: number;
    title: string;
    type: string; // VIDEO | AUDIO | ARTICLE | QUIZ | EXAM
    is_mandatory: boolean;
    content_data: {
        url?: string;
        text?: string;
        questions?: Question[];
        pass_percentage?: number;
    };
}

interface ModuleData {
    id: number;
    title: string;
    lessons: LessonData[];
}

interface Enrollment {
    progress: number;
    completed_lessons: number[];
    attempted_lessons: number[];
    is_mandatory: boolean;
    deadline?: string | null;
    missed_deadline?: boolean;
}

interface CourseData {
    id: number;
    title: string;
    description: string;
    pass_percentage: number;
    author_id: string;
    modules: ModuleData[];
    current_user_enrollment: Enrollment | null;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

const TYPE_META: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
    VIDEO: { icon: <FaVideo size={11} />, label: 'Video', color: 'text-blue-500' },
    AUDIO: { icon: <FaVolumeUp size={11} />, label: 'Audio', color: 'text-purple-500' },
    ARTICLE: { icon: <FaFileAlt size={11} />, label: 'Article', color: 'text-teal-500' },
    QUIZ: { icon: <FaQuestionCircle size={11} />, label: 'Quiz', color: 'text-amber-500' },
    EXAM: { icon: <FaTrophy size={11} />, label: 'Exam', color: 'text-red-500' },
};

function getEmbedUrl(url?: string): string | null {
    if (!url) return null;
    const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (yt) return `https://www.youtube.com/embed/${yt[1]}?autoplay=0`;
    const gd = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (gd) return `https://drive.google.com/file/d/${gd[1]}/preview`;
    return url;
}

/** Renders simple markdown-like text: #/##/### headings, **bold**, - bullets */
function ArticleRenderer({ text }: { text: string }) {
    if (!text) return <p className="text-gray-400 italic">No content yet.</p>;
    return (
        <div className="space-y-3">
            {text.split('\n').map((line, i) => {
                if (line.startsWith('### ')) return <h3 key={i} className="text-lg font-bold text-gray-900 mt-5">{line.slice(4)}</h3>;
                if (line.startsWith('## ')) return <h2 key={i} className="text-xl font-bold text-gray-900 mt-6">{line.slice(3)}</h2>;
                if (line.startsWith('# ')) return <h1 key={i} className="text-2xl font-extrabold text-gray-900 mt-2 mb-4">{line.slice(2)}</h1>;
                if (line.startsWith('- ')) return <li key={i} className="ml-5 list-disc text-gray-700">{renderInline(line.slice(2))}</li>;
                if (line.trim() === '') return <div key={i} className="h-2" />;
                return <p key={i} className="text-gray-700 leading-relaxed">{renderInline(line)}</p>;
            })}
        </div>
    );
}

function renderInline(text: string): React.ReactNode {
    // Handle **bold**
    const parts = text.split(/\*\*(.+?)\*\*/g);
    return parts.map((p, i) => i % 2 === 1 ? <strong key={i}>{p}</strong> : p);
}

// ─── Main Component ────────────────────────────────────────────────────────────

const CoursePlayer: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();

    const PREVIEW_ROLES = ['HR', 'MENTOR', 'ADMIN', 'CEO'];
    const canPreview = PREVIEW_ROLES.includes(user?.role ?? '');

    const [course, setCourse] = useState<CourseData | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeLesson, setActiveLesson] = useState<LessonData | null>(null);
    const [expandedModules, setExpandedModules] = useState<Set<number>>(new Set());
    const [courseComplete, setCourseComplete] = useState(false);
    const [isPreviewMode, setIsPreviewMode] = useState(false);

    // Quiz / exam state — reset when switching lessons
    const [answers, setAnswers] = useState<Record<string, number>>({});
    const [submitted, setSubmitted] = useState(false);
    const [score, setScore] = useState(0);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => { loadCourse(); }, [id]);

    // Reset quiz state whenever the active lesson changes
    useEffect(() => {
        setAnswers({});
        setSubmitted(false);
        setScore(0);
    }, [activeLesson?.id]);

    const loadCourse = async () => {
        try {
            const res = await api.get(`/courses/${id}`);
            const c: CourseData = res.data;

            if (!c.current_user_enrollment) {
                // Allow preview for privileged roles OR the course author
                const isAuthor = c.author_id === user?.id;
                if (canPreview || isAuthor) {
                    c.current_user_enrollment = { progress: 0, completed_lessons: [], attempted_lessons: [], is_mandatory: false };
                    setIsPreviewMode(true);
                } else {
                    toast.error('You are not enrolled in this course.');
                    navigate('/courses');
                    return;
                }
            }

            setCourse(c);
            setExpandedModules(new Set((c.modules ?? []).map(m => m.id)));

            const flat = (c.modules ?? []).flatMap(m => m.lessons ?? []);
            const completed = c.current_user_enrollment?.completed_lessons ?? [];
            if (flat.length > 0 && !isPreviewMode && completed.length === flat.length) {
                setCourseComplete(true);
                setActiveLesson(flat[flat.length - 1]);
            } else {
                setActiveLesson(flat[0] ?? null);
            }
        } catch (err: any) {
            const msg = err?.response?.data?.detail || 'Failed to load course.';
            toast.error(msg);
            navigate('/courses');
        } finally {
            setLoading(false);
        }
    };

    const enrollment = course?.current_user_enrollment;

    const isCompleted = useCallback((lessonId: number) =>
        enrollment?.completed_lessons?.includes(lessonId) ?? false,
        [enrollment]);

    /**
     * A lesson is locked if ANY preceding lesson in flat order
     * has not been completed yet EXCEPT for EXAMs which merely
     * require an attempt to unlock the NEXT lesson.
     */
    const isLocked = useCallback((lesson: LessonData) => {
        if (!course || !enrollment) return false;
        const flat = course.modules.flatMap(m => m.lessons);
        const idx = flat.findIndex(l => l.id === lesson.id);
        if (idx <= 0) return false;

        // Every lesson before this one must be either completed or (if EXAM) attempted
        return flat.slice(0, idx).some(l => {
            const done = isCompleted(l.id);
            const attempted = enrollment.attempted_lessons?.includes(l.id);
            return !done && !attempted;
        });
    }, [course, enrollment, isCompleted]);

    const handleMarkComplete = async (shouldNavigate = true) => {
        if (!activeLesson || !course || submitting) return;
        setSubmitting(true);
        try {
            const res = await api.post(`/courses/${course.id}/lessons/${activeLesson.id}/complete`);
            const { progress, completed_lessons, points_awarded, new_badges } = res.data;

            if (points_awarded > 0) {
                toast.success(`+${points_awarded} Points Earned! ⭐`, {
                    position: "top-center",
                    autoClose: 2000,
                    className: 'bg-violet-600 text-white font-bold rounded-xl shadow-lg border-2 border-violet-400'
                });
            }

            if (new_badges && new_badges.length > 0) {
                new_badges.forEach(() => {
                    toast.success(`NEW BADGE UNLOCKED! 🏆 +200 Pts`, {
                        position: "top-center",
                        autoClose: 5000,
                        className: 'bg-gradient-to-r from-amber-500 to-yellow-600 text-white font-black rounded-2xl shadow-2xl border-2 border-amber-200 py-4 scale-110 mb-4'
                    });
                });
            }

            setCourse(prev => {
                if (!prev?.current_user_enrollment) return prev;
                return { ...prev, current_user_enrollment: { ...prev.current_user_enrollment, progress, completed_lessons } };
            });

            const flat = course.modules.flatMap(m => m.lessons);
            const isLast = flat[flat.length - 1]?.id === activeLesson.id;

            if (progress === 100 || (isLast && completed_lessons.includes(activeLesson.id))) {
                toast.success('🎉 Course completed! Congratulations!');
                setCourseComplete(true);
            } else if (shouldNavigate) {
                const currentIdx = flat.findIndex(l => l.id === activeLesson.id);
                if (currentIdx < flat.length - 1) {
                    setActiveLesson(flat[currentIdx + 1]);
                }
            }
        } catch (e: any) {
            toast.error(e.response?.data?.detail || 'Failed to save progress.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmitQuiz = () => {
        if (!activeLesson?.content_data.questions) return;
        const qs = activeLesson.content_data.questions;
        if (Object.keys(answers).length < qs.length) {
            toast.warning('Please answer all questions before submitting.');
            return;
        }
        const correct = qs.filter(q => answers[q.id] === q.correct).length;
        const pct = Math.round((correct / qs.length) * 100);
        setScore(pct);
        setSubmitted(true);

        if (activeLesson.type === 'EXAM') {
            const required = activeLesson.content_data.pass_percentage ?? course?.pass_percentage ?? 80;
            const passed = pct >= required;

            // Record attempt in background
            api.post(`/courses/${course?.id}/lessons/${activeLesson.id}/quiz-attempt`, null, {
                params: { score: pct, passed }
            }).then((res) => {
                if (res.data.points_awarded > 0) {
                    toast.success(`+${res.data.points_awarded} Points for Passing! 🎯`, {
                        position: "top-center",
                        autoClose: 2500,
                        className: 'bg-blue-600 text-white font-bold rounded-xl shadow-lg border-2 border-blue-400'
                    });
                }
                if (res.data.new_badges && res.data.new_badges.length > 0) {
                    res.data.new_badges.forEach(() => {
                        toast.success(`NEW BADGE UNLOCKED! 🏆 +200 Pts`, {
                            position: "top-center",
                            autoClose: 5000,
                            className: 'bg-gradient-to-r from-amber-500 to-yellow-600 text-white font-black rounded-2xl shadow-2xl border-2 border-amber-200 py-4 scale-110'
                        });
                    });
                }
                // Update local attempted_lessons
                setCourse(prev => {
                    if (!prev?.current_user_enrollment) return prev;
                    const att = prev.current_user_enrollment.attempted_lessons ?? [];
                    if (!att.includes(activeLesson.id)) {
                        return { ...prev, current_user_enrollment: { ...prev.current_user_enrollment, attempted_lessons: [...att, activeLesson.id] } };
                    }
                    return prev;
                });
            }).catch(() => { });

            if (passed) {
                toast.success(`Passed with ${pct}%! 🎉`);
                // EXAM passed: mark lesson as fully complete
                handleMarkComplete(false);
            } else {
                toast.error(`${pct}% — you did not reach the passing score of ${required}%. You can still proceed or retry.`);
                // Note: we DON'T call handleMarkComplete here, so status icon stays RED/FAILED
            }
        } else {
            // QUIZ: auto-pass on submission
            api.post(`/courses/${course?.id}/lessons/${activeLesson.id}/quiz-attempt`, null, {
                params: { score: pct, passed: true }
            }).then((res) => {
                if (res.data.points_awarded > 0) {
                    toast.success(`+${res.data.points_awarded} Points for Quiz! 🎯`, {
                        position: "top-center",
                        autoClose: 2000,
                        className: 'bg-amber-500 text-white font-bold rounded-xl shadow-lg border-2 border-amber-300'
                    });
                }
                if (res.data.new_badges && res.data.new_badges.length > 0) {
                    res.data.new_badges.forEach(() => {
                        toast.success(`NEW BADGE UNLOCKED! 🏆 +200 Pts`, {
                            position: "top-center",
                            autoClose: 5000,
                            className: 'bg-gradient-to-r from-amber-500 to-yellow-600 text-white font-black rounded-2xl shadow-2xl border-2 border-amber-200 py-4 scale-110'
                        });
                    });
                }
            }).catch(() => { });
            handleMarkComplete(false);
        }
    };

    const toggleModule = (modId: number) => {
        setExpandedModules(prev => {
            const n = new Set(prev);
            n.has(modId) ? n.delete(modId) : n.add(modId);
            return n;
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }
    if (!course) return null;

    const flat = course.modules.flatMap(m => m.lessons);
    const progress = enrollment?.progress ?? 0;

    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>

            {/* ── LEFT SIDEBAR ─────────────────────────────────────────────── */}
            <aside className="w-72 bg-white border-r border-gray-200 flex flex-col shrink-0 overflow-hidden">

                {/* Top: back + course title + progress */}
                <div className="px-5 pt-5 pb-4 border-b border-gray-100">
                    <button
                        onClick={() => navigate('/courses')}
                        className="flex items-center gap-2 text-xs text-gray-400 hover:text-gray-700 font-semibold mb-4 transition-colors"
                    >
                        <FaArrowLeft size={10} /> Back to library
                    </button>
                    <h1 className="font-bold text-gray-900 text-base leading-snug mb-3 line-clamp-3">
                        {course.title}
                    </h1>
                    <div className="w-full bg-gray-100 rounded-full h-1.5 mb-1.5">
                        <div
                            className="bg-indigo-500 h-1.5 rounded-full transition-all duration-700"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <p className="text-[11px] font-bold text-gray-400 tracking-widest uppercase">
                        {progress}% complete
                    </p>
                </div>

                {/* Modules + lessons tree */}
                <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
                    {course.modules.map((mod, modIdx) => {
                        const expanded = expandedModules.has(mod.id);
                        const modDone = mod.lessons.every(l => isCompleted(l.id));
                        return (
                            <div key={mod.id}>
                                {/* Module header */}
                                <button
                                    onClick={() => toggleModule(mod.id)}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors text-left"
                                >
                                    <span className={`shrink-0 ${modDone ? 'text-green-500' : 'text-gray-300'}`}>
                                        {modDone ? <FaCheckCircle size={14} /> : (expanded ? <FaChevronDown size={12} /> : <FaChevronRight size={12} />)}
                                    </span>
                                    <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider flex-1 truncate">
                                        {modIdx + 1}. {mod.title}
                                    </span>
                                    <span className="text-[10px] text-gray-400 shrink-0">
                                        {mod.lessons.filter(l => isCompleted(l.id)).length}/{mod.lessons.length}
                                    </span>
                                </button>

                                {/* Lesson list */}
                                {expanded && (
                                    <div className="ml-3 mt-0.5 space-y-0.5 pl-3 border-l-2 border-gray-100">
                                        {mod.lessons.map(les => {
                                            const done = isCompleted(les.id);
                                            const locked = isLocked(les);
                                            const active = activeLesson?.id === les.id;
                                            const meta = TYPE_META[les.type] ?? TYPE_META.ARTICLE;

                                            return (
                                                <button
                                                    key={les.id}
                                                    disabled={locked}
                                                    onClick={() => { if (!locked) setActiveLesson(les); }}
                                                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left transition-all ${active ? 'bg-indigo-600 text-white'
                                                        : locked ? 'opacity-40 cursor-not-allowed text-gray-400'
                                                            : 'hover:bg-gray-50 text-gray-700'
                                                        }`}
                                                >
                                                    {/* Status icon */}
                                                    <span className={`shrink-0 ${active ? 'text-white' : done ? 'text-green-500' : locked ? 'text-gray-300' : 'text-gray-400'}`}>
                                                        {done ? <FaCheckCircle size={14} />
                                                            : locked ? <FaLock size={12} />
                                                                : enrollment.attempted_lessons?.includes(les.id) ? <FaTimes size={12} className="text-red-400" />
                                                                    : <FaPlayCircle size={14} />}
                                                    </span>

                                                    <div className="flex-1 min-w-0">
                                                        <p className={`text-sm leading-snug truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                                                            {les.title}
                                                        </p>
                                                        <span className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider mt-0.5 ${active ? 'text-indigo-200' : meta.color}`}>
                                                            {meta.icon} {meta.label}
                                                        </span>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>
            </aside>

            {/* ── CONTENT AREA ──────────────────────────────────────────────── */}
            <main className="flex-1 flex flex-col overflow-hidden relative">
                {/* Preview mode banner for HR/Mentor/Admin */}
                {isPreviewMode && (
                    <div className="bg-indigo-50 border-b border-indigo-200 px-10 py-3 shadow-sm">
                        <div className="max-w-4xl mx-auto flex items-center gap-4">
                            <span className="text-2xl">👁️</span>
                            <p className="text-indigo-700 text-sm font-medium flex-1">
                                <strong>Preview Mode</strong> — you're viewing this course as a staff member. Lesson progress won't be saved.
                            </p>
                            <button onClick={() => navigate('/courses')} className="text-indigo-500 hover:text-indigo-700 text-sm font-bold">
                                ← Back
                            </button>
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto relative">
                    {/* Course-complete banner (sticky at top) */}
                    {courseComplete && (
                        <div className="sticky top-0 left-0 right-0 z-30 px-10 py-4 bg-white/80 backdrop-blur border-b border-green-100 shadow-sm animate-in slide-in-from-top duration-500">
                            <div className="max-w-4xl mx-auto flex items-center gap-5">
                                <span className="text-3xl">🏆</span>
                                <div className="flex-1">
                                    <p className="font-black text-green-800 text-base leading-tight">Course Complete!</p>
                                    <p className="text-green-700 text-xs mt-0.5">You've completed <strong>{course.title}</strong>. You can review any lesson below.</p>
                                </div>
                                <button
                                    onClick={() => navigate('/courses')}
                                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-xs transition-all shrink-0 shadow-md"
                                >
                                    ← Library
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Lesson content — always shown when a lesson is selected */}
                    {activeLesson && (
                        <div className="pb-28">
                            {/* Lesson Header Banner */}
                            <div className="bg-white border-b border-gray-100 px-10 py-7 mb-0">
                                <div className="flex justify-between items-start gap-4">
                                    <div className="flex-1">
                                        <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest mb-3 ${TYPE_META[activeLesson.type]?.color ?? 'text-gray-500'}`}>
                                            {TYPE_META[activeLesson.type]?.icon}
                                            {TYPE_META[activeLesson.type]?.label ?? activeLesson.type} Lesson
                                        </span>
                                        <h2 className="text-3xl font-black text-gray-900">{activeLesson.title}</h2>
                                    </div>

                                    {course.current_user_enrollment?.deadline && !courseComplete && (
                                        <div className={`shrink-0 flex items-center gap-2 px-4 py-2 rounded-2xl border text-sm font-bold ${course.current_user_enrollment.missed_deadline
                                            ? 'bg-red-50 border-red-100 text-red-600'
                                            : 'bg-amber-50 border-amber-100 text-amber-600'
                                            }`}>
                                            {course.current_user_enrollment.missed_deadline ? <FaExclamationTriangle /> : <FaClock />}
                                            <div className="text-left leading-tight">
                                                <p className="text-[10px] uppercase tracking-wider opacity-70">
                                                    {course.current_user_enrollment.missed_deadline ? 'Missed Deadline' : 'Due Date'}
                                                </p>
                                                <p>{new Date(course.current_user_enrollment.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="max-w-4xl mx-auto px-10 pt-8">

                                {/* ── VIDEO ── */}
                                {activeLesson.type === 'VIDEO' && (
                                    activeLesson.content_data.url ? (
                                        <div className="aspect-video rounded-3xl overflow-hidden shadow-2xl bg-black ring-1 ring-black/10 mb-6">
                                            <iframe
                                                src={getEmbedUrl(activeLesson.content_data.url) ?? ''}
                                                className="w-full h-full border-0"
                                                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                                allowFullScreen
                                            />
                                        </div>
                                    ) : (
                                        <div className="aspect-video rounded-3xl bg-gradient-to-br from-gray-100 to-gray-200 flex flex-col items-center justify-center text-gray-400 mb-6">
                                            <FaVideo size={56} className="opacity-30 mb-4" />
                                            <p className="font-semibold">No video URL set for this lesson.</p>
                                            <p className="text-sm mt-1 opacity-60">An instructor will add the video soon.</p>
                                        </div>
                                    )
                                )}

                                {/* ── AUDIO ── */}
                                {activeLesson.type === 'AUDIO' && (
                                    <div className="rounded-3xl overflow-hidden shadow-lg mb-6">
                                        {activeLesson.content_data.url ? (
                                            activeLesson.content_data.url.includes('drive.google.com') ? (
                                                <iframe
                                                    src={getEmbedUrl(activeLesson.content_data.url) ?? ''}
                                                    className="w-full h-64 border-0"
                                                    allow="autoplay"
                                                />
                                            ) : (
                                                <div className="bg-gradient-to-br from-purple-900 to-indigo-900 p-16 flex flex-col items-center gap-6">
                                                    <FaVolumeUp size={56} className="text-white opacity-50" />
                                                    <audio controls src={activeLesson.content_data.url} className="w-full max-w-md" />
                                                </div>
                                            )
                                        ) : (
                                            <div className="bg-gray-100 p-16 flex flex-col items-center text-gray-400">
                                                <FaVolumeUp size={48} className="mb-3 opacity-30" />
                                                <p className="font-semibold">No audio URL set for this lesson.</p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* ── ARTICLE ── */}
                                {activeLesson.type === 'ARTICLE' && (
                                    <div className="bg-white rounded-3xl p-10 shadow-sm border border-gray-100 mb-6">
                                        <ArticleRenderer text={activeLesson.content_data.text ?? ''} />
                                    </div>
                                )}

                                {/* ── QUIZ / EXAM ── */}
                                {(activeLesson.type === 'QUIZ' || activeLesson.type === 'EXAM') && (
                                    <div className="space-y-6 mb-6">
                                        {/* Exam notice */}
                                        {activeLesson.type === 'EXAM' && (
                                            <div className="flex items-center gap-5 bg-red-50 border border-red-100 rounded-3xl p-6 shadow-sm">
                                                <FaMedal size={36} className="text-red-400 shrink-0" />
                                                <div>
                                                    <p className="font-black text-red-800 text-lg">Final Certification Exam</p>
                                                    <p className="text-red-600 text-sm mt-0.5">
                                                        Passing score: <strong>{activeLesson.content_data.pass_percentage ?? course.pass_percentage}%</strong>.
                                                        {' '}You must answer all questions correctly to certify.
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {/* Status notice */}
                                        {isCompleted(activeLesson.id) ? (
                                            <div className="flex items-center gap-4 bg-green-50 border border-green-100 rounded-2xl p-5">
                                                <FaCheckCircle className="text-green-500 shrink-0" size={22} />
                                                <p className="font-bold text-green-800">
                                                    {activeLesson.type === 'EXAM' ? 'You passed this exam!' : 'You completed this quiz!'}
                                                    {' '}You can review your answers below.
                                                </p>
                                            </div>
                                        ) : (activeLesson.type === 'EXAM' && submitted && score < (activeLesson.content_data.pass_percentage ?? course?.pass_percentage ?? 80)) ? (
                                            <div className="flex items-center gap-4 bg-red-50 border border-red-100 rounded-2xl p-5">
                                                <FaTimesCircle className="text-red-500 shrink-0" size={22} />
                                                <p className="font-bold text-red-800">
                                                    You scored {score}% — you need {activeLesson.content_data.pass_percentage ?? course?.pass_percentage ?? 80}% to pass.
                                                    {' '}You can review your answers and retry, or proceed to the next lesson.
                                                </p>
                                            </div>
                                        ) : null}

                                        {/* Questions */}
                                        {(activeLesson.content_data.questions?.length ?? 0) === 0 ? (
                                            <div className="bg-gray-50 rounded-3xl p-12 text-center text-gray-400">
                                                <FaQuestionCircle size={40} className="mx-auto mb-3 opacity-30" />
                                                <p className="font-semibold">No questions have been added to this quiz yet.</p>
                                            </div>
                                        ) : (
                                            activeLesson.content_data.questions!.map((q, qi) => {
                                                const isSubmitted = submitted || isCompleted(activeLesson.id);
                                                return (
                                                    <div key={q.id} className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100">
                                                        <h4 className="text-base font-bold text-gray-900 mb-5 flex gap-3">
                                                            <span className="text-indigo-400 font-black shrink-0">{qi + 1}.</span>
                                                            {q.question}
                                                        </h4>
                                                        <div className="space-y-2.5">
                                                            {q.options.map((opt, oi) => {
                                                                const sel = answers[q.id] === oi;
                                                                const correct = q.correct === oi;
                                                                let ring = 'border-gray-200 bg-gray-50 hover:bg-gray-100';
                                                                let txt = 'text-gray-700';
                                                                if (isSubmitted) {
                                                                    if (correct) { ring = 'border-green-500 bg-green-50 ring-1 ring-green-500'; txt = 'text-green-800 font-bold'; }
                                                                    else if (sel) { ring = 'border-red-300 bg-red-50'; txt = 'text-red-700'; }
                                                                    else { ring = 'border-gray-100 bg-gray-50 opacity-50'; }
                                                                } else if (sel) { ring = 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-400'; txt = 'text-indigo-800 font-bold'; }

                                                                return (
                                                                    <button
                                                                        key={oi}
                                                                        disabled={isSubmitted}
                                                                        onClick={() => setAnswers(a => ({ ...a, [q.id]: oi }))}
                                                                        className={`w-full flex items-center gap-4 px-5 py-3.5 rounded-2xl border transition-all text-left ${ring}`}
                                                                    >
                                                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${isSubmitted && correct ? 'bg-green-500 border-green-500 text-white'
                                                                            : isSubmitted && sel ? 'bg-red-500 border-red-500 text-white'
                                                                                : sel ? 'bg-indigo-500 border-indigo-500 text-white'
                                                                                    : 'border-gray-300 bg-white'
                                                                            }`}>
                                                                            {isSubmitted && correct && <FaCheck size={8} />}
                                                                            {isSubmitted && sel && !correct && <FaTimes size={8} />}
                                                                            {!isSubmitted && sel && <FaCircle size={6} />}
                                                                        </div>
                                                                        <span className={`text-sm ${txt}`}>{opt}</span>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}

                                        {/* Submit / score row */}
                                        {(activeLesson.content_data.questions?.length ?? 0) > 0 && !isCompleted(activeLesson.id) && (
                                            <div className="flex items-center justify-between pt-2">
                                                {submitted ? (
                                                    <div className="flex items-center gap-6 flex-wrap">
                                                        <span className={`text-xl font-black ${score >= (activeLesson.content_data.pass_percentage ?? course.pass_percentage) ? 'text-green-600' : 'text-red-500'}`}>
                                                            Score: {score}%
                                                        </span>
                                                        {activeLesson.type === 'EXAM' && score < (activeLesson.content_data.pass_percentage ?? course.pass_percentage) && (
                                                            <button
                                                                onClick={() => { setAnswers({}); setSubmitted(false); setScore(0); }}
                                                                className="px-6 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl transition-all"
                                                            >
                                                                Retry Exam
                                                            </button>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div />
                                                )}
                                                {!submitted && (
                                                    <button
                                                        onClick={handleSubmitQuiz}
                                                        disabled={Object.keys(answers).length < (activeLesson.content_data.questions?.length ?? 0)}
                                                        className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-2xl shadow-lg shadow-indigo-200 transition-all"
                                                    >
                                                        Submit Answers
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ─── COMMENTS SECTION ─── */}
                    {activeLesson && (
                        <CommentsSection lessonId={activeLesson.id} />
                    )}

                    {!activeLesson && !loading && (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 pt-32">
                            <FaCheckCircle size={64} className="text-green-300 mb-4" />
                            <p className="text-xl font-medium text-gray-500">Select a lesson to get started.</p>
                        </div>
                    )}
                </div>

                {/* ── BOTTOM ACTION BAR ─────────────────────────────────────── */}
                {
                    activeLesson && (
                        <div className="absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-gray-200 px-8 py-4 flex items-center justify-between z-20 shadow-[0_-8px_30px_rgba(0,0,0,0.06)]">
                            <div className="min-w-0">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Now Watching</p>
                                <p className="font-bold text-gray-900 truncate max-w-sm">{activeLesson.title}</p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                                {/* Navigate previous */}
                                {(() => {
                                    const idx = flat.findIndex(l => l.id === activeLesson.id);
                                    return idx > 0 && (
                                        <button
                                            onClick={() => setActiveLesson(flat[idx - 1])}
                                            className="px-4 py-2.5 text-sm font-bold text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-all"
                                        >
                                            ← Previous
                                        </button>
                                    );
                                })()}

                                {isPreviewMode ? (
                                    /* Preview mode: just show Prev/Next navigation */
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs font-bold text-indigo-500 uppercase tracking-widest px-3 py-2 bg-indigo-50 rounded-xl border border-indigo-200">
                                            👁️ Preview
                                        </span>
                                        {(() => {
                                            const idx = flat.findIndex(l => l.id === activeLesson.id);
                                            return idx < flat.length - 1 && (
                                                <button
                                                    onClick={() => setActiveLesson(flat[idx + 1])}
                                                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-all"
                                                >
                                                    Next →
                                                </button>
                                            );
                                        })()}
                                    </div>
                                ) : isCompleted(activeLesson.id) ? (
                                    <div className="flex items-center gap-3">
                                        <span className="flex items-center gap-2 text-green-600 font-bold px-5 py-2.5 bg-green-50 rounded-xl text-sm">
                                            <FaCheckCircle /> Completed
                                        </span>
                                        {(() => {
                                            const idx = flat.findIndex(l => l.id === activeLesson.id);
                                            return idx < flat.length - 1 && (
                                                <button
                                                    onClick={() => setActiveLesson(flat[idx + 1])}
                                                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-all"
                                                >
                                                    Next Lesson →
                                                </button>
                                            );
                                        })()}
                                    </div>
                                ) : courseComplete ? (
                                    /* In review mode after completion — don't allow re-marking */
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest px-4 border-2 border-gray-100 py-2 rounded-xl">
                                        Review mode
                                    </span>
                                ) : (
                                    (submitted || !(activeLesson.type === 'QUIZ' || activeLesson.type === 'EXAM')) ? (
                                        <button
                                            onClick={() => handleMarkComplete(true)}
                                            disabled={submitting}
                                            className="flex items-center gap-2 px-7 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl shadow-md shadow-indigo-200 transition-all"
                                        >
                                            {submitting ? 'Saving...' : submitted ? 'Continue to Next Lesson →' : 'Mark Complete & Continue →'}
                                        </button>
                                    ) : (
                                        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest px-4 border-2 border-gray-100 py-2 rounded-xl">
                                            Complete lesson content to proceed
                                        </span>
                                    )
                                )}
                            </div>
                        </div>
                    )
                }
            </main >
        </div >
    );
};

export default CoursePlayer;
