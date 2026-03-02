import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import {
    FaArrowLeft, FaCheckCircle, FaLock, FaVideo,
    FaVolumeUp, FaFileAlt, FaQuestionCircle, FaTrophy,
    FaPlayCircle, FaCheck, FaTimes, FaCircle,
    FaMedal, FaChevronDown, FaChevronRight,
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
    is_mandatory: boolean;
}

interface CourseData {
    id: number;
    title: string;
    description: string;
    pass_percentage: number;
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

    const [course, setCourse] = useState<CourseData | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeLesson, setActiveLesson] = useState<LessonData | null>(null);
    const [expandedModules, setExpandedModules] = useState<Set<number>>(new Set());
    const [courseComplete, setCourseComplete] = useState(false);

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
                toast.error('You are not enrolled in this course.');
                navigate('/courses');
                return;
            }
            setCourse(c);
            // Expand all modules by default
            setExpandedModules(new Set(c.modules.map(m => m.id)));

            const flat = c.modules.flatMap(m => m.lessons);
            const completed = c.current_user_enrollment.completed_lessons ?? [];
            if (flat.length > 0 && completed.length === flat.length) {
                setCourseComplete(true);
                setActiveLesson(flat[flat.length - 1]);
            } else {
                const first = flat.find(l => !completed.includes(l.id)) ?? flat[0];
                setActiveLesson(first ?? null);
            }
        } catch {
            toast.error('Failed to load course.');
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
     * A lesson is locked if there is ANY preceding mandatory lesson
     * (anywhere in the course, in flat order) that is not yet completed.
     */
    const isLocked = useCallback((lesson: LessonData) => {
        if (!course || !enrollment) return false;
        const flat = course.modules.flatMap(m => m.lessons);
        const idx = flat.findIndex(l => l.id === lesson.id);
        if (idx <= 0) return false;
        const precedingMandatory = flat.slice(0, idx).filter(l => l.is_mandatory);
        return precedingMandatory.some(l => !isCompleted(l.id));
    }, [course, enrollment, isCompleted]);

    const handleMarkComplete = async (shouldNavigate = true) => {
        if (!activeLesson || !course || submitting) return;
        setSubmitting(true);
        try {
            const res = await api.post(`/courses/${course.id}/lessons/${activeLesson.id}/complete`);
            const { progress, completed_lessons } = res.data;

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
            if (pct >= required) {
                toast.success(`Passed with ${pct}%! 🎉`);
                handleMarkComplete(false);
            } else {
                toast.error(`${pct}% — need ${required}% to pass. Try again!`);
            }
        } else {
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
                <div className="flex-1 overflow-y-auto">

                    {/* Course-complete celebration */}
                    {courseComplete && (
                        <div className="max-w-2xl mx-auto mt-24 px-8 text-center">
                            <div className="text-8xl mb-6">🏆</div>
                            <h2 className="text-4xl font-black text-gray-900 mb-4">Course Complete!</h2>
                            <p className="text-gray-500 text-lg mb-8">
                                Congratulations! You've completed <strong>{course.title}</strong>.
                            </p>
                            <div className="bg-indigo-50 rounded-3xl p-8 mb-8 border border-indigo-100">
                                <p className="text-5xl font-black text-indigo-600 mb-2">{progress}%</p>
                                <p className="text-gray-500 font-medium">Overall Progress</p>
                            </div>
                            <button
                                onClick={() => navigate('/courses')}
                                className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-200 transition-all"
                            >
                                ← Back to Course Library
                            </button>
                        </div>
                    )}

                    {/* Lesson content */}
                    {!courseComplete && activeLesson && (
                        <div className="pb-28">
                            {/* Lesson Header Banner */}
                            <div className="bg-white border-b border-gray-100 px-10 py-7 mb-0">
                                <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest mb-3 ${TYPE_META[activeLesson.type]?.color ?? 'text-gray-500'}`}>
                                    {TYPE_META[activeLesson.type]?.icon}
                                    {TYPE_META[activeLesson.type]?.label ?? activeLesson.type} Lesson
                                </span>
                                <h2 className="text-3xl font-black text-gray-900">{activeLesson.title}</h2>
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

                                        {/* Already passed notice */}
                                        {isCompleted(activeLesson.id) && (
                                            <div className="flex items-center gap-4 bg-green-50 border border-green-100 rounded-2xl p-5">
                                                <FaCheckCircle className="text-green-500 shrink-0" size={22} />
                                                <p className="font-bold text-green-800">
                                                    {activeLesson.type === 'EXAM' ? 'You passed this exam!' : 'You completed this quiz!'}
                                                    {' '}You can review your answers below.
                                                </p>
                                            </div>
                                        )}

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

                    {!courseComplete && !activeLesson && !loading && (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 pt-32">
                            <FaCheckCircle size={64} className="text-green-300 mb-4" />
                            <p className="text-xl font-medium text-gray-500">All lessons completed!</p>
                        </div>
                    )}
                </div>

                {/* ── BOTTOM ACTION BAR ─────────────────────────────────────── */}
                {activeLesson && !courseComplete && (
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

                            {isCompleted(activeLesson.id) ? (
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
                )}
            </main>
        </div>
    );
};

export default CoursePlayer;
