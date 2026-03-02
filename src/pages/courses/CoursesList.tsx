import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'react-toastify';
import { FaBookOpen, FaClock, FaStar } from 'react-icons/fa';

interface Course {
    id: number;
    title: string;
    description: string;
    author_id: string;
    current_user_enrollment?: any;
}

const CoursesList: React.FC = () => {
    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();

    useEffect(() => {
        fetchCourses();
    }, []);

    const fetchCourses = async () => {
        try {
            const res = await api.get('/courses');
            setCourses(res.data);
        } catch (error) {
            console.error('Failed to load courses', error);
            toast.error('Failed to load courses.');
        } finally {
            setLoading(false);
        }
    };

    const handleEnroll = async (courseId: number) => {
        try {
            await api.post(`/courses/${courseId}/enroll`);
            toast.success('Successfully enrolled!');
            fetchCourses(); // refresh
        } catch (error: any) {
            toast.error(error.response?.data?.detail || 'Enrollment failed.');
        }
    };

    const isEnrolled = (course: Course) => {
        return !!course.current_user_enrollment;
    };

    if (loading) return <MainLayout><div className="p-8 text-center text-gray-500">Loading courses...</div></MainLayout>;

    return (
        <MainLayout>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Course Library</h1>
                    <p className="text-gray-500 text-sm mt-1">Browse and enroll in available training programs.</p>
                </div>
                {user?.role !== 'EMPLOYEE' && user?.role !== 'INTERN' && (
                    <Button variant="outline">Create New Course</Button>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courses.map((course) => (
                    <Card key={course.id} hoverable className="flex flex-col h-full">
                        {/* Thumbnail Placeholder */}
                        <div className="h-40 bg-gradient-to-r from-blue-100 to-blue-200 flex items-center justify-center text-blue-500">
                            <FaBookOpen size={48} className="opacity-50" />
                        </div>

                        <div className="p-5 flex flex-col flex-1">
                            <div className="flex justify-between items-start mb-2">
                                <Badge variant={isEnrolled(course) ? 'success' : 'gray'}>
                                    {isEnrolled(course) ? 'Enrolled' : 'Available'}
                                </Badge>
                                <div className="flex items-center text-yellow-500 text-sm font-medium">
                                    <FaStar className="mr-1" /> 4.8
                                </div>
                            </div>

                            <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2">{course.title}</h3>
                            <p className="text-sm text-gray-600 mb-4 flex-1 line-clamp-3">{course.description}</p>

                            <div className="flex items-center text-xs text-gray-500 mb-4 space-x-4">
                                <span className="flex items-center"><FaClock className="mr-1" /> 2h 30m</span>
                                <span className="flex items-center"><FaBookOpen className="mr-1" /> 5 Lessons</span>
                            </div>

                            {isEnrolled(course) ? (
                                <Button variant="primary" fullWidth className="mt-auto">Continue Learning</Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    fullWidth
                                    className="mt-auto block"
                                    onClick={() => handleEnroll(course.id)}
                                    disabled={user?.role !== 'EMPLOYEE' && user?.role !== 'INTERN'}
                                >
                                    {user?.role === 'EMPLOYEE' || user?.role === 'INTERN' ? 'Enroll Now' : 'View Course'}
                                </Button>
                            )}
                        </div>
                    </Card>
                ))}
            </div>
        </MainLayout>
    );
};

export default CoursesList;
