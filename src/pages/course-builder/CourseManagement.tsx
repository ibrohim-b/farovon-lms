import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';
import { FaEdit, FaCopy, FaTrash, FaPlus } from 'react-icons/fa';

interface Course {
    id: number;
    title: string;
    type: string;
    audience_tags: string[];
    status: string;
    author_id: string;
    enrolled: string[];
}

const CourseManagement: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [courses, setCourses] = useState<Course[]>([]);
    const [filter, setFilter] = useState<'ALL' | 'MINE'>(user?.role === 'ADMIN' ? 'ALL' : 'MINE');
    const [loading, setLoading] = useState(true);

    const fetchCourses = async () => {
        try {
            setLoading(true);
            const res = await api.get('/courses');
            setCourses(res.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCourses();
    }, []);

    const handleDuplicate = async (id: number) => {
        try {
            await api.post(`/courses/${id}/duplicate`);
            fetchCourses();
        } catch (e) {
            console.error(e);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Are you sure you want to delete this course?")) return;
        try {
            await api.delete(`/courses/${id}`);
            fetchCourses();
        } catch (e) {
            console.error(e);
        }
    };

    const createCourse = async () => {
        try {
            const res = await api.post('/courses', {
                title: "New Course",
                description: "Course Description",
                type: "OPTIONAL",
                audience_tags: [],
                status: "DRAFT"
            });
            navigate(`/courses/${res.data.id}/edit`);
        } catch (e) {
            console.error(e);
        }
    };

    const filteredCourses = courses.filter(c => {
        if (filter === 'MINE') return c.author_id === user?.id;
        return true; // ALL
    });

    return (
        <MainLayout>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Course Management</h1>
                    <p className="text-gray-500">Create, edit, and manage your training programs.</p>
                </div>
                <Button onClick={createCourse} variant="primary">
                    <FaPlus className="mr-2 inline" /> New Course
                </Button>
            </div>

            <Card className="p-6">
                <div className="flex space-x-4 mb-6">
                    <Button
                        variant={filter === 'MINE' ? 'primary' : 'outline'}
                        onClick={() => setFilter('MINE')}
                        size="sm"
                    >
                        My Courses
                    </Button>
                    {user?.role === 'ADMIN' && (
                        <Button
                            variant={filter === 'ALL' ? 'primary' : 'outline'}
                            onClick={() => setFilter('ALL')}
                            size="sm"
                        >
                            All Courses
                        </Button>
                    )}
                </div>

                {loading ? (
                    <div className="text-center py-8">Loading...</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Title</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type / Status</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Audience</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Enrollment</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {filteredCourses.map(course => (
                                    <tr key={course.id}>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{course.title}</div>
                                            <div className="text-sm text-gray-500">By {course.author_id}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex flex-col space-y-1 items-start">
                                                <Badge variant={course.type === 'MANDATORY' ? 'danger' : 'primary'} size="sm">{course.type}</Badge>
                                                <Badge variant={course.status === 'PUBLISHED' ? 'success' : 'gray'} size="sm">{course.status}</Badge>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {course.audience_tags.length ? course.audience_tags.join(', ') : 'All'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {course.enrolled.length} users
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <div className="flex justify-end space-x-2">
                                                <button onClick={() => navigate(`/courses/${course.id}/edit`)} className="text-blue-600 hover:text-blue-900" title="Edit">
                                                    <FaEdit size={18} />
                                                </button>
                                                <button onClick={() => handleDuplicate(course.id)} className="text-gray-600 hover:text-gray-900" title="Duplicate">
                                                    <FaCopy size={18} />
                                                </button>
                                                <button onClick={() => handleDelete(course.id)} className="text-red-600 hover:text-red-900" title="Delete">
                                                    <FaTrash size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredCourses.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                                            No courses found matching your criteria.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </MainLayout>
    );
};

export default CourseManagement;
