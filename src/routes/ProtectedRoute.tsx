import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface ProtectedRouteProps {
    children: React.ReactNode;
    roles?: ('STUDENT' | 'TEACHER' | 'ADMIN' | 'INTERN' | 'EMPLOYEE' | 'HR' | 'MENTOR' | 'CEO')[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, roles }) => {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return <div className="flex h-screen items-center justify-center p-4">Loading application...</div>;
    }

    if (!user) {
        // Redirect them to the /login page, but save the current location they were trying to go to
        return <Navigate to="/auth/login" state={{ from: location }} replace />;
    }

    if (roles && !roles.includes(user.role)) {
        // If user's role is not authorized, redirect to their default dashboard
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};

export default ProtectedRoute;
