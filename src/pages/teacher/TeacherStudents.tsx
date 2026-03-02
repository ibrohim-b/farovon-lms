import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import ProgressBar from '../../components/common/ProgressBar';
import Badge from '../../components/common/Badge';
import api from '../../services/api';
import { FaUserGraduate } from 'react-icons/fa';

interface Enrollment {
    user_id: string;
    course_id: number;
    is_mandatory: boolean;
    progress: number;
}

interface User {
    id: string;
    name: string;
    email?: string;
    role: string;
}

const TeacherStudents: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const res = await api.get('/admin/users');
                setUsers(res.data.filter((u: User) => u.role === 'EMPLOYEE' || u.role === 'INTERN'));
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        };
        fetchUsers();
    }, []);

    return (
        <MainLayout>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Students & Learners</h1>
                    <p className="text-gray-500 mt-1">Monitor the progress of employees enrolled in your courses.</p>
                </div>
            </div>

            {loading ? (
                <div className="text-center p-8 text-gray-500 animate-pulse">Loading students...</div>
            ) : users.length === 0 ? (
                <Card className="p-12 text-center bg-gray-50 border-dashed">
                    <FaUserGraduate size={48} className="mx-auto mb-4 text-gray-300" />
                    <h2 className="text-lg font-medium text-gray-700">No students yet</h2>
                    <p className="text-gray-500 mt-2">When employees enroll in your courses, they will appear here.</p>
                </Card>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {users.map(user => (
                        <Card key={user.id} className="p-5">
                            <div className="flex items-center space-x-4 mb-4">
                                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0">
                                    {user.name.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-semibold text-gray-800 truncate">{user.name}</h3>
                                    <Badge variant={user.role === 'INTERN' ? 'warning' : 'primary'} size="sm">{user.role}</Badge>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs text-gray-500 mb-1">
                                    <span>Course Progress</span>
                                    <span>40%</span>
                                </div>
                                <ProgressBar progress={40} height="h-1.5" showText={false} color="bg-blue-500" />
                            </div>
                        </Card>
                    ))}
                </div>
            )}
        </MainLayout>
    );
};

export default TeacherStudents;
