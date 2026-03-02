import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { FaPlus, FaSave, FaTrash, FaGripVertical, FaBook, FaPuzzlePiece, FaFileAlt, FaVideo, FaVolumeUp, FaQuestionCircle, FaTrophy } from 'react-icons/fa';
import { v4 as uuidv4 } from 'uuid';

import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface LessonContent {
    type: string;
    url?: string | null;
    text?: string | null;
    questions?: any[];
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
    lessons: Lesson[];
}

interface CourseUpdate {
    title: string;
    description: string;
    type: string;
    audience_tags: string[];
    status: string;
    cover_image_url: string | null;
    modules: Module[];
}

type Selection =
    | { type: 'course' }
    | { type: 'module', id: string | number }
    | { type: 'lesson', moduleId: string | number, id: string | number };

const SortableItemSidebar = ({ id, title, icon, isActive, onClick, subItems = [] }: any) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

    return (
        <div ref={setNodeRef} style={style} className="mb-1">
            <div
                onClick={onClick}
                className={`flex items-center p-2 rounded-md cursor-pointer transition-colors ${isActive ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-gray-100 text-gray-700'
                    }`}
            >
                <div className="mr-2 cursor-move opacity-40 hover:opacity-90" {...attributes} {...listeners}>
                    <FaGripVertical size={12} />
                </div>
                <span className="mr-2 shrink-0">{icon}</span>
                <span className="text-sm font-medium truncate flex-1">{title}</span>
            </div>
            {subItems.length > 0 && (
                <div className="ml-6 mt-1 space-y-1">
                    {subItems}
                </div>
            )}
        </div>
    );
};

const CourseEditor: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [course, setCourse] = useState<CourseUpdate>({
        title: '', description: '', type: 'OPTIONAL', audience_tags: [], status: 'DRAFT', cover_image_url: null, modules: []
    });
    const [selection, setSelection] = useState<Selection>({ type: 'course' });

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor)
    );

    useEffect(() => {
        const fetchCourse = async () => {
            try {
                const res = await api.get('/courses');
                const found = res.data.find((c: any) => c.id === Number(id));
                if (found) {
                    setCourse({
                        title: found.title,
                        description: found.description,
                        type: found.type,
                        audience_tags: found.audience_tags || [],
                        status: found.status,
                        cover_image_url: found.cover_image_url || null,
                        modules: found.modules || []
                    });
                } else {
                    navigate('/manage/courses');
                }
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        };
        fetchCourse();
    }, [id, navigate]);

    const handleSave = async () => {
        try {
            await api.put(`/courses/${id}`, course);
            alert('Saved successfully!');
            navigate('/manage/courses');
        } catch (e) {
            console.error(e);
            alert('Failed to save');
        }
    };

    // Tree Management
    const addModule = () => {
        const newId = uuidv4();
        setCourse({ ...course, modules: [...course.modules, { id: newId, title: 'New Module', lessons: [] }] });
        setSelection({ type: 'module', id: newId });
    };

    const addLesson = (moduleId: string | number) => {
        const newId = uuidv4();
        setCourse({
            ...course,
            modules: course.modules.map(mod => {
                if (mod.id === moduleId) {
                    return {
                        ...mod,
                        lessons: [...mod.lessons, { id: newId, title: 'New Lesson', is_mandatory: false, content: { type: 'video', url: '', text: '', questions: [] } }]
                    };
                }
                return mod;
            })
        });
        setSelection({ type: 'lesson', moduleId, id: newId });
    };

    const deleteModule = (modId: string | number) => {
        if (!confirm("Delete module and all its lessons?")) return;
        setCourse({ ...course, modules: course.modules.filter(m => m.id !== modId) });
        if (selection.type === 'module' && selection.id === modId) setSelection({ type: 'course' });
    };

    const deleteLesson = (moduleId: string | number, lessonId: string | number) => {
        setCourse({
            ...course,
            modules: course.modules.map(mod => {
                if (mod.id === moduleId) {
                    return { ...mod, lessons: mod.lessons.filter(l => l.id !== lessonId) };
                }
                return mod;
            })
        });
        if (selection.type === 'lesson' && selection.id === lessonId) setSelection({ type: 'module', id: moduleId });
    };

    const updateCourseField = (field: keyof CourseUpdate, value: any) => {
        setCourse({ ...course, [field]: value });
    };

    const updateModuleField = (modId: string | number, field: string, value: any) => {
        setCourse({
            ...course,
            modules: course.modules.map(m => m.id === modId ? { ...m, [field]: value } : m)
        });
    };

    const updateLessonField = (modId: string | number, lesId: string | number, fieldPath: string, value: any) => {
        setCourse({
            ...course,
            modules: course.modules.map(mod => {
                if (mod.id === modId) {
                    return {
                        ...mod,
                        lessons: mod.lessons.map(les => {
                            if (les.id === lesId) {
                                if (fieldPath.startsWith('content.')) {
                                    const field = fieldPath.split('.')[1];
                                    return { ...les, content: { ...les.content, [field]: value } };
                                }
                                return { ...les, [fieldPath]: value };
                            }
                            return les;
                        })
                    };
                }
                return mod;
            })
        });
    };

    // Drag and Drop
    const onModuleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (active.id !== over?.id) {
            setCourse((prev) => {
                const oldIndex = prev.modules.findIndex((m) => m.id === active.id);
                const newIndex = prev.modules.findIndex((m) => m.id === over?.id);
                return { ...prev, modules: arrayMove(prev.modules, oldIndex, newIndex) };
            });
        }
    };

    const onLessonDragEnd = (modId: string | number, event: DragEndEvent) => {
        const { active, over } = event;
        if (active.id !== over?.id) {
            setCourse((prev) => ({
                ...prev,
                modules: prev.modules.map(mod => {
                    if (mod.id === modId) {
                        const oldIndex = mod.lessons.findIndex((l) => l.id === active.id);
                        const newIndex = mod.lessons.findIndex((l) => l.id === over?.id);
                        return { ...mod, lessons: arrayMove(mod.lessons, oldIndex, newIndex) };
                    }
                    return mod;
                })
            }));
        }
    };

    // Rendering Editors
    const renderCourseEditor = () => (
        <div className="space-y-6 animate-in fade-in duration-300">
            <h2 className="text-xl font-bold text-gray-800">General Course Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Course Title</label>
                    <input
                        type="text"
                        className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                        value={course.title}
                        onChange={e => updateCourseField('title', e.target.value)}
                    />
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Status</label>
                    <select
                        className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                        value={course.status}
                        onChange={e => updateCourseField('status', e.target.value)}
                    >
                        <option value="DRAFT">Draft</option>
                        <option value="PUBLISHED">Published</option>
                        <option value="ARCHIVED">Archived</option>
                    </select>
                </div>
                <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                    <textarea
                        className="w-full border border-gray-300 rounded-lg p-2.5 h-32 focus:ring-2 focus:ring-blue-500 outline-none"
                        value={course.description}
                        onChange={e => updateCourseField('description', e.target.value)}
                    ></textarea>
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Type</label>
                    <select
                        className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                        value={course.type}
                        onChange={e => updateCourseField('type', e.target.value)}
                    >
                        <option value="OPTIONAL">Optional</option>
                        <option value="MANDATORY">Mandatory</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Audience Tags (comma separated)</label>
                    <input
                        type="text"
                        className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                        value={course.audience_tags.join(', ')}
                        onChange={e => updateCourseField('audience_tags', e.target.value.split(',').map((t: string) => t.trim()).filter(Boolean))}
                    />
                </div>
                <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Cover Image URL</label>
                    <input
                        type="text"
                        className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="https://images.unsplash.com/..."
                        value={course.cover_image_url || ''}
                        onChange={e => updateCourseField('cover_image_url', e.target.value)}
                    />
                    {course.cover_image_url && <img src={course.cover_image_url} alt="Preview" className="mt-4 h-48 w-full object-cover rounded-xl shadow-inner border border-gray-100" />}
                </div>
            </div>
        </div>
    );

    const renderModuleEditor = (modId: string | number) => {
        const mod = course.modules.find(m => m.id === modId);
        if (!mod) return null;
        return (
            <div className="space-y-6 animate-in fade-in duration-300">
                <div className="flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-800">Module: {mod.title}</h2>
                    <Button variant="ghost" className="text-red-500" onClick={() => deleteModule(modId)}>
                        <FaTrash className="mr-2" /> Delete Module
                    </Button>
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Module Title</label>
                    <input
                        type="text"
                        className="text-2xl font-bold w-full border-b-2 border-transparent focus:border-blue-500 outline-none py-2 bg-transparent"
                        value={mod.title}
                        onChange={e => updateModuleField(modId, 'title', e.target.value)}
                    />
                </div>
                <div className="p-8 border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center text-gray-500 text-center">
                    <FaPuzzlePiece size={48} className="mb-4 opacity-20" />
                    <p>This module contains {mod.lessons.length} lessons.</p>
                    <Button variant="outline" size="sm" className="mt-4" onClick={() => addLesson(modId)}>
                        <FaPlus className="mr-2" /> Add Lesson
                    </Button>
                </div>
            </div>
        );
    };

    const renderLessonEditor = (modId: string | number, lesId: string | number) => {
        const mod = course.modules.find(m => m.id === modId);
        const les = mod?.lessons.find(l => l.id === lesId);
        if (!les) return null;

        return (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                <div className="flex justify-between items-center">
                    <BadgeIcon type={les.content.type} />
                    <Button variant="ghost" className="text-red-500" onClick={() => deleteLesson(modId, lesId)}>
                        <FaTrash className="mr-2" /> Delete Lesson
                    </Button>
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Lesson Title</label>
                    <input
                        type="text"
                        className="text-2xl font-bold w-full border-b-2 border-transparent focus:border-blue-500 outline-none py-2 bg-transparent"
                        value={les.title}
                        onChange={e => updateLessonField(modId, lesId, 'title', e.target.value)}
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Content Type</label>
                        <select
                            className="w-full border border-gray-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                            value={les.content.type}
                            onChange={e => updateLessonField(modId, lesId, 'content.type', e.target.value)}
                        >
                            <option value="video">Video</option>
                            <option value="audio">Audio</option>
                            <option value="markdown">Markdown</option>
                            <option value="test">Quiz</option>
                            <option value="exam">Final Exam</option>
                        </select>
                    </div>
                    <div className="flex items-center pt-6">
                        <label className="flex items-center space-x-3 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                checked={les.is_mandatory}
                                onChange={e => updateLessonField(modId, lesId, 'is_mandatory', e.target.checked)}
                            />
                            <span className="text-sm font-medium text-gray-700">Required to complete course</span>
                        </label>
                    </div>
                </div>

                {/* Content Specific Editors */}
                {les.content.type === 'markdown' && (
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Content (Markdown)</label>
                        <textarea
                            className="w-full border border-gray-300 rounded-lg p-4 h-64 font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder="# Lesson Content\nAdd your content here..."
                            value={les.content.text || ''}
                            onChange={e => updateLessonField(modId, lesId, 'content.text', e.target.value)}
                        ></textarea>
                    </div>
                )}

                {(les.content.type === 'video' || les.content.type === 'audio') && (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Source URL (Cloud-Native)</label>
                            <input
                                type="text"
                                className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                                placeholder="Paste YouTube, Vimeo, MP3, or Video URL..."
                                value={les.content.url || ''}
                                onChange={e => updateLessonField(modId, lesId, 'content.url', e.target.value)}
                            />
                        </div>
                        {les.content.url && (
                            <div className="rounded-xl overflow-hidden border border-gray-200 bg-black aspect-video flex items-center justify-center">
                                {les.content.url.includes('youtube.com') || les.content.url.includes('youtu.be') ? (
                                    <iframe
                                        width="100%" height="100%"
                                        src={les.content.url.replace('watch?v=', 'embed/').split('&')[0].replace('youtu.be/', 'youtube.com/embed/')}
                                        title="YouTube video player" frameBorder="0"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen>
                                    </iframe>
                                ) : les.content.url.match(/\.(jpeg|jpg|gif|png)$/) != null ? (
                                    <img src={les.content.url} alt="Preview" className="max-h-full object-contain" />
                                ) : (
                                    <div className="text-white text-center p-8">
                                        <FaVideo size={48} className="mx-auto mb-4 opacity-50" />
                                        <p className="text-sm opacity-70">Media preview for external URL</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {(les.content.type === 'test' || les.content.type === 'exam') && (
                    <div className="p-6 bg-blue-50 rounded-2xl border border-blue-100">
                        <div className="flex items-center mb-4 text-blue-800">
                            <FaQuestionCircle className="mr-2" />
                            <h3 className="font-bold">Assessment Configuration</h3>
                        </div>
                        <textarea
                            className="w-full border border-blue-200 rounded-xl p-4 h-48 font-mono text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder='[{"q":"What is React?","options":["Lib","Framework"],"answer":"Lib"}]'
                            defaultValue={JSON.stringify(les.content.questions || [])}
                            onBlur={e => {
                                try {
                                    const parsed = JSON.parse(e.target.value);
                                    updateLessonField(modId, lesId, 'content.questions', parsed);
                                } catch (err) { }
                            }}
                        ></textarea>
                        <p className="text-xs text-blue-500 mt-2">Enter questions as a JSON array of objects.</p>
                    </div>
                )}
            </div>
        );
    };

    if (loading) return <div className="p-8 text-center text-gray-500 animate-pulse">Loading Course Architecture...</div>;

    return (
        <MainLayout>
            <div className="flex flex-col h-[calc(100vh-8rem)]">
                {/* Header Area */}
                <div className="flex justify-between items-center mb-6 shrink-0">
                    <div className="flex items-center space-x-4 text-gray-400">
                        <h1 className="text-2xl font-bold text-gray-900">{course.title || 'Untitled Course'}</h1>
                        <span className="bg-gray-200 h-6 w-px"></span>
                        <div className="flex items-center space-x-2 text-sm">
                            <span className="font-semibold text-gray-500">{course.status}</span>
                            <span>•</span>
                            <span>{course.modules.length} Modules</span>
                        </div>
                    </div>
                    <div className="flex space-x-3">
                        <Button variant="ghost" onClick={() => navigate('/manage/courses')}>Discard</Button>
                        <Button variant="primary" onClick={handleSave} className="shadow-lg shadow-blue-200">
                            <FaSave className="mr-2" /> Save Architecture
                        </Button>
                    </div>
                </div>

                {/* Main Split Layout */}
                <div className="flex-1 flex overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xl shadow-gray-100">
                    {/* Left Sidebar: Tree Navigation */}
                    <div className="w-80 border-r border-gray-100 flex flex-col bg-gray-50/50">
                        <div className="p-4 border-b border-gray-100 bg-white">
                            <Button
                                variant={selection.type === 'course' ? 'primary' : 'ghost'}
                                fullWidth
                                className="justify-start text-sm"
                                onClick={() => setSelection({ type: 'course' })}
                            >
                                <FaBook className="mr-3" /> General Settings
                            </Button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                            <div className="flex justify-between items-center mb-4 px-2">
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Curriculum</h3>
                                <button onClick={addModule} className="text-blue-500 hover:text-blue-700 p-1">
                                    <FaPlus size={14} />
                                </button>
                            </div>

                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onModuleDragEnd}>
                                <SortableContext items={course.modules.map(m => m.id)} strategy={verticalListSortingStrategy}>
                                    {course.modules.map((mod) => (
                                        <SortableItemSidebar
                                            key={mod.id}
                                            id={mod.id}
                                            title={mod.title}
                                            icon={<FaPuzzlePiece size={14} />}
                                            isActive={selection.type === 'module' && selection.id === mod.id}
                                            onClick={() => setSelection({ type: 'module', id: mod.id })}
                                            subItems={
                                                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => onLessonDragEnd(mod.id, e)}>
                                                    <SortableContext items={mod.lessons.map(l => l.id)} strategy={verticalListSortingStrategy}>
                                                        {mod.lessons.map(les => (
                                                            <SortableItemSidebar
                                                                key={les.id}
                                                                id={les.id}
                                                                title={les.title}
                                                                icon={<LessonIcon type={les.content.type} />}
                                                                isActive={selection.type === 'lesson' && selection.id === les.id}
                                                                onClick={(e: any) => { e.stopPropagation(); setSelection({ type: 'lesson', moduleId: mod.id, id: les.id }); }}
                                                            />
                                                        ))}
                                                    </SortableContext>
                                                </DndContext>
                                            }
                                        />
                                    ))}
                                </SortableContext>
                            </DndContext>
                        </div>

                        <div className="p-4 border-t border-gray-100">
                            <Button variant="outline" fullWidth size="sm" onClick={addModule}>
                                <FaPlus className="mr-2" /> New Module
                            </Button>
                        </div>
                    </div>

                    {/* Right Area: Focused Content Editor */}
                    <div className="flex-1 overflow-y-auto p-12 bg-white relative">
                        <div className="max-w-3xl mx-auto h-full">
                            {selection.type === 'course' && renderCourseEditor()}
                            {selection.type === 'module' && renderModuleEditor(selection.id)}
                            {selection.type === 'lesson' && renderLessonEditor(selection.moduleId, selection.id)}
                        </div>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
};

const LessonIcon = ({ type }: { type: string }) => {
    switch (type) {
        case 'video': return <FaVideo size={10} />;
        case 'audio': return <FaVolumeUp size={10} />;
        case 'markdown': return <FaFileAlt size={10} />;
        case 'test': return <FaQuestionCircle size={10} />;
        default: return <FaBook size={10} />;
    }
};

const BadgeIcon = ({ type }: { type: string }) => {
    const commonClasses = "flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider";
    switch (type) {
        case 'video': return <span className={`${commonClasses} bg-purple-100 text-purple-700`}><FaVideo /> <span>Video Lecture</span></span>;
        case 'audio': return <span className={`${commonClasses} bg-blue-100 text-blue-700`}><FaVolumeUp /> <span>Audio Podcast</span></span>;
        case 'markdown': return <span className={`${commonClasses} bg-green-100 text-green-700`}><FaFileAlt /> <span>Reading Material</span></span>;
        case 'test': return <span className={`${commonClasses} bg-yellow-100 text-yellow-700`}><FaQuestionCircle /> <span>Knowledge Check</span></span>;
        case 'exam': return <span className={`${commonClasses} bg-red-100 text-red-700`}><FaTrophy /> <span>Final Certification</span></span>;
        default: return <span className={commonClasses}>Lesson</span>;
    }
};

export default CourseEditor;
