import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FaUserCheck, FaUserTimes, FaSearch, FaShieldAlt, FaRegCheckCircle, FaClock } from 'react-icons/fa';

interface User {
    id: string;
    name: string;
    email?: string;
    role: string;
}

interface Enrollment {
    user_id: string;
    course_id: number;
    is_mandatory: boolean;
    assigned_by?: string;
    progress: number;
    deadline?: string | null;
    missed_deadline?: boolean;
}

interface AssignCourseModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: number;
    courseTitle: string;
}

const ROLE_COLORS: Record<string, string> = {
    ADMIN: 'bg-red-100 text-red-700',
    HR: 'bg-purple-100 text-purple-700',
    MENTOR: 'bg-indigo-100 text-indigo-700',
    EMPLOYEE: 'bg-blue-100 text-blue-700',
    INTERN: 'bg-green-100 text-green-700',
};

const AssignCourseModal: React.FC<AssignCourseModalProps> = ({
    isOpen,
    onClose,
    courseId,
    courseTitle,
}) => {
    const [users, setUsers] = useState<User[]>([]);
    const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
    const [loading, setLoading] = useState(true);
    const [assigning, setAssigning] = useState<string | null>(null);
    const [unassigning, setUnassigning] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [isMandatory, setIsMandatory] = useState(true);
    const [roleFilter, setRoleFilter] = useState<string>('ALL');
    const [deadlineWeeks, setDeadlineWeeks] = useState<number | ''>('');

    const fetchData = async () => {
        setLoading(true);
        try {
            const [usersRes, enrollmentsRes] = await Promise.all([
                api.get('/users'),
                api.get(`/admin/courses/${courseId}/enrollments`),
            ]);
            setUsers(usersRes.data);
            setEnrollments(enrollmentsRes.data);
        } catch (err) {
            toast.error('Failed to load users.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) fetchData();
    }, [isOpen, courseId]);

    const getEnrollment = (userId: string) =>
        enrollments.find(e => e.user_id === userId);

    const handleAssign = async (userId: string) => {
        setAssigning(userId);
        try {
            const enrollment = getEnrollment(userId);
            const newMandatory = enrollment ? !enrollment.is_mandatory || isMandatory : isMandatory;

            await api.post('/admin/assign', {
                user_id: userId,
                course_id: courseId,
                is_mandatory: newMandatory,
                deadline_weeks: newMandatory && deadlineWeeks ? Number(deadlineWeeks) : undefined,
            });
            toast.success(`Course assigned to user!`);
            await fetchData();
        } catch (err: any) {
            toast.error(err.response?.data?.detail || 'Assignment failed.');
        } finally {
            setAssigning(null);
        }
    };

    const handleUnassign = async (userId: string) => {
        setUnassigning(userId);
        try {
            await api.delete('/admin/assign', {
                params: { user_id: userId, course_id: courseId },
            });
            toast.success('User unassigned from course.');
            await fetchData();
        } catch (err: any) {
            toast.error(err.response?.data?.detail || 'Unassignment failed.');
        } finally {
            setUnassigning(null);
        }
    };

    const ROLES = ['ALL', 'INTERN', 'EMPLOYEE', 'MENTOR', 'HR', 'ADMIN'];

    const filteredUsers = users.filter(u => {
        const matchSearch =
            u.name.toLowerCase().includes(search.toLowerCase()) ||
            u.id.toLowerCase().includes(search.toLowerCase()) ||
            (u.email || '').toLowerCase().includes(search.toLowerCase());
        const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
        return matchSearch && matchRole;
    });

    const enrolledCount = enrollments.length;
    const mandatoryCount = enrollments.filter(e => e.is_mandatory).length;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Assign Course`} size="xl">
            <div className="space-y-5">
                {/* Course Banner */}
                <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl p-4 text-white">
                    <p className="text-xs font-semibold uppercase tracking-widest text-blue-200 mb-1">Assigning to</p>
                    <h3 className="font-bold text-lg">{courseTitle}</h3>
                    <div className="flex gap-4 mt-2 text-sm text-blue-100">
                        <span>📚 {enrolledCount} enrolled</span>
                        <span>🔒 {mandatoryCount} mandatory</span>
                    </div>
                </div>

                {/* Mandatory Toggle */}
                <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <FaShieldAlt className="text-amber-500 shrink-0" size={20} />
                    <div className="flex-1">
                        <p className="text-sm font-semibold text-amber-800">Assignment Type</p>
                        <p className="text-xs text-amber-600">Mandatory assignments appear in the learner's required training queue.</p>
                    </div>
                    <div className="flex bg-white border border-amber-200 rounded-lg overflow-hidden shrink-0">
                        <button
                            className={`px-3 py-1.5 text-sm font-medium transition-colors ${isMandatory ? 'bg-red-500 text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                            onClick={() => setIsMandatory(true)}
                        >
                            Mandatory
                        </button>
                        <button
                            className={`px-3 py-1.5 text-sm font-medium transition-colors ${!isMandatory ? 'bg-blue-500 text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                            onClick={() => setIsMandatory(false)}
                        >
                            Optional
                        </button>
                    </div>
                </div>

                {/* Deadline Input (only for mandatory) */}
                {isMandatory && (
                    <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                        <FaClock className="text-blue-500 shrink-0" size={18} />
                        <div className="flex-1">
                            <p className="text-sm font-semibold text-blue-800">Completion Deadline</p>
                            <p className="text-xs text-blue-600">Set a time limit for completing this course. Leave empty for no deadline.</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <input
                                type="number"
                                min={1}
                                max={52}
                                placeholder="—"
                                value={deadlineWeeks}
                                onChange={e => setDeadlineWeeks(e.target.value ? parseInt(e.target.value) : '')}
                                className="w-16 px-3 py-1.5 text-sm text-center border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            />
                            <span className="text-sm text-blue-700 font-medium">weeks</span>
                        </div>
                    </div>
                )}

                {/* Filters */}
                <div className="flex gap-3">
                    <div className="relative flex-1">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                        <input
                            type="text"
                            placeholder="Search by name, ID, or email..."
                            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex bg-gray-100 rounded-lg p-1 gap-1">
                        {ROLES.map(role => (
                            <button
                                key={role}
                                onClick={() => setRoleFilter(role)}
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${roleFilter === role
                                    ? 'bg-white text-blue-600 shadow-sm'
                                    : 'text-gray-500 hover:text-gray-700'
                                    }`}
                            >
                                {role}
                            </button>
                        ))}
                    </div>
                </div>

                {/* User List */}
                {loading ? (
                    <div className="text-center py-12 text-gray-500">
                        <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-3" />
                        Loading users...
                    </div>
                ) : (
                    <div className="overflow-y-auto max-h-80 -mx-1 space-y-1 pr-1">
                        {filteredUsers.length === 0 ? (
                            <div className="text-center py-10 text-gray-400">
                                <FaSearch size={32} className="mx-auto mb-3 opacity-30" />
                                <p>No users match your search.</p>
                            </div>
                        ) : (
                            filteredUsers.map(user => {
                                const enrollment = getEnrollment(user.id);
                                const isAssigned = !!enrollment;
                                const isLoadingUser = assigning === user.id || unassigning === user.id;

                                return (
                                    <div
                                        key={user.id}
                                        className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${isAssigned
                                            ? 'bg-blue-50 border-blue-100'
                                            : 'bg-white border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        {/* Avatar */}
                                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${isAssigned ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-600'
                                            }`}>
                                            {user.name.charAt(0).toUpperCase()}
                                        </div>

                                        {/* Info */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="text-sm font-semibold text-gray-900 truncate">{user.name}</p>
                                                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${ROLE_COLORS[user.role] || 'bg-gray-100 text-gray-600'}`}>
                                                    {user.role}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-400 truncate">{user.email || user.id}</p>
                                        </div>

                                        {/* Status */}
                                        {isAssigned && (
                                            <div className="shrink-0 flex items-center gap-1.5 text-xs flex-wrap justify-end">
                                                {enrollment?.is_mandatory ? (
                                                    <span className="flex items-center gap-1 px-2 py-1 bg-red-100 text-red-600 rounded-full font-medium">
                                                        🔒 Mandatory
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-600 rounded-full font-medium">
                                                        <FaRegCheckCircle size={10} /> Optional
                                                    </span>
                                                )}
                                                {enrollment?.deadline && (
                                                    <span className={`flex items-center gap-1 px-2 py-1 rounded-full font-medium ${enrollment.missed_deadline ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
                                                        }`}>
                                                        <FaClock size={9} />
                                                        {enrollment.missed_deadline ? 'Missed' : new Date(enrollment.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                                    </span>
                                                )}
                                                <span className="text-gray-400">{enrollment?.progress || 0}%</span>
                                            </div>
                                        )}

                                        {/* Actions */}
                                        <div className="flex gap-2 shrink-0">
                                            {isAssigned ? (
                                                <>
                                                    <button
                                                        onClick={() => handleAssign(user.id)}
                                                        disabled={isLoadingUser}
                                                        title="Change assignment type"
                                                        className="text-xs px-2 py-1 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200 transition-colors font-medium disabled:opacity-50"
                                                    >
                                                        {isLoadingUser ? '...' : 'Update'}
                                                    </button>
                                                    <button
                                                        onClick={() => handleUnassign(user.id)}
                                                        disabled={isLoadingUser}
                                                        title="Remove enrollment"
                                                        className="text-xs px-2 py-1 rounded-lg bg-red-100 text-red-500 hover:bg-red-200 transition-colors font-medium disabled:opacity-50"
                                                    >
                                                        {isLoadingUser ? '...' : <FaUserTimes size={12} />}
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    onClick={() => handleAssign(user.id)}
                                                    disabled={isLoadingUser}
                                                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 shadow-sm"
                                                >
                                                    {isLoadingUser ? (
                                                        <span className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" />
                                                    ) : (
                                                        <FaUserCheck size={12} />
                                                    )}
                                                    Assign
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}

                <div className="pt-2 border-t border-gray-100 text-right">
                    <Button variant="ghost" onClick={onClose}>
                        Done
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

export default AssignCourseModal;
