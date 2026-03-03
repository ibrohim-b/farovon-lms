import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { v4 as uuidv4 } from 'uuid';
import {
    DndContext, closestCenter, PointerSensor, KeyboardSensor,
    useSensor, useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
    arrayMove, SortableContext, verticalListSortingStrategy, useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    FaArrowLeft, FaSave, FaPlus, FaTrash, FaGripVertical,
    FaVideo, FaVolumeUp, FaFileAlt, FaQuestionCircle, FaTrophy,
    FaCheckCircle, FaTimesCircle, FaYoutube, FaGoogleDrive,
    FaChevronRight, FaChevronDown, FaCog, FaEye, FaLock,
    FaPuzzlePiece, FaBook,
} from 'react-icons/fa';

// ─── Types ──────────────────────────────────────────────────────────────────

interface Question {
    id: string;
    question: string;
    options: string[];
    correct: number; // index
}

interface LessonContent {
    type: 'video' | 'audio' | 'markdown' | 'quiz' | 'exam';
    url?: string;
    text?: string;
    questions?: Question[];
    pass_percentage?: number;
}

interface Lesson {
    id: string | number;
    title: string;
    is_mandatory: boolean;
    content: LessonContent;
}

interface Module {
    id: string | number;
    title: string;
    expanded: boolean;
    lessons: Lesson[];
}

interface CourseData {
    title: string;
    description: string;
    status: string;
    audience_tags: string[];
    cover_image_url: string | null;
    pass_percentage: number;
    modules: Module[];
}

type Selection =
    | { kind: 'settings' }
    | { kind: 'module'; modId: string | number }
    | { kind: 'lesson'; modId: string | number; lesId: string | number };

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getVideoEmbed(url: string): string | null {
    if (!url) return null;
    // YouTube
    const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
    // Google Drive
    const gdMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (gdMatch) return `https://drive.google.com/file/d/${gdMatch[1]}/preview`;
    return null;
}

function getAudioEmbed(url: string): string | null {
    if (!url) return null;
    if (url.match(/\.(mp3|ogg|wav|m4a)(\?.*)?$/i)) return url;
    const gdMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (gdMatch) return `https://drive.google.com/file/d/${gdMatch[1]}/preview`;
    return null;
}

const LESSON_TYPE_META: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
    video: { label: 'Video', color: 'text-purple-600', bg: 'bg-purple-100', icon: <FaVideo size={11} /> },
    audio: { label: 'Audio', color: 'text-blue-600', bg: 'bg-blue-100', icon: <FaVolumeUp size={11} /> },
    markdown: { label: 'Article', color: 'text-green-600', bg: 'bg-green-100', icon: <FaFileAlt size={11} /> },
    quiz: { label: 'Quiz', color: 'text-amber-600', bg: 'bg-amber-100', icon: <FaQuestionCircle size={11} /> },
    exam: { label: 'Final Exam', color: 'text-red-600', bg: 'bg-red-100', icon: <FaTrophy size={11} /> },
};

// ─── Sortable Lesson Row ─────────────────────────────────────────────────────

const SortableLesson = ({ lesson, isActive, onClick }: {
    lesson: Lesson; isActive: boolean; onClick: () => void;
}) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lesson.id });
    const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };
    const meta = LESSON_TYPE_META[lesson.content.type] || LESSON_TYPE_META.video;

    return (
        <div ref={setNodeRef} style={style}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer group transition-all border ${isActive ? 'bg-indigo-600 border-indigo-500 text-white shadow-md' : 'border-transparent hover:bg-gray-100 text-gray-700'
                }`}
            onClick={onClick}
        >
            <span {...attributes} {...listeners}
                className={`cursor-grab opacity-0 group-hover:opacity-60 shrink-0 ${isActive ? 'opacity-60' : ''}`}
                onClick={e => e.stopPropagation()}
            >
                <FaGripVertical size={12} />
            </span>
            <span className={`shrink-0 p-1 rounded ${isActive ? 'text-white' : meta.color}`}>{meta.icon}</span>
            <span className="text-xs font-medium truncate flex-1">{lesson.title}</span>
            {lesson.is_mandatory && (
                <FaLock size={9} className={`shrink-0 ${isActive ? 'text-indigo-200' : 'text-gray-400'}`} />
            )}
        </div>
    );
};

// ─── Sortable Module ─────────────────────────────────────────────────────────

const SortableModule = ({ mod, selection, onSelect, onToggle, onAddLesson, onSelectLesson, sensors }: {
    mod: Module; selection: Selection;
    onSelect: () => void; onToggle: () => void;
    onAddLesson: () => void;
    onSelectLesson: (lesId: string | number) => void;
    sensors: any;
}) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: mod.id });
    const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };
    const isModActive = selection.kind === 'module' && selection.modId === mod.id;

    return (
        <div ref={setNodeRef} style={style} className="mb-1">
            <div className={`flex items-center gap-1.5 px-2 py-2 rounded-lg cursor-pointer group transition-all ${isModActive ? 'bg-gray-200 text-gray-900' : 'hover:bg-gray-100 text-gray-700'
                }`}>
                <span {...attributes} {...listeners}
                    className="cursor-grab opacity-0 group-hover:opacity-50 shrink-0 text-gray-400 px-0.5"
                    onClick={e => e.stopPropagation()}
                >
                    <FaGripVertical size={12} />
                </span>
                <button onClick={onToggle} className="text-gray-400 shrink-0">
                    {mod.expanded ? <FaChevronDown size={10} /> : <FaChevronRight size={10} />}
                </button>
                <span className="shrink-0 text-gray-400"><FaPuzzlePiece size={12} /></span>
                <span className="text-sm font-semibold truncate flex-1" onClick={onSelect}>{mod.title}</span>
                <span className="text-xs text-gray-400">{mod.lessons.length}</span>
            </div>

            {mod.expanded && (
                <div className="ml-5 mt-0.5 space-y-0.5">
                    <DndContext sensors={sensors} collisionDetection={closestCenter}
                        onDragEnd={(e: DragEndEvent) => {
                            /* handled in parent via onLessonDragEnd */
                            const ev = new CustomEvent('lesson-drag-end', { detail: { modId: mod.id, event: e } });
                            document.dispatchEvent(ev);
                        }}
                    >
                        <SortableContext items={mod.lessons.map(l => l.id)} strategy={verticalListSortingStrategy}>
                            {mod.lessons.map(les => (
                                <SortableLesson
                                    key={les.id} lesson={les}
                                    isActive={selection.kind === 'lesson' && selection.lesId === les.id}
                                    onClick={() => onSelectLesson(les.id)}
                                />
                            ))}
                        </SortableContext>
                    </DndContext>
                    <button
                        onClick={onAddLesson}
                        className="flex items-center gap-1 w-full px-3 py-1.5 text-xs text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                        <FaPlus size={9} /> Add lesson
                    </button>
                </div>
            )}
        </div>
    );
};

// ─── Quiz Builder ─────────────────────────────────────────────────────────────

const QuizBuilder = ({ questions, onChange, isExam, passPercent, onPassPercentChange }: {
    questions: Question[]; onChange: (q: Question[]) => void;
    isExam?: boolean; passPercent?: number; onPassPercentChange?: (v: number) => void;
}) => {
    const addQuestion = () => {
        onChange([...questions, { id: uuidv4(), question: '', options: ['', ''], correct: 0 }]);
    };
    const removeQuestion = (qid: string) => onChange(questions.filter(q => q.id !== qid));
    const updateQuestion = (qid: string, field: string, value: any) =>
        onChange(questions.map(q => q.id === qid ? { ...q, [field]: value } : q));
    const addOption = (qid: string) =>
        onChange(questions.map(q => q.id === qid ? { ...q, options: [...q.options, ''] } : q));
    const updateOption = (qid: string, idx: number, value: string) =>
        onChange(questions.map(q => q.id === qid ? { ...q, options: q.options.map((o, i) => i === idx ? value : o) } : q));
    const removeOption = (qid: string, idx: number) =>
        onChange(questions.map(q => {
            if (q.id !== qid) return q;
            const opts = q.options.filter((_, i) => i !== idx);
            return { ...q, options: opts, correct: Math.min(q.correct, opts.length - 1) };
        }));

    return (
        <div className="space-y-5">
            {isExam && onPassPercentChange && (
                <div className="p-4 bg-gradient-to-r from-red-50 to-orange-50 border border-red-100 rounded-2xl">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-red-700">
                            <FaTrophy size={14} />
                            <span className="font-bold text-sm">Qualification Threshold</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-3xl font-black text-red-600">{passPercent}%</span>
                            <span className="text-xs text-red-400">to pass</span>
                        </div>
                    </div>
                    <input type="range" min={10} max={100} step={5} value={passPercent}
                        onChange={e => onPassPercentChange(Number(e.target.value))}
                        className="w-full accent-red-500"
                    />
                    <div className="flex justify-between text-xs text-red-400 mt-1">
                        <span>10%</span><span>Recommended: 70–85%</span><span>100%</span>
                    </div>
                    <p className="text-xs text-red-500 mt-2">
                        Learners must score ≥ {passPercent}% to earn course certification.
                    </p>
                </div>
            )}

            {questions.length === 0 ? (
                <div className="text-center py-10 border-2 border-dashed border-gray-200 rounded-2xl">
                    <FaQuestionCircle size={36} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500 font-medium mb-1">No questions yet</p>
                    <p className="text-sm text-gray-400 mb-4">Add your first question to build the assessment.</p>
                    <button onClick={addQuestion}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
                        <FaPlus size={12} /> Add First Question
                    </button>
                </div>
            ) : (
                questions.map((q, qi) => (
                    <div key={q.id} className="border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                        <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-b border-gray-200">
                            <span className="w-6 h-6 bg-indigo-600 text-white rounded-full text-xs font-bold flex items-center justify-center shrink-0">{qi + 1}</span>
                            <input
                                className="flex-1 bg-transparent text-sm font-semibold text-gray-800 outline-none placeholder-gray-400"
                                placeholder="Type your question here…"
                                value={q.question}
                                onChange={e => updateQuestion(q.id, 'question', e.target.value)}
                            />
                            <button onClick={() => removeQuestion(q.id)} className="text-red-400 hover:text-red-600 transition-colors p-1">
                                <FaTrash size={12} />
                            </button>
                        </div>
                        <div className="p-4 space-y-2">
                            {q.options.map((opt, oi) => (
                                <div key={oi} className={`flex items-center gap-2 p-2.5 rounded-xl border-2 transition-all ${q.correct === oi ? 'border-green-400 bg-green-50' : 'border-gray-200 bg-white'
                                    }`}>
                                    <button onClick={() => updateQuestion(q.id, 'correct', oi)}
                                        className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center transition-all ${q.correct === oi ? 'border-green-500 bg-green-500' : 'border-gray-300 hover:border-green-400'
                                            }`}>
                                        {q.correct === oi && <FaCheckCircle size={12} className="text-white" />}
                                    </button>
                                    <input
                                        className="flex-1 text-sm bg-transparent outline-none text-gray-700 placeholder-gray-400"
                                        placeholder={`Option ${oi + 1}`}
                                        value={opt}
                                        onChange={e => updateOption(q.id, oi, e.target.value)}
                                    />
                                    {q.options.length > 2 && (
                                        <button onClick={() => removeOption(q.id, oi)} className="text-gray-300 hover:text-red-400 transition-colors">
                                            <FaTimesCircle size={14} />
                                        </button>
                                    )}
                                </div>
                            ))}
                            <button onClick={() => addOption(q.id)}
                                className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-blue-600 px-2 py-1 rounded-lg hover:bg-blue-50 transition-colors mt-1">
                                <FaPlus size={9} /> Add option
                            </button>
                        </div>
                    </div>
                ))
            )}

            {questions.length > 0 && (
                <button onClick={addQuestion}
                    className="flex items-center gap-2 w-full px-4 py-3 border-2 border-dashed border-gray-200 rounded-2xl text-sm text-gray-400 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50 transition-all justify-center font-medium">
                    <FaPlus size={11} /> Add Another Question
                </button>
            )}
        </div>
    );
};

// ─── Media Preview ────────────────────────────────────────────────────────────

const MediaPreview = ({ url, type }: { url: string; type: 'video' | 'audio' }) => {
    if (!url.trim()) return null;

    if (type === 'audio') {
        const src = getAudioEmbed(url);
        if (src) {
            if (src.includes('drive.google.com')) {
                return (
                    <iframe src={src} className="w-full rounded-xl border border-gray-200" height="80" allow="autoplay" />
                );
            }
            return <audio controls src={src} className="w-full rounded-xl" />;
        }
        return (
            <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-xl border border-blue-100 text-blue-700">
                <FaVolumeUp size={20} />
                <a href={url} target="_blank" rel="noreferrer" className="text-sm font-medium hover:underline truncate">
                    Open Audio Link ↗
                </a>
            </div>
        );
    }

    const embed = getVideoEmbed(url);
    if (embed) {
        const isYT = embed.includes('youtube.com');
        const isDrive = embed.includes('drive.google.com');
        return (
            <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
                {(isYT || isDrive) && (
                    <div className={`flex items-center gap-2 px-4 py-2 text-xs font-medium ${isYT ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
                        {isYT ? <FaYoutube size={14} /> : <FaGoogleDrive size={14} />}
                        {isYT ? 'YouTube Video' : 'Google Drive Video'}
                    </div>
                )}
                <div className="aspect-video bg-black">
                    <iframe src={embed} className="w-full h-full" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowFullScreen frameBorder="0" />
                </div>
            </div>
        );
    }

    return (
        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 text-gray-600">
            <FaVideo size={20} />
            <div>
                <p className="text-sm font-medium">External Video Link</p>
                <a href={url} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:underline truncate block max-w-xs">{url}</a>
            </div>
        </div>
    );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const CourseEditor: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [course, setCourse] = useState<CourseData>({
        title: '', description: '', status: 'DRAFT',
        audience_tags: [], cover_image_url: null,
        pass_percentage: 80, modules: [],
    });
    const [selection, setSelection] = useState<Selection>({ kind: 'settings' });

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(KeyboardSensor),
    );

    // Listen for lesson drag events dispatched from SortableModule
    useEffect(() => {
        const handler = (e: Event) => {
            const { modId, event } = (e as CustomEvent).detail as { modId: string | number; event: DragEndEvent };
            const { active, over } = event;
            if (active.id !== over?.id) {
                setCourse(prev => ({
                    ...prev,
                    modules: prev.modules.map(m => {
                        if (m.id !== modId) return m;
                        const oi = m.lessons.findIndex(l => l.id === active.id);
                        const ni = m.lessons.findIndex(l => l.id === over?.id);
                        return { ...m, lessons: arrayMove(m.lessons, oi, ni) };
                    }),
                }));
            }
        };
        document.addEventListener('lesson-drag-end', handler);
        return () => document.removeEventListener('lesson-drag-end', handler);
    }, []);

    useEffect(() => {
        api.get(`/courses/${id}`).then(res => {
            const d = res.data;
            setCourse({
                title: d.title || '',
                description: d.description || '',
                status: d.status || 'DRAFT',
                audience_tags: d.audience_tags || [],
                cover_image_url: d.cover_image_url || null,
                pass_percentage: d.pass_percentage ?? 80,
                modules: (d.modules || []).map((m: any) => ({
                    ...m,
                    expanded: true,
                    lessons: (m.lessons || []).map((l: any) => {
                        const cd = l.content_data || {};
                        // Map backend lesson types to editor's internal content types
                        // Backend: VIDEO, AUDIO, ARTICLE, QUIZ, EXAM
                        // Editor:  video, audio, markdown, quiz, exam
                        const backendToEditorType: Record<string, string> = {
                            VIDEO: 'video', AUDIO: 'audio', ARTICLE: 'markdown',
                            QUIZ: 'quiz', EXAM: 'exam',
                        };
                        const rawType = (l.type || '').toUpperCase();
                        const editorType = backendToEditorType[rawType]
                            || cd.type  // fall back to content_data.type if present
                            || 'video'; // last resort
                        return {
                            ...l,
                            content: {
                                type: editorType,
                                url: cd.url || '',
                                text: cd.text || '',
                                questions: (cd.questions || []).map((q: any) => ({
                                    id: q.id || uuidv4(),
                                    question: q.question || q.q || '',
                                    options: q.options || [],
                                    correct: q.correct ?? 0,
                                })),
                                pass_percentage: cd.pass_percentage ?? 80,
                            },
                        };
                    }),
                })),
            });
        }).catch(() => navigate('/manage/courses')).finally(() => setLoading(false));
    }, [id, navigate]);

    const save = async () => {
        if (!course.title.trim()) { toast.error('Course title is required.'); return; }
        setSaving(true);
        try {
            const payload = {
                title: course.title,
                description: course.description,
                status: course.status,
                audience_tags: course.audience_tags,
                cover_image_url: course.cover_image_url,
                pass_percentage: course.pass_percentage,
                modules: course.modules.map((m, mi) => ({
                    title: m.title,
                    order_index: mi,
                    lessons: m.lessons.map((l, li) => {
                        const ct = l.content.type;
                        let backendType = ct.toUpperCase();
                        if (backendType === 'QUIZ') backendType = 'QUIZ';
                        if (backendType === 'MARKDOWN') backendType = 'ARTICLE';
                        return {
                            title: l.title,
                            order_index: li,
                            type: backendType,
                            is_mandatory: l.is_mandatory,
                            content_data: l.content,
                        };
                    }),
                })),
            };
            await api.put(`/courses/${id}`, payload);
            toast.success('Course saved!');
            navigate('/manage/courses');
        } catch {
            toast.error('Failed to save course.');
        } finally {
            setSaving(false);
        }
    };

    // ── Mutators ──

    const updateCourse = (field: keyof CourseData, value: any) =>
        setCourse(p => ({ ...p, [field]: value }));

    const addModule = () => {
        const newId = uuidv4();
        setCourse(p => ({ ...p, modules: [...p.modules, { id: newId, title: 'New Module', expanded: true, lessons: [] }] }));
        setSelection({ kind: 'module', modId: newId });
    };

    const deleteModule = (modId: string | number) => {
        if (!confirm('Delete this module and all its lessons?')) return;
        setCourse(p => ({ ...p, modules: p.modules.filter(m => m.id !== modId) }));
        setSelection({ kind: 'settings' });
    };

    const toggleModule = (modId: string | number) =>
        setCourse(p => ({ ...p, modules: p.modules.map(m => m.id === modId ? { ...m, expanded: !m.expanded } : m) }));

    const updateModule = (modId: string | number, field: string, value: any) =>
        setCourse(p => ({ ...p, modules: p.modules.map(m => m.id === modId ? { ...m, [field]: value } : m) }));

    const addLesson = (modId: string | number, type: string = 'video') => {
        const newId = uuidv4();
        const newLesson: Lesson = {
            id: newId, title: 'New Lesson', is_mandatory: false,
            content: { type: type as any, url: '', text: '', questions: [], pass_percentage: 80 },
        };
        setCourse(p => ({
            ...p,
            modules: p.modules.map(m => m.id === modId ? { ...m, lessons: [...m.lessons, newLesson] } : m),
        }));
        setSelection({ kind: 'lesson', modId, lesId: newId });
    };

    const deleteLesson = (modId: string | number, lesId: string | number) => {
        setCourse(p => ({
            ...p,
            modules: p.modules.map(m => m.id === modId ? { ...m, lessons: m.lessons.filter(l => l.id !== lesId) } : m),
        }));
        setSelection({ kind: 'module', modId });
    };

    const updateLesson = useCallback((modId: string | number, lesId: string | number, updater: (l: Lesson) => Lesson) => {
        setCourse(p => ({
            ...p,
            modules: p.modules.map(m => m.id !== modId ? m : {
                ...m, lessons: m.lessons.map(l => l.id !== lesId ? l : updater(l)),
            }),
        }));
    }, []);

    const onModuleDragEnd = (e: DragEndEvent) => {
        const { active, over } = e;
        if (active.id !== over?.id) {
            setCourse(p => {
                const oi = p.modules.findIndex(m => m.id === active.id);
                const ni = p.modules.findIndex(m => m.id === over?.id);
                return { ...p, modules: arrayMove(p.modules, oi, ni) };
            });
        }
    };

    // ── Resolved active items ──

    const activeMod = course.modules.find(m =>
        (selection.kind === 'module' && m.id === selection.modId) ||
        (selection.kind === 'lesson' && m.id === selection.modId)
    );
    const activeLes = selection.kind === 'lesson'
        ? activeMod?.lessons.find(l => l.id === selection.lesId)
        : null;

    const meta = activeLes ? LESSON_TYPE_META[activeLes.content.type] || LESSON_TYPE_META.video : null;

    const totalLessons = course.modules.reduce((s, m) => s + m.lessons.length, 0);
    const totalQuestions = course.modules.reduce((s, m) =>
        s + m.lessons.reduce((s2, l) => s2 + (l.content.questions?.length || 0), 0), 0);

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-500 font-medium">Loading course…</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-gray-100 overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>

            {/* ── LEFT SIDEBAR ─────────────────────────────────────────────── */}
            <aside className="w-72 bg-white border-r border-gray-200 flex flex-col shadow-sm shrink-0">

                {/* Header */}
                <div className="px-4 py-4 border-b border-gray-100">
                    <button onClick={() => navigate('/manage/courses')}
                        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 mb-3 transition-colors">
                        <FaArrowLeft size={12} /> Back to courses
                    </button>
                    <h1 className="font-bold text-gray-900 text-sm leading-tight line-clamp-2">{course.title || 'Untitled Course'}</h1>
                    <div className="flex items-center gap-2 mt-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${course.status === 'PUBLISHED' ? 'bg-green-100 text-green-700' :
                            course.status === 'ARCHIVED' ? 'bg-gray-100 text-gray-500' : 'bg-amber-100 text-amber-700'
                            }`}>{course.status}</span>
                        <span className="text-xs text-gray-400">{course.modules.length}M · {totalLessons}L</span>
                    </div>
                </div>

                {/* Settings link */}
                <div className="px-3 pt-3">
                    <button
                        onClick={() => setSelection({ kind: 'settings' })}
                        className={`flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm font-medium transition-all ${selection.kind === 'settings' ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'
                            }`}
                    >
                        <FaCog size={13} /> Course Settings
                    </button>
                </div>

                {/* Curriculum tree */}
                <div className="flex-1 overflow-y-auto px-3 py-3">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Curriculum</span>
                        <button onClick={addModule} className="text-gray-400 hover:text-indigo-600 p-1 rounded transition-colors">
                            <FaPlus size={12} />
                        </button>
                    </div>

                    {course.modules.length === 0 ? (
                        <div className="text-center py-8 text-gray-400">
                            <FaBook size={24} className="mx-auto mb-2 opacity-30" />
                            <p className="text-xs">No modules yet.</p>
                            <button onClick={addModule} className="mt-2 text-xs text-indigo-500 hover:underline">Add first module</button>
                        </div>
                    ) : (
                        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onModuleDragEnd}>
                            <SortableContext items={course.modules.map(m => m.id)} strategy={verticalListSortingStrategy}>
                                {course.modules.map(mod => (
                                    <SortableModule
                                        key={mod.id} mod={mod} selection={selection} sensors={sensors}
                                        onSelect={() => setSelection({ kind: 'module', modId: mod.id })}
                                        onToggle={() => toggleModule(mod.id)}
                                        onAddLesson={() => addLesson(mod.id)}
                                        onSelectLesson={lesId => setSelection({ kind: 'lesson', modId: mod.id, lesId })}
                                    />
                                ))}
                            </SortableContext>
                        </DndContext>
                    )}
                </div>

                {/* Footer actions */}
                <div className="p-3 border-t border-gray-100 space-y-2">
                    <button onClick={addModule}
                        className="flex items-center justify-center gap-2 w-full py-2 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-400 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all">
                        <FaPlus size={11} /> New Module
                    </button>
                    <button onClick={save} disabled={saving}
                        className="flex items-center justify-center gap-2 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-indigo-200 disabled:opacity-60">
                        {saving ? <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving…</> : <><FaSave size={13} /> Save Course</>}
                    </button>
                </div>
            </aside>

            {/* ── MAIN CONTENT ─────────────────────────────────────────────── */}
            <main className="flex-1 overflow-y-auto">
                <div className="max-w-3xl mx-auto px-8 py-8">

                    {/* ── SETTINGS PANEL ─────────────────────────── */}
                    {selection.kind === 'settings' && (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 mb-1">Course Settings</h2>
                                <p className="text-gray-500 text-sm">Configure the basic details and qualification requirements.</p>
                            </div>

                            {/* Cover preview */}
                            <div className="relative h-44 rounded-2xl overflow-hidden shadow-md"
                                style={course.cover_image_url ? {
                                    backgroundImage: `url(${course.cover_image_url})`, backgroundSize: 'cover', backgroundPosition: 'center'
                                } : { background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)' }}>
                                <div className="absolute inset-0 bg-black/30 flex items-end p-5">
                                    <div className="text-white">
                                        <p className="text-xs opacity-70 mb-1">COURSE COVER</p>
                                        <p className="font-bold text-lg">{course.title || 'Untitled Course'}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-5">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="col-span-2">
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Course Title *</label>
                                        <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                                            value={course.title} onChange={e => updateCourse('title', e.target.value)} placeholder="e.g. General Onboarding" />
                                    </div>
                                    <div className="col-span-2">
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Description</label>
                                        <textarea rows={3} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                                            value={course.description} onChange={e => updateCourse('description', e.target.value)} placeholder="What will learners gain?" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Status</label>
                                        <select className="w-full border border-gray-200 rounded-xl px-4 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            value={course.status} onChange={e => updateCourse('status', e.target.value)}>
                                            <option value="DRAFT">📝 Draft</option>
                                            <option value="PUBLISHED">🌍 Published</option>
                                            <option value="ARCHIVED">📦 Archived</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Audience Tags</label>
                                        <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            value={course.audience_tags.join(', ')}
                                            onChange={e => updateCourse('audience_tags', e.target.value.split(',').map(t => t.trim()).filter(Boolean))}
                                            placeholder="INTERN, EMPLOYEE, ALL" />
                                    </div>
                                    <div className="col-span-2">
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Cover Image URL</label>
                                        <input className="w-full border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            value={course.cover_image_url || ''} onChange={e => updateCourse('cover_image_url', e.target.value || null)}
                                            placeholder="https://images.unsplash.com/…" />
                                    </div>
                                </div>

                                {/* Course-level qualification */}
                                <div className="pt-4 border-t border-gray-100">
                                    <div className="flex items-center justify-between mb-3">
                                        <div>
                                            <p className="text-sm font-semibold text-gray-800">Course Pass Percentage</p>
                                            <p className="text-xs text-gray-500 mt-0.5">Default threshold for the Final Exam lesson</p>
                                        </div>
                                        <span className="text-2xl font-black text-indigo-600">{course.pass_percentage}%</span>
                                    </div>
                                    <input type="range" min={10} max={100} step={5} value={course.pass_percentage}
                                        onChange={e => updateCourse('pass_percentage', Number(e.target.value))}
                                        className="w-full accent-indigo-600" />
                                    <div className="flex justify-between text-xs text-gray-400 mt-1">
                                        <span>10%</span><span>Recommended: 70–85%</span><span>100%</span>
                                    </div>
                                </div>

                                {/* Stats */}
                                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-gray-100">
                                    {[
                                        { label: 'Modules', value: course.modules.length, color: 'text-indigo-600' },
                                        { label: 'Lessons', value: totalLessons, color: 'text-purple-600' },
                                        { label: 'Questions', value: totalQuestions, color: 'text-amber-600' },
                                    ].map(s => (
                                        <div key={s.label} className="text-center p-3 bg-gray-50 rounded-xl">
                                            <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
                                            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── MODULE PANEL ───────────────────────────── */}
                    {selection.kind === 'module' && activeMod && (
                        <div className="space-y-6">
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-1">Module Editor</p>
                                    <input
                                        className="text-3xl font-black text-gray-900 bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none transition-all w-full"
                                        value={activeMod.title}
                                        onChange={e => updateModule(activeMod.id, 'title', e.target.value)}
                                        placeholder="Module title…"
                                    />
                                </div>
                                <button onClick={() => deleteModule(activeMod.id)}
                                    className="mt-2 flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0">
                                    <FaTrash size={12} /> Delete
                                </button>
                            </div>

                            {/* Lesson type picker */}
                            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                                <p className="text-sm font-bold text-gray-700 mb-4">Add a Lesson</p>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    {Object.entries(LESSON_TYPE_META).map(([type, m]) => (
                                        <button key={type} onClick={() => addLesson(activeMod.id, type)}
                                            className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-transparent ${m.bg} hover:border-current transition-all group`}>
                                            <span className={`text-xl ${m.color} group-hover:scale-110 transition-transform`}>{m.icon}</span>
                                            <span className={`text-xs font-semibold ${m.color}`}>{m.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Existing lessons in this module */}
                            {activeMod.lessons.length > 0 && (
                                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                                    <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                                        <p className="text-sm font-bold text-gray-700">{activeMod.lessons.length} Lessons in this Module</p>
                                    </div>
                                    <div className="divide-y divide-gray-50">
                                        {activeMod.lessons.map((les, li) => {
                                            const lm = LESSON_TYPE_META[les.content.type] || LESSON_TYPE_META.video;
                                            return (
                                                <button key={les.id} onClick={() => setSelection({ kind: 'lesson', modId: activeMod.id, lesId: les.id })}
                                                    className="flex items-center gap-3 w-full px-5 py-3 hover:bg-gray-50 transition-colors text-left">
                                                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${lm.bg} ${lm.color}`}>{lm.icon}</span>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-sm font-medium text-gray-800 truncate">{les.title}</p>
                                                        <p className="text-xs text-gray-400">{lm.label}</p>
                                                    </div>
                                                    <span className="text-xs text-gray-400">#{li + 1}</span>
                                                    <FaChevronRight size={11} className="text-gray-300" />
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── LESSON PANEL ───────────────────────────── */}
                    {selection.kind === 'lesson' && activeLes && activeMod && meta && (
                        <div className="space-y-5">
                            {/* Title bar */}
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${meta.bg} ${meta.color}`}>
                                            {meta.icon} {meta.label}
                                        </span>
                                        <label className="flex items-center gap-1.5 cursor-pointer select-none">
                                            <input type="checkbox" checked={activeLes.is_mandatory}
                                                onChange={e => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, is_mandatory: e.target.checked }))}
                                                className="w-4 h-4 rounded accent-indigo-600"
                                            />
                                            <span className="text-xs font-medium text-gray-500 flex items-center gap-1">
                                                <FaLock size={9} /> Required
                                            </span>
                                        </label>
                                    </div>
                                    <input
                                        className="text-3xl font-black text-gray-900 bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none transition-all w-full"
                                        value={activeLes.title}
                                        onChange={e => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, title: e.target.value }))}
                                        placeholder="Lesson title…"
                                    />
                                </div>
                                <button onClick={() => deleteLesson(activeMod.id, activeLes.id)}
                                    className="mt-8 flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0">
                                    <FaTrash size={12} /> Delete
                                </button>
                            </div>

                            {/* Content type switcher */}
                            <div className="flex gap-1.5 p-1.5 bg-gray-100 rounded-2xl">
                                {Object.entries(LESSON_TYPE_META).map(([type, m]) => (
                                    <button key={type}
                                        onClick={() => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, content: { ...l.content, type: type as any } }))}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex-1 justify-center ${activeLes.content.type === type ? `${m.bg} ${m.color} shadow-sm` : 'text-gray-500 hover:bg-white'
                                            }`}>
                                        {m.icon} {m.label}
                                    </button>
                                ))}
                            </div>

                            {/* VIDEO */}
                            {(activeLes.content.type === 'video') && (
                                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4">
                                    <div className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                        <FaYoutube className="text-red-500" /> <FaGoogleDrive className="text-blue-500" />
                                        <span>Video Source</span>
                                    </div>
                                    <input
                                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
                                        placeholder="YouTube URL or Google Drive share link…"
                                        value={activeLes.content.url || ''}
                                        onChange={e => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, content: { ...l.content, url: e.target.value } }))}
                                    />
                                    <div className="text-xs text-gray-400 space-y-0.5">
                                        <p>✅ youtube.com/watch?v=… or youtu.be/…</p>
                                        <p>✅ drive.google.com/file/d/…/view</p>
                                    </div>
                                    {activeLes.content.url && <MediaPreview url={activeLes.content.url} type="video" />}
                                </div>
                            )}

                            {/* AUDIO */}
                            {activeLes.content.type === 'audio' && (
                                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4">
                                    <div className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                        <FaVolumeUp className="text-blue-500" /> Audio Source
                                    </div>
                                    <input
                                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                                        placeholder="MP3/OGG URL or Google Drive share link…"
                                        value={activeLes.content.url || ''}
                                        onChange={e => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, content: { ...l.content, url: e.target.value } }))}
                                    />
                                    <div className="text-xs text-gray-400">
                                        <p>✅ Direct .mp3 / .ogg / .wav links</p>
                                        <p>✅ drive.google.com/file/d/…/view</p>
                                    </div>
                                    {activeLes.content.url && <MediaPreview url={activeLes.content.url} type="audio" />}
                                </div>
                            )}

                            {/* ARTICLE / MARKDOWN */}
                            {activeLes.content.type === 'markdown' && (
                                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                                    <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gray-50">
                                        <div className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                            <FaFileAlt className="text-green-500" /> Article Content
                                        </div>
                                        <span className="text-xs text-gray-400">Markdown supported</span>
                                    </div>
                                    <textarea
                                        rows={16}
                                        className="w-full px-5 py-4 text-sm font-mono text-gray-800 outline-none resize-none"
                                        placeholder={'# Lesson Title\n\nWrite your content here using **Markdown**.\n\n## Section\n\nParagraph text...'}
                                        value={activeLes.content.text || ''}
                                        onChange={e => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, content: { ...l.content, text: e.target.value } }))}
                                    />
                                    {activeLes.content.text && (
                                        <div className="px-5 py-2 border-t border-gray-100 bg-gray-50 flex items-center gap-2">
                                            <FaEye size={11} className="text-gray-400" />
                                            <span className="text-xs text-gray-400">{activeLes.content.text.length} chars · {activeLes.content.text.split('\n').length} lines</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* QUIZ */}
                            {activeLes.content.type === 'quiz' && (
                                <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-6">
                                    <div className="flex items-center gap-2 text-sm font-bold text-amber-700 mb-5">
                                        <FaQuestionCircle /> Knowledge Check Quiz
                                        <span className="ml-auto text-xs font-normal text-gray-400">{activeLes.content.questions?.length || 0} questions</span>
                                    </div>
                                    <QuizBuilder
                                        questions={activeLes.content.questions || []}
                                        onChange={qs => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, content: { ...l.content, questions: qs } }))}
                                    />
                                </div>
                            )}

                            {/* EXAM */}
                            {activeLes.content.type === 'exam' && (
                                <div className="bg-white rounded-2xl border border-red-200 shadow-sm p-6">
                                    <div className="flex items-center gap-2 text-sm font-bold text-red-700 mb-5">
                                        <FaTrophy /> Final Qualification Exam
                                        <span className="ml-auto text-xs font-normal text-gray-400">{activeLes.content.questions?.length || 0} questions</span>
                                    </div>
                                    <QuizBuilder
                                        questions={activeLes.content.questions || []}
                                        onChange={qs => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, content: { ...l.content, questions: qs } }))}
                                        isExam
                                        passPercent={activeLes.content.pass_percentage ?? course.pass_percentage}
                                        onPassPercentChange={v => updateLesson(activeMod.id, activeLes.id, l => ({ ...l, content: { ...l.content, pass_percentage: v } }))}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                </div>
            </main>
        </div>
    );
};

export default CourseEditor;
