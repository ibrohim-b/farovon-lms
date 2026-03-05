import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import ProgressBar from '../../components/common/ProgressBar';
import Badge from '../../components/common/Badge';
import api from '../../services/api';
import {
    FaUsers, FaBook, FaCheckCircle, FaChartLine,
    FaSearch, FaExclamationTriangle, FaClock, FaTimesCircle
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
    missed_deadline_count: number;
    total_quiz_attempts: number;
    failed_quiz_attempts: number;
}

interface CourseAnalytic {
    id: number;
    title: string;
    student_count: number;
    avg_progress: number;
    completed_count: number;
    completion_rate: number;
    missed_deadline_count: number;
    failed_quiz_count: number;
}

interface UserCourseProgress {
    course_id: number;
    course_title: string;
    progress: number;
    status: string;
    is_mandatory: boolean;
    deadline?: string | null;
    missed_deadline: boolean;
    failed_quiz_count: number;
}

interface UserAnalytic {
    id: string;
    name: string;
    role: string;
    total_enrolled: number;
    avg_progress: number;
    completed_count: number;
    missed_deadline_count: number;
    failed_quiz_count: number;
    courses: UserCourseProgress[];
}

interface QuizFailure {
    user_id: string;
    user_name: string;
    course_id: number;
    course_title: string;
    lesson_id: number;
    lesson_title: string;
    lesson_type: string;
    attempts: number;
    best_score: number;
    passed: boolean;
}

interface ShopAnalytic {
    total_approved: number;
    total_rejected: number;
    total_pending: number;
    total_points_spent: number;
    top_items?: { name: string; count: number; revenue: number }[];
    history?: { id: number; user_name: string; item_name: string; cost: number; status: string; created_at: string }[];
}

const Analytics: React.FC = () => {
    const [overview, setOverview] = useState<OverviewStats | null>(null);
    const [coursesData, setCoursesData] = useState<CourseAnalytic[]>([]);
    const [usersData, setUsersData] = useState<UserAnalytic[]>([]);
    const [quizFailures, setQuizFailures] = useState<QuizFailure[]>([]);
    const [shopData, setShopData] = useState<ShopAnalytic | null>(null);
    const [forumData, setForumData] = useState<any>(null);
    const [faqAiData, setFaqAiData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'courses' | 'users' | 'failures' | 'shop' | 'forums' | 'faq-ai'>('overview');
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [ovRes, courseRes, userRes, failureRes, shopRes, forumRes, faqAiRes] = await Promise.all([
                    api.get('/analytics/overview'),
                    api.get('/analytics/courses'),
                    api.get('/analytics/users'),
                    api.get('/analytics/quiz-failures'),
                    api.get('/gamification/admin/shop-analytics'),
                    api.get('/analytics/forums'),
                    api.get('/analytics/faq-ai'),
                ]);
                setOverview(ovRes.data);
                setCoursesData(courseRes.data);
                setUsersData(userRes.data);
                setQuizFailures(failureRes.data);
                setShopData(shopRes.data);
                setForumData(forumRes.data);
                setFaqAiData(faqAiRes.data);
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

    const filteredFailures = quizFailures.filter(f =>
        f.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.course_title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.lesson_title.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const formatDeadline = (deadline: string) => {
        const d = new Date(deadline);
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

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

                {/* Additional stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-red-100 text-red-600 rounded-lg"><FaClock size={22} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Missed Deadlines</p>
                            <p className="text-2xl font-bold text-red-600">{overview.missed_deadline_count}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-orange-100 text-orange-600 rounded-lg"><FaTimesCircle size={22} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Failed Quiz Attempts</p>
                            <p className="text-2xl font-bold text-orange-600">{overview.failed_quiz_attempts}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-purple-100 text-purple-600 rounded-lg"><FaExclamationTriangle size={22} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Quiz Attempts</p>
                            <p className="text-2xl font-bold">{overview.total_quiz_attempts}</p>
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
                            <th className="px-6 py-4 text-center">Missed Deadlines</th>
                            <th className="px-6 py-4 text-center">Failed Tests</th>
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
                                <td className="px-6 py-4 text-center">
                                    {course.missed_deadline_count > 0
                                        ? <span className="font-bold text-red-500 flex items-center justify-center gap-1"><FaClock size={11} />{course.missed_deadline_count}</span>
                                        : <span className="text-gray-300">—</span>
                                    }
                                </td>
                                <td className="px-6 py-4 text-center">
                                    {course.failed_quiz_count > 0
                                        ? <span className="font-bold text-orange-500 flex items-center justify-center gap-1"><FaTimesCircle size={11} />{course.failed_quiz_count}</span>
                                        : <span className="text-gray-300">—</span>
                                    }
                                </td>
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
                                <div className="text-center">
                                    <p className="text-gray-500">Avg. Progress</p>
                                    <p className="font-bold text-indigo-600">{user.avg_progress}%</p>
                                </div>
                                {user.missed_deadline_count > 0 && (
                                    <div className="text-center">
                                        <p className="text-gray-500">Missed Deadlines</p>
                                        <p className="font-bold text-red-600 flex items-center gap-1 justify-center">
                                            <FaClock size={11} />{user.missed_deadline_count}
                                        </p>
                                    </div>
                                )}
                                {user.failed_quiz_count > 0 && (
                                    <div className="text-center">
                                        <p className="text-gray-500">Failed Tests</p>
                                        <p className="font-bold text-orange-600 flex items-center gap-1 justify-center">
                                            <FaTimesCircle size={11} />{user.failed_quiz_count}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {user.courses.map(c => (
                                <div key={c.course_id} className="border rounded-lg p-3 text-sm flex flex-col justify-between h-full bg-white shadow-sm">
                                    <div className="mb-2">
                                        <h5 className="font-semibold text-gray-800 line-clamp-1">{c.course_title}</h5>
                                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                                            <Badge
                                                size="sm"
                                                variant={c.status === 'COMPLETED' ? 'success' : c.status === 'IN_PROGRESS' ? 'warning' : 'gray'}
                                            >
                                                {c.status.replace('_', ' ')}
                                            </Badge>
                                            {c.is_mandatory && <Badge size="sm" variant="danger">Required</Badge>}
                                            {c.failed_quiz_count > 0 && (
                                                <Badge size="sm" variant="danger">
                                                    {c.failed_quiz_count} Failed
                                                </Badge>
                                            )}
                                        </div>
                                        {c.deadline && (
                                            <p className={`text-[11px] font-semibold mt-1.5 flex items-center gap-1 ${c.missed_deadline ? 'text-red-500' : 'text-amber-500'}`}>
                                                {c.missed_deadline ? <FaExclamationTriangle size={9} /> : <FaClock size={9} />}
                                                {c.missed_deadline ? 'Missed: ' : 'Due: '}{formatDeadline(c.deadline)}
                                            </p>
                                        )}
                                    </div>
                                    <div className="mt-auto">
                                        <ProgressBar progress={c.progress} height="h-1.5" showText={false} />
                                        <p className="text-[10px] text-gray-400 mt-1 uppercase font-bold tracking-tighter">Progress: {c.progress}%</p>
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

    const renderFailuresTable = () => (
        <Card className="overflow-hidden">
            <div className="p-4 border-b flex justify-between items-center">
                <div>
                    <h3 className="font-bold">Failed Quiz & Exam Attempts</h3>
                    <p className="text-xs text-gray-400 mt-0.5">Students who failed at least once, sorted by most attempts.</p>
                </div>
                <div className="relative w-64">
                    <FaSearch className="absolute left-3 top-3 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search..."
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 bg-gray-50 text-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>
            {filteredFailures.length === 0 ? (
                <div className="text-center py-16 text-gray-400">
                    <FaCheckCircle size={40} className="mx-auto mb-3 text-green-300" />
                    <p className="font-medium">No failed attempts recorded yet.</p>
                    <p className="text-sm mt-1 opacity-60">Attempts will appear here once students take quizzes or exams.</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                            <tr>
                                <th className="px-6 py-4">Student</th>
                                <th className="px-6 py-4">Course</th>
                                <th className="px-6 py-4">Lesson / Test</th>
                                <th className="px-6 py-4 text-center">Type</th>
                                <th className="px-6 py-4 text-center">Attempts</th>
                                <th className="px-6 py-4 text-center">Best Score</th>
                                <th className="px-6 py-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredFailures.map((f, i) => (
                                <tr key={i} className="hover:bg-gray-50 transition-colors text-sm">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs shrink-0">
                                                {f.user_name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="font-semibold text-gray-900">{f.user_name}</p>
                                                <p className="text-[11px] text-gray-400">{f.user_id}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-gray-600 max-w-[160px] truncate">{f.course_title}</td>
                                    <td className="px-6 py-4 font-medium text-gray-800 max-w-[160px] truncate">{f.lesson_title}</td>
                                    <td className="px-6 py-4 text-center">
                                        <Badge variant={f.lesson_type === 'EXAM' ? 'danger' : 'warning'} size="sm">
                                            {f.lesson_type}
                                        </Badge>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={`font-bold ${f.attempts >= 3 ? 'text-red-600' : f.attempts >= 2 ? 'text-amber-600' : 'text-gray-700'}`}>
                                            {f.attempts}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={`font-bold text-lg ${f.best_score >= 70 ? 'text-green-600' : f.best_score >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                                            {f.best_score}%
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        {f.passed
                                            ? <Badge variant="success" size="sm">Eventually Passed</Badge>
                                            : <Badge variant="danger" size="sm">Still Failing</Badge>
                                        }
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Card>
    );

    const failureCount = quizFailures.filter(f => !f.passed).length;

    const renderShopAnalytics = () => {
        if (!shopData) return null;
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-indigo-100 text-indigo-600 rounded-lg"><FaChartLine size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Points Spent</p>
                            <p className="text-2xl font-bold font-mono">⚡ {(shopData.total_points_spent || 0).toLocaleString()}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-amber-100 text-amber-600 rounded-lg"><FaClock size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Pending Requests</p>
                            <p className="text-2xl font-bold text-amber-600">{shopData.total_pending || 0}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-green-100 text-green-600 rounded-lg"><FaCheckCircle size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Approved Requests</p>
                            <p className="text-2xl font-bold text-green-600">{shopData.total_approved || 0}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-red-100 text-red-600 rounded-lg"><FaTimesCircle size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Rejected Requests</p>
                            <p className="text-2xl font-bold text-red-600">{shopData.total_rejected || 0}</p>
                        </div>
                    </Card>
                </div>

                <Card className="p-6">
                    <h3 className="text-lg font-bold mb-4">Top Redeemed Items</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                                <tr>
                                    <th className="px-6 py-4">Item Name</th>
                                    <th className="px-6 py-4 text-center">Requests</th>
                                    <th className="px-6 py-4 text-center">Total Points</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {shopData.top_items?.map((item: any, idx: number) => (
                                    <tr key={idx} className="hover:bg-gray-50 transition-colors text-sm">
                                        <td className="px-6 py-4 font-semibold text-gray-900">{item.name}</td>
                                        <td className="px-6 py-4 text-center">{item.count}</td>
                                        <td className="px-6 py-4 text-center">⚡ {item.revenue.toLocaleString()}</td>
                                    </tr>
                                ))}
                                {(!shopData.top_items || shopData.top_items.length === 0) && (
                                    <tr>
                                        <td colSpan={3} className="px-6 py-8 text-center text-gray-400 italic">
                                            No shop redemptions recorded yet.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Card className="p-6">
                    <h3 className="text-lg font-bold mb-4">Recent Purchase History</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                                <tr>
                                    <th className="px-6 py-4">User</th>
                                    <th className="px-6 py-4">Item</th>
                                    <th className="px-6 py-4 text-center">Cost</th>
                                    <th className="px-6 py-4 text-center">Status</th>
                                    <th className="px-6 py-4 text-center">Date</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {shopData.history?.map((entry) => (
                                    <tr key={entry.id} className="hover:bg-gray-50 transition-colors text-sm">
                                        <td className="px-6 py-4 font-semibold text-gray-900">{entry.user_name}</td>
                                        <td className="px-6 py-4 text-gray-600">{entry.item_name}</td>
                                        <td className="px-6 py-4 text-center font-mono">⚡ {entry.cost}</td>
                                        <td className="px-6 py-4 text-center">
                                            <Badge variant={
                                                entry.status === 'APPROVED' ? 'success' :
                                                    entry.status === 'PENDING' ? 'warning' : 'danger'
                                            }>
                                                {entry.status}
                                            </Badge>
                                        </td>
                                        <td className="px-6 py-4 text-center text-gray-400 text-xs">
                                            {new Date(entry.created_at).toLocaleDateString()}
                                        </td>
                                    </tr>
                                ))}
                                {(!shopData.history || shopData.history.length === 0) && (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-8 text-center text-gray-400 italic">
                                            No purchase history found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        );
    };

    const renderForumAnalytics = () => {
        if (!forumData) return null;
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-indigo-100 text-indigo-600 rounded-lg"><FaUsers size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Forums</p>
                            <p className="text-2xl font-bold">{forumData.total_forums}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-blue-100 text-blue-600 rounded-lg"><FaBook size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Threads</p>
                            <p className="text-2xl font-bold">{forumData.total_threads}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-green-100 text-green-600 rounded-lg"><FaCheckCircle size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Replies</p>
                            <p className="text-2xl font-bold">{forumData.total_replies}</p>
                        </div>
                    </Card>
                </div>

                <Card className="p-6">
                    <h3 className="text-lg font-bold mb-4">Top Forums</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                                <tr>
                                    <th className="px-6 py-4">Forum Name</th>
                                    <th className="px-6 py-4 text-center">Threads</th>
                                    <th className="px-6 py-4 text-center">Replies</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {forumData.top_forums.map((f: any) => (
                                    <tr key={f.id} className="hover:bg-gray-50 transition-colors text-sm">
                                        <td className="px-6 py-4 font-semibold text-gray-900">{f.name}</td>
                                        <td className="px-6 py-4 text-center">{f.thread_count}</td>
                                        <td className="px-6 py-4 text-center">{f.reply_count}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        );
    };

    const renderFaqAiAnalytics = () => {
        if (!faqAiData) return null;
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-indigo-100 text-indigo-600 rounded-lg"><FaBook size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total FAQs</p>
                            <p className="text-2xl font-bold">{faqAiData.total_faqs}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-green-100 text-green-600 rounded-lg"><FaCheckCircle size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Published FAQs</p>
                            <p className="text-2xl font-bold">{faqAiData.published_faqs}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-amber-100 text-amber-600 rounded-lg"><FaSearch size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Suggestions</p>
                            <p className="text-2xl font-bold">{faqAiData.total_suggestions}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4">
                        <div className="p-3 bg-purple-100 text-purple-600 rounded-lg"><FaChartLine size={24} /></div>
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Merged Threads</p>
                            <p className="text-2xl font-bold">{faqAiData.total_merged_threads}</p>
                        </div>
                    </Card>
                </div>

                <h3 className="text-lg font-bold mt-8 mb-4">Suggestion Breakdown</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="p-4 flex items-center space-x-4 border-l-4 border-amber-500">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Pending</p>
                            <p className="text-2xl font-bold text-amber-600">{faqAiData.pending_suggestions}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4 border-l-4 border-green-500">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Approved</p>
                            <p className="text-2xl font-bold text-green-600">{faqAiData.approved_suggestions}</p>
                        </div>
                    </Card>
                    <Card className="p-4 flex items-center space-x-4 border-l-4 border-red-500">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Rejected</p>
                            <p className="text-2xl font-bold text-red-600">{faqAiData.rejected_suggestions}</p>
                        </div>
                    </Card>
                </div>
            </div>
        );
    };

    return (
        <MainLayout>
            <div className="flex flex-col h-full space-y-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Platform Analytics</h1>
                    <p className="text-gray-500">Real-time performance and student progress tracking.</p>
                </div>

                {/* Tabs */}
                <div className="flex space-x-1 p-1 bg-gray-100 rounded-xl w-fit flex-wrap">
                    {([
                        { key: 'overview', label: 'Overview' },
                        { key: 'courses', label: 'Courses' },
                        { key: 'users', label: 'Students' },
                        { key: 'failures', label: `Test Failures${failureCount > 0 ? ` (${failureCount})` : ''}` },
                        { key: 'shop', label: 'Shop Performance' },
                        { key: 'forums', label: 'Forum Analytics' },
                        { key: 'faq-ai', label: 'FAQ AI Analytics' },
                    ] as const).map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => { setActiveTab(tab.key); setSearchTerm(''); }}
                            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === tab.key
                                ? 'bg-white shadow text-indigo-600'
                                : tab.key === 'failures' && failureCount > 0
                                    ? 'text-red-500 hover:text-red-700'
                                    : 'text-gray-500 hover:text-gray-800'
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex-1">
                    {activeTab === 'overview' && renderOverview()}
                    {activeTab === 'courses' && renderCoursesTable()}
                    {activeTab === 'users' && renderUsersTable()}
                    {activeTab === 'failures' && renderFailuresTable()}
                    {activeTab === 'shop' && renderShopAnalytics()}
                    {activeTab === 'forums' && renderForumAnalytics()}
                    {activeTab === 'faq-ai' && renderFaqAiAnalytics()}
                </div>
            </div>
        </MainLayout>
    );
};

export default Analytics;
