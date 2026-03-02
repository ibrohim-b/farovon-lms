import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import ProgressBar from '../../components/common/ProgressBar';
import Badge from '../../components/common/Badge';
import api from '../../services/api';
import {
    FaUsers, FaBook, FaCheckCircle, FaChartLine,
    FaUserGraduate, FaSearch, FaFilter, FaArrowUp, FaArrowDown
} from 'react-icons/fa';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend
);

interface OverviewStats {
    total_users: number;
    total_courses: number;
    total_enrollments: number;
    completed_count: number;
    active_count: number;
    avg_progress: number;
}

interface CourseAnalytic {
    id: number;
    title: string;
    student_count: number;
    avg_progress: number;
    completed_count: number;
    completion_rate: number;
}

interface UserCourseProgress {
    course_id: number;
    course_title: string;
    progress: number;
    status: string;
}

interface UserAnalytic {
    id: string;
    name: string;
    role: string;
    total_enrolled: number;
    avg_progress: number;
    completed_count: number;
    courses: UserCourseProgress[];
}

const Analytics: React.FC = () => {
    const [overview, setOverview] = useState<OverviewStats | null>(null);
    const [coursesData, setCoursesData] = useState<CourseAnalytic[]>([]);
    const [usersData, setUsersData] = useState<UserAnalytic[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'courses' | 'users'>('overview');
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [ovRes, courseRes, userRes] = await Promise.all([
                    api.get('/analytics/overview'),
                    api.get('/analytics/courses'),
                    api.get('/analytics/users')
                ]);
                setOverview(ovRes.data);
                setCoursesData(courseRes.data);
                setUsersData(userRes.data);
            } catch (error) {
                console.error("Failed to fetch analytics", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    if (loading) {
        return (
            <MainLayout>
                <div className="flex items-center justify-center h-full min-h-[400px]">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
                </div>
            </MainLayout>
        );
    }

    const filteredUsers = usersData.filter(u =>
        u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.id.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredCourses = coursesData.filter(c =>
        c.title.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const renderOverview = () => {
        if (!overview) return null;

        const pieData = {
            labels: ['Completed', 'Active (In Progress)', 'Not Started'],
            datasets: [
                {
                    data: [
                        overview.completed_count,
                        overview.active_count,
                        overview.total_enrollments - overview.completed_count - overview.active_count
                    ],
                    backgroundColor: ['#10B981', '#3B82F6', '#94A3B8'],
                    borderWidth: 0,
                },
            ],
        };

        const barData = {
            labels: coursesData.map(c => c.title.substring(0, 15) + (c.title.length > 15 ? '...' : '')),
            datasets: [
                {
                    label: 'Enrollments',
                    data: coursesData.map(c => c.student_count),
                    backgroundColor: '#6366F1',
                },
                {
                    label: 'Completions',
                    data: coursesData.map(c => c.completed_count),
                    backgroundColor: '#10B981',
                }
            ],
        };

        return (
            <div className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-indigo-100 text-indigo-600 rounded-lg"><FaUsers size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Users</p>
                            <p className="text-2xl font-bold">{overview.total_users}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-blue-100 text-blue-600 rounded-lg"><FaBook size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Active Courses</p>
                            <p className="text-2xl font-bold">{overview.total_courses}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-green-100 text-green-600 rounded-lg"><FaCheckCircle size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Overall Completions</p>
                            <p className="text-2xl font-bold">{overview.completed_count}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-amber-100 text-amber-600 rounded-lg"><FaChartLine size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Avg. Progress</p>
                            <p className="text-2xl font-bold">{overview.avg_progress}%</p>
                        </div>
                    </Card>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Card className="lg:col-span-2 p-6">
                        <h3 className="text-lg font-bold mb-4">Course Performance Overview</h3>
                        <div className="h-[300px]">
                            <Bar options={{ responsive: true, maintainAspectRatio: false }} data={barData} />
                        </div>
                    </Card>
                    <Card className="p-6">
                        <h3 className="text-lg font-bold mb-4">Enrollment Status</h3>
                        <div className="h-[300px] flex items-center justify-center">
                            <Pie data={pieData} />
                        </div>
                    </Card>
                </div>
            </div>
        );
    };

    const renderCoursesTable = () => (
        <Card className="overflow-hidden">
            <div className="p-4 border-b flex justify-between items-center">
                <h3 className="font-bold">Per-Course Analytics</h3>
                <div className="relative w-64">
                    <FaSearch className="absolute left-3 top-3 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search courses..."
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 bg-gray-50 text-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                        <tr>
                            <th className="px-6 py-4">Course Title</th>
                            <th className="px-6 py-4 text-center">Enrollments</th>
                            <th className="px-6 py-4">Avg. Progress</th>
                            <th className="px-6 py-4 text-center">Completions</th>
                            <th className="px-6 py-4">Success Rate</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {filteredCourses.map(course => (
                            <tr key={course.id} className="hover:bg-gray-50 transition-colors text-sm">
                                <td className="px-6 py-4 font-semibold text-gray-900">{course.title}</td>
                                <td className="px-6 py-4 text-center">{course.student_count}</td>
                                <td className="px-6 py-4 min-w-[150px]">
                                    <div className="flex items-center space-x-2">
                                        <ProgressBar progress={course.avg_progress} height="h-2" showText={false} />
                                        <span className="text-xs font-bold text-gray-600">{course.avg_progress}%</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-center">{course.completed_count}</td>
                                <td className="px-6 py-4">
                                    <Badge variant={course.completion_rate > 70 ? 'success' : course.completion_rate > 30 ? 'warning' : 'gray'}>
                                        {course.completion_rate}%
                                    </Badge>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    );

    const renderUsersTable = () => (
        <div className="space-y-4">
            <Card className="p-4 flex justify-between items-center">
                <h3 className="font-bold">User Learning Progress</h3>
                <div className="relative w-72">
                    <FaSearch className="absolute left-3 top-3 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by student name or ID..."
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 bg-gray-50 text-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </Card>

            <div className="grid grid-cols-1 gap-4">
                {filteredUsers.map(user => (
                    <Card key={user.id} className="p-0 overflow-hidden">
                        <div className="p-4 bg-gray-50 flex flex-wrap justify-between items-center border-b">
                            <div className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold">
                                    {user.name.charAt(0)}
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-900">{user.name}</h4>
                                    <p className="text-xs text-gray-500">ID: {user.id} • {user.role}</p>
                                </div>
                            </div>
                            <div className="flex space-x-6 text-sm">
                                <div className="text-center">
                                    <p className="text-gray-500">Total Enrolled</p>
                                    <p className="font-bold">{user.total_enrolled}</p>
                                </div>
                                <div className="text-center">
                                    <p className="text-gray-500">Completed</p>
                                    <p className="font-bold text-green-600">{user.completed_count}</p>
                                </div>
                                <div className="text-center w-32">
                                    <p className="text-gray-500">Avg. Progress</p>
                                    <div className="mt-1">
                                        <div className="flex items-center justify-center space-x-2">
                                            <span className="font-bold text-indigo-600">{user.avg_progress}%</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {user.courses.map(c => (
                                <div key={c.course_id} className="border rounded-lg p-3 text-sm flex flex-col justify-between h-full bg-white shadow-sm">
                                    <div className="mb-2">
                                        <h5 className="font-semibold text-gray-800 line-clamp-1">{c.course_title}</h5>
                                        <Badge
                                            size="sm"
                                            variant={c.status === 'COMPLETED' ? 'success' : c.status === 'IN_PROGRESS' ? 'warning' : 'gray'}
                                            className="mt-1"
                                        >
                                            {c.status.replace('_', ' ')}
                                        </Badge>
                                    </div>
                                    <div className="mt-auto">
                                        <ProgressBar progress={c.progress} height="h-1.5" showText={false} />
                                        <p className="text-[10px] text-gray-400 mt-1 uppercase font-bold tracking-tighter">Current Progress: {c.progress}%</p>
                                    </div>
                                </div>
                            ))}
                            {user.courses.length === 0 && (
                                <p className="col-span-full text-center text-gray-400 py-4 italic">No courses assigned or enrolled.</p>
                            )}
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );

    return (
        <MainLayout>
            <div className="flex flex-col h-full space-y-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Platform Analytics</h1>
                    <p className="text-gray-500">Real-time performance and student progress tracking.</p>
                </div>

                {/* Tabs */}
                <div className="flex space-x-1 p-1 bg-gray-100 rounded-xl w-fit">
                    <button
                        onClick={() => { setActiveTab('overview'); setSearchTerm(''); }}
                        className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'overview' ? 'bg-white shadow text-indigo-600' : 'text-gray-500 hover:text-gray-800'}`}
                    >
                        Overview
                    </button>
                    <button
                        onClick={() => { setActiveTab('courses'); setSearchTerm(''); }}
                        className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'courses' ? 'bg-white shadow text-indigo-600' : 'text-gray-500 hover:text-gray-800'}`}
                    >
                        Courses
                    </button>
                    <button
                        onClick={() => { setActiveTab('users'); setSearchTerm(''); }}
                        className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'users' ? 'bg-white shadow text-indigo-600' : 'text-gray-500 hover:text-gray-800'}`}
                    >
                        Students
                    </button>
                </div>

                <div className="flex-1">
                    {activeTab === 'overview' && renderOverview()}
                    {activeTab === 'courses' && renderCoursesTable()}
                    {activeTab === 'users' && renderUsersTable()}
                </div>
            </div>
        </MainLayout>
    );
};

export default Analytics;
