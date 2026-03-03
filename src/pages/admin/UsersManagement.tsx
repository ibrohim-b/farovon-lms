import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import api from '../../services/api';
import { toast } from 'react-toastify';
import type { User } from '../../contexts/AuthContext';
import { FaTimes, FaUserPlus, FaEye, FaEyeSlash } from 'react-icons/fa';

const ROLES = ['EMPLOYEE', 'INTERN', 'MENTOR', 'HR', 'CEO', 'ADMIN'] as const;

interface NewUserForm {
    name: string;
    id: string;       // username / login ID
    role: string;
    password: string;
}

const EMPTY_FORM: NewUserForm = { name: '', id: '', role: 'EMPLOYEE', password: '' };

const roleBadgeVariant = (role: string) => {
    switch (role) {
        case 'ADMIN': return 'danger';
        case 'CEO': return 'danger';
        case 'HR': return 'warning';
        case 'MENTOR': return 'warning';
        default: return 'primary';
    }
};

const UsersManagement: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState<NewUserForm>(EMPTY_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    useEffect(() => { fetchUsers(); }, []);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const res = await api.get('/admin/users');
            setUsers(res.data);
        } catch {
            toast.error('Failed to load users.');
        } finally {
            setLoading(false);
        }
    };

    const openModal = () => {
        setForm(EMPTY_FORM);
        setShowPassword(false);
        setShowModal(true);
    };

    const closeModal = () => {
        if (!submitting) setShowModal(false);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name.trim() || !form.id.trim() || !form.password.trim()) {
            toast.error('Please fill in all required fields.');
            return;
        }
        setSubmitting(true);
        try {
            await api.post('/admin/users', {
                name: form.name.trim(),
                id: form.id.trim(),
                role: form.role,
                password: form.password,
            });
            toast.success(`User "${form.name}" created successfully!`);
            setShowModal(false);
            fetchUsers();
        } catch (err: any) {
            const detail = err?.response?.data?.detail;
            toast.error(detail || 'Failed to create user.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <MainLayout>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
                    <p className="text-gray-500 mt-1 sm:text-sm">Manage system access and roles.</p>
                </div>
                <Button variant="primary" onClick={openModal}>
                    <FaUserPlus className="mr-2" /> Add New User
                </Button>
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50 text-gray-600 uppercase">
                            <tr>
                                <th className="px-6 py-4 font-medium">Full Name</th>
                                <th className="px-6 py-4 font-medium">Username</th>
                                <th className="px-6 py-4 font-medium">Role</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {loading ? (
                                <tr><td colSpan={4} className="px-6 py-4 text-center text-gray-400">Loading...</td></tr>
                            ) : users.length === 0 ? (
                                <tr><td colSpan={4} className="px-6 py-4 text-center text-gray-400">No users found.</td></tr>
                            ) : (
                                users.map((user) => (
                                    <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 font-medium text-gray-900">{user.name}</td>
                                        <td className="px-6 py-4 text-gray-500 font-mono text-xs">{user.id}</td>
                                        <td className="px-6 py-4">
                                            <Badge variant={roleBadgeVariant(user.role)}>{user.role}</Badge>
                                        </td>
                                        <td className="px-6 py-4 text-right space-x-2">
                                            <button className="text-blue-600 hover:text-blue-900 text-sm">Edit</button>
                                            <button className="text-red-600 hover:text-red-900 text-sm">Delete</button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Add User Modal */}
            {showModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
                    onClick={closeModal}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                                    <FaUserPlus />
                                </div>
                                <div>
                                    <h2 className="text-lg font-semibold text-gray-900">Add New User</h2>
                                    <p className="text-xs text-gray-400">Create a new system account</p>
                                </div>
                            </div>
                            <button
                                onClick={closeModal}
                                className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
                            {/* Full Name */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Full Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    name="name"
                                    type="text"
                                    value={form.name}
                                    onChange={handleChange}
                                    placeholder="e.g. Ibrohim Karimov"
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                                />
                            </div>

                            {/* Role */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Role <span className="text-red-500">*</span>
                                </label>
                                <select
                                    name="role"
                                    value={form.role}
                                    onChange={handleChange}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition bg-white"
                                >
                                    {ROLES.map(r => (
                                        <option key={r} value={r}>{r}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Username */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Username <span className="text-red-500">*</span>
                                </label>
                                <input
                                    name="id"
                                    type="text"
                                    value={form.id}
                                    onChange={handleChange}
                                    placeholder="e.g. ibrohim.karimov"
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                                />
                                <p className="text-xs text-gray-400 mt-1">Used to log in to the system.</p>
                            </div>

                            {/* Password */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Password <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={form.password}
                                        onChange={handleChange}
                                        placeholder="Set a strong password"
                                        required
                                        className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(v => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                        tabIndex={-1}
                                    >
                                        {showPassword ? <FaEyeSlash /> : <FaEye />}
                                    </button>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="flex gap-3 pt-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    fullWidth
                                    onClick={closeModal}
                                    disabled={submitting}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    fullWidth
                                    isLoading={submitting}
                                    disabled={submitting}
                                >
                                    Create User
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </MainLayout>
    );
};

export default UsersManagement;
