import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { toast } from 'react-toastify';

const Login: React.FC = () => {
    const [username, setUsername] = useState('employee1');
    const [password, setPassword] = useState('password');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const from = (location.state as any)?.from?.pathname || '/';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            // Create x-www-form-urlencoded data for OAuth2PasswordRequestForm
            const formData = new URLSearchParams();
            formData.append('username', username);
            formData.append('password', password);

            const res = await api.post('/token', formData.toString(), {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
            });

            console.log('Login response:', res.data); // Debugging info

            // Set the token
            await login(res.data.access_token);
            toast.success('Logged in successfully!');
            navigate(from, { replace: true });
        } catch (error: any) {
            console.error('Login error:', error.response || error);
            toast.error(error.response?.data?.detail || 'Login failed. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-md w-full space-y-8">
                <div>
                    <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
                        Welcome to <span className="text-[var(--color-primary)]">FAROVON LMS</span>
                    </h2>
                    <p className="mt-2 text-center text-sm text-gray-600">
                        Sign in to access your learning dashboard
                    </p>
                </div>

                <Card className="p-8">
                    <form className="space-y-6" onSubmit={handleSubmit}>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Username</label>
                            <div className="mt-1">
                                <input
                                    type="text"
                                    required
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)] sm:text-sm"
                                    placeholder="employee1"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">Password</label>
                            <div className="mt-1">
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)] sm:text-sm"
                                    placeholder="password"
                                />
                            </div>
                        </div>

                        <Button type="submit" fullWidth isLoading={loading}>
                            Sign In
                        </Button>
                    </form>

                    <div className="mt-6 pt-6 border-t border-gray-200">
                        <h4 className="text-sm font-medium text-gray-500 mb-2">Mock Credentials:</h4>
                        <ul className="text-xs text-gray-500 space-y-1">
                            <li><strong>Student:</strong> employee1 / password</li>
                            <li><strong>Teacher:</strong> hr1 / password</li>
                            <li><strong>Admin:</strong> ceo1 / password</li>
                            <li><strong>Intern:</strong> newcomer1 / password</li>
                        </ul>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default Login;
