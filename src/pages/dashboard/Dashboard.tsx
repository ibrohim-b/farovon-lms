import React, { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { useMotivation } from '../../hooks/useMotivation';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import ProgressBar from '../../components/common/ProgressBar';
import Badge from '../../components/common/Badge';
import { FaMedal, FaClock, FaExclamationTriangle } from 'react-icons/fa';
import api from '../../services/api';
import Button from '../../components/common/Button';

import GTokenBalance from '../../components/common/GTokenBalance';

interface Enrollment {
    user_id: string;
    course_id: number;
    status: string;
    is_mandatory: boolean;
    progress?: number;
    deadline?: string | null;
    missed_deadline?: boolean;
}

interface Course {
    id: number;
    title: string;
    description: string;
    author_id: string;
    current_user_enrollment?: Enrollment | null;
}

interface AnalyticsData {
    total_users: number;
    total_courses: number;
    total_enrollments: number;
    completed_count: number;
    active_count: number;
}

const Dashboard: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { achievements } = useMotivation();
    const [courses, setCourses] = useState<Course[]>([]);
    const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const coursesResponse = await api.get('/courses');
                setCourses(coursesResponse.data);

                if (user?.role === 'HR' || user?.role === 'ADMIN') {
                    const analyticsResponse = await api.get('/analytics/overview');
                    setAnalytics(analyticsResponse.data);
                }
            } catch (error) {
                console.error("Failed to fetch data", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [user?.role]);

    const enrollInCourse = async (courseId: number) => {
        try {
            await api.post(`/courses/${courseId}/enroll`);
            // Optimistic update
            setCourses(courses.map(c => {
                if (c.id === courseId) {
                    return {
                        ...c,
                        current_user_enrollment: {
                            user_id: user?.id || '',
                            course_id: courseId,
                            status: 'NOT_STARTED',
                            is_mandatory: false,
                            progress: 0
                        }
                    }
                }
                return c;
            }));
        } catch (error) {
            console.error("Failed to enroll", error);
        }
    }

    const formatDeadline = (deadline: string) => {
        const d = new Date(deadline);
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const renderStudentDashboard = () => {
        const mandatoryCourses = courses.filter(c => c.current_user_enrollment?.is_mandatory && (c.current_user_enrollment.progress ?? 0) < 100);
        const myLearningCourses = courses.filter(c => c.current_user_enrollment && (!c.current_user_enrollment.is_mandatory || (c.current_user_enrollment.progress ?? 0) === 100));
        const catalogCourses = courses.filter(c => !c.current_user_enrollment);

        return (
            <div className="space-y-6" id="tour-dashboard">
                {/* Welcome Banner */}
                <div className="bg-gradient-to-r from-blue-600 to-blue-400 rounded-xl p-8 text-white shadow-md relative overflow-hidden">
                    <div className="relative z-10">
                        <h1 className="text-3xl font-bold mb-2">Welcome back, {user?.name}!</h1>
                        <p className="text-blue-100 max-w-xl">
                            You're doing great. Continue your development path to unlock more skills and rewards.
                        </p>
                    </div>
                    <div className="absolute top-0 right-0 -mt-10 -mr-10 opacity-20">
                        <FaMedal size={200} />
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Content Area (2/3) */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Mandatory Training Section */}
                        <div id="tour-mandatory">
                            <h2 className="text-xl font-bold text-gray-800 mb-4">Mandatory Training</h2>
                            {mandatoryCourses.length > 0 ? (
                                <div className="space-y-4">
                                    {mandatoryCourses.map((course) => (
                                        <Card key={course.id} className="p-5 border-l-4 border-l-red-500">
                                            <div className="flex justify-between items-start mb-4">
                                                <div>
                                                    <h3 className="font-semibold text-gray-800 text-lg">{course.title}</h3>
                                                    <p className="text-sm text-gray-500 line-clamp-1">{course.description}</p>
                                                    <div className="flex items-center gap-2 mt-2">
                                                        <Badge variant="danger" size="sm">Required</Badge>
                                                        <span className="text-[10px] font-bold text-gray-400">{(course.current_user_enrollment?.progress ?? 0)}% COMPLETE</span>
                                                    </div>
                                                    {course.current_user_enrollment?.deadline && (
                                                        <div className={`flex items-center gap-1.5 text-xs font-semibold mt-2 ${course.current_user_enrollment.missed_deadline ? 'text-red-600' : 'text-amber-600'}`}>
                                                            {course.current_user_enrollment.missed_deadline
                                                                ? <><FaExclamationTriangle size={10} /> Missed deadline · {formatDeadline(course.current_user_enrollment.deadline)}</>
                                                                : <><FaClock size={10} /> Due: {formatDeadline(course.current_user_enrollment.deadline)}</>
                                                            }
                                                        </div>
                                                    )}
                                                </div>
                                                <Button size="sm" variant="primary" onClick={() => navigate(`/courses/${course.id}/learn`)}>
                                                    {(course.current_user_enrollment?.progress ?? 0) > 0 ? "Continue →" : "Start →"}
                                                </Button>
                                            </div>
                                            <ProgressBar progress={course.current_user_enrollment?.progress ?? 0} height="h-1" showText={false} color="bg-red-500" />
                                        </Card>
                                    ))}
                                </div>
                            ) : (
                                <Card className="p-6 text-center bg-gray-50 text-gray-500">
                                    No mandatory training assigned right now. You're all caught up!
                                </Card>
                            )}
                        </div>

                        {/* My Learning Section */}
                        {myLearningCourses.length > 0 && (
                            <div className="pt-6 border-t" id="tour-my-learning">
                                <h2 className="text-xl font-bold text-gray-800 mb-4">My Learning</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {myLearningCourses.map(course => (
                                        <Card key={course.id} hoverable className="p-5 flex flex-col justify-between h-full">
                                            <div>
                                                <h3 className="font-semibold text-gray-800 mb-2">{course.title}</h3>
                                                <p className="text-sm text-gray-500 line-clamp-2 mb-2">{course.description}</p>
                                                {course.current_user_enrollment?.deadline && (
                                                    <div className={`flex items-center gap-1.5 text-[10px] font-semibold mb-3 ${course.current_user_enrollment.missed_deadline ? 'text-red-600' : 'text-amber-600'}`}>
                                                        {course.current_user_enrollment.missed_deadline
                                                            ? <><FaExclamationTriangle size={9} /> Missed deadline</>
                                                            : <><FaClock size={9} /> Due: {formatDeadline(course.current_user_enrollment.deadline)}</>
                                                        }
                                                    </div>
                                                )}
                                            </div>
                                            <div className="mt-auto">
                                                <ProgressBar progress={course.current_user_enrollment?.progress ?? 0} height="h-1.5" showText={false} color={(course.current_user_enrollment?.progress ?? 0) === 100 ? "bg-green-500" : "bg-blue-500"} />
                                                <p className="text-xs text-gray-500 mt-2">{(course.current_user_enrollment?.progress ?? 0) === 100 ? 'Completed' : `Progress: ${(course.current_user_enrollment?.progress ?? 0)}%`}</p>
                                                <Button size="sm" variant="outline" fullWidth className="mt-3" onClick={() => navigate(`/courses/${course.id}/learn`)}>
                                                    {(course.current_user_enrollment?.progress ?? 0) === 100 ? 'Review' : 'Continue'}
                                                </Button>
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Browse Catalog Section */}
                        <div id="tour-catalog" className="pt-6 border-t">
                            <h2 className="text-xl font-bold text-gray-800 mb-4">Browse Catalog</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {catalogCourses.map(course => (
                                    <Card key={course.id} hoverable className="p-5 flex flex-col justify-between h-full">
                                        <div>
                                            <h3 className="font-semibold text-gray-800 mb-2">{course.title}</h3>
                                            <p className="text-sm text-gray-500 line-clamp-2 mb-4">{course.description}</p>
                                        </div>
                                        <Button size="sm" variant="primary" fullWidth className="mt-auto" onClick={() => enrollInCourse(course.id)}>Enroll Now</Button>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Motivation Sidebar (1/3) */}
                    <div className="space-y-6" id="tour-sidebar-profile">
                        {/* Points Card */}
                        <Card className="p-6 text-center">
                            <h3 className="text-gray-500 font-medium mb-4">Your Balance</h3>
                            <div className="flex justify-center mb-4">
                                <GTokenBalance variant="large" />
                            </div>
                            <p className="text-xs text-gray-500 mt-2 bg-gray-50 py-2 rounded-lg">
                                Complete lessons and pass exams to earn more points!
                            </p>
                            <Button variant="primary" fullWidth className="mt-6" onClick={() => navigate('/rewards')}>
                                Visit Rewards Shop →
                            </Button>
                        </Card>

                        {/* Achievements Preview */}
                        <Card className="p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-gray-800">Recent Achievements</h3>
                                <a href="/profile" className="text-sm text-blue-600 hover:underline">View All</a>
                            </div>
                            <div className="space-y-4">
                                {achievements.slice(0, 3).map((ach) => (
                                    <div key={ach.id} className="flex items-center space-x-3 p-2 bg-gray-50 rounded-lg">
                                        <div className="text-2xl">{ach.icon}</div>
                                        <div>
                                            <p className="font-semibold text-sm text-gray-800">{ach.title}</p>
                                            <p className="text-xs text-gray-500 line-clamp-1">{ach.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>


                    </div>
                </div>
            </div>
        );
    };

    const renderMentorDashboard = () => {
        const isHR = user?.role === 'HR';
        const stats = isHR && analytics ? [
            { label: 'Total Users', value: analytics.total_users, color: 'bg-blue-500' },
            { label: 'Total Courses', value: analytics.total_courses, color: 'bg-purple-500' },
            { label: 'Completed', value: analytics.completed_count, color: 'bg-green-500' },
            { label: 'Active Enrollments', value: analytics.active_count, color: 'bg-yellow-500' },
        ] : [
            { label: 'My Courses', value: courses.length, color: 'bg-blue-500' },
            { label: 'Total Enrolled', value: courses.length * 5, color: 'bg-purple-500' },
            { label: 'Completed', value: 3, color: 'bg-green-500' },
            { label: 'Pending Review', value: 1, color: 'bg-yellow-500' },
        ];

        return (
            <div className="space-y-6">
                {/* Welcome Banner */}
                <div className="bg-gradient-to-r from-indigo-600 to-purple-500 rounded-xl p-8 text-white shadow-md relative overflow-hidden">
                    <div className="relative z-10">
                        <h1 className="text-3xl font-bold mb-2">{isHR ? 'HR Dashboard' : 'Mentor Portal'}</h1>
                        <p className="text-indigo-100">{isHR ? 'Monitor team learning and development.' : 'Manage your courses and track student progress.'}</p>
                    </div>
                    <div className="absolute top-0 right-0 -mt-8 -mr-8 opacity-20"><FaMedal size={180} /></div>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {stats.map(stat => (
                        <Card key={stat.label} className="p-5 flex flex-col items-center text-center">
                            <div className={`w-12 h-12 ${stat.color} rounded-full flex items-center justify-center text-white font-bold text-xl mb-3`}>{stat.value}</div>
                            <p className="text-sm text-gray-600 font-medium">{stat.label}</p>
                        </Card>
                    ))}
                </div>

                {/* Published Courses */}
                <div>
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold text-gray-800">{isHR ? 'All Courses' : 'Your Courses'}</h2>
                        <div className="flex gap-3 items-center">
                            {isHR && <Button size="sm" variant="outline" onClick={() => navigate('/admin/analytics')}>View Analytics →</Button>}
                            <a href="/manage/courses" className="text-sm text-blue-600 hover:underline font-medium">Manage all →</a>
                        </div>
                    </div>
                    {courses.length === 0 ? (
                        <Card className="p-8 text-center bg-gray-50 border-dashed">
                            <p className="text-gray-500">No courses yet. <a href="/manage/courses" className="text-blue-600 hover:underline">Create your first course</a>.</p>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {courses.slice(0, 4).map(course => (
                                <Card key={course.id} className="p-5">
                                    <h3 className="font-semibold text-gray-800 truncate mb-1">{course.title}</h3>
                                    <p className="text-sm text-gray-500 line-clamp-2 mb-3">{course.description}</p>
                                    <div className="flex justify-between items-center">
                                        <Badge variant="gray" size="sm">{course.author_id === user?.id ? 'Your Course' : 'Shared'}</Badge>
                                        <a href={`/courses/${course.id}/edit`} className="text-xs text-blue-600 hover:underline">Edit →</a>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const renderAdminDashboard = () => {
        const stats = analytics ? [
            { label: 'Total Courses', value: analytics.total_courses, color: 'bg-blue-500' },
            { label: 'Active Users', value: analytics.total_users, color: 'bg-green-500' },
            { label: 'Total Enrollments', value: analytics.total_enrollments, color: 'bg-yellow-500' },
            { label: 'Completed', value: analytics.completed_count, color: 'bg-purple-500' },
        ] : [
            { label: 'Total Courses', value: courses.length, color: 'bg-blue-500' },
            { label: 'Active Users', value: 0, color: 'bg-green-500' },
            { label: 'Total Enrollments', value: 0, color: 'bg-yellow-500' },
            { label: 'Completed', value: 0, color: 'bg-purple-500' },
        ];

        return (
            <div className="space-y-6">
                {/* Welcome Banner */}
                <div className="bg-gradient-to-r from-gray-800 to-gray-600 rounded-xl p-8 text-white shadow-md relative overflow-hidden">
                    <div className="relative z-10">
                        <h1 className="text-3xl font-bold mb-2">Admin Dashboard</h1>
                        <p className="text-gray-300">Full system overview and control panel.</p>
                    </div>
                    <div className="absolute top-0 right-0 -mt-8 -mr-8 opacity-10"><FaMedal size={180} /></div>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {stats.map(stat => (
                        <Card key={stat.label} className="p-5 flex flex-col items-center text-center">
                            <div className={`w-12 h-12 ${stat.color} rounded-full flex items-center justify-center text-white font-bold text-xl mb-3`}>{stat.value}</div>
                            <p className="text-sm text-gray-600 font-medium">{stat.label}</p>
                        </Card>
                    ))}
                </div>

                {/* Quick Actions */}
                <div>
                    <h2 className="text-xl font-bold text-gray-800 mb-4">Quick Actions</h2>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {[
                            { label: 'View Analytics', href: '/admin/analytics', desc: 'Detailed platform analytics and reports.' },
                            { label: 'Manage Users', href: '/admin/users', desc: 'Add, edit, or remove platform users.' },
                            { label: 'Course Library', href: '/courses', desc: 'Browse all published courses.' },
                            { label: 'Create Course', href: '/manage/courses', desc: 'Build a new training course.' },
                        ].map(action => (
                            <a key={action.label} href={action.href}>
                                <Card hoverable className="p-5 h-full">
                                    <h3 className="font-bold text-gray-800 mb-2">{action.label}</h3>
                                    <p className="text-sm text-gray-500">{action.desc}</p>
                                </Card>
                            </a>
                        ))}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <MainLayout>
            {!loading && (user?.role === 'EMPLOYEE' || user?.role === 'INTERN') && renderStudentDashboard()}
            {!loading && (user?.role === 'MENTOR' || user?.role === 'HR') && renderMentorDashboard()}
            {!loading && user?.role === 'ADMIN' && renderAdminDashboard()}
        </MainLayout>
    );
};

export default Dashboard;
