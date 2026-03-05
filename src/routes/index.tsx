import { BrowserRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

import Login from '../pages/auth/Login';
import Dashboard from '../pages/dashboard/Dashboard';
import CoursesList from '../pages/courses/CoursesList';
import RewardsExchange from '../pages/rewards/RewardsExchange';
import UserProfile from '../pages/profile/UserProfile';
import UsersManagement from '../pages/admin/UsersManagement';
import TeacherStudents from '../pages/teacher/TeacherStudents';
import CourseManagement from '../pages/course-builder/CourseManagement';
import CourseEditor from '../pages/course-builder/CourseEditor';
import CoursePreview from '../pages/course-builder/CoursePreview';
import CoursePlayer from '../pages/learning/CoursePlayer';
import Analytics from '../pages/admin/Analytics';
import ShopManager from '../pages/admin/ShopManager';
import ShopRequests from '../pages/admin/ShopRequests';
import { Forum } from '../pages/forum/Forum';
import { ForumThreadListPage } from '../pages/forum/ForumThreadList';
import { ForumThreadDetailPage } from '../pages/forum/ForumThreadDetail';
import FaqPage from '../pages/faq/FaqPage';
import FaqManagement from '../pages/admin/FaqManagement';
const NotFound = () => <div className="p-8 text-center text-2xl">404 - Page Not Found</div>;

const AppRoutes = () => {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/auth/login" element={<Login />} />

                {/* Protected Routes - All Roles */}
                <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/courses" element={<ProtectedRoute><CoursesList /></ProtectedRoute>} />
                <Route path="/courses/:id/learn" element={<ProtectedRoute><CoursePlayer /></ProtectedRoute>} />
                <Route path="/courses/:id/preview" element={<ProtectedRoute><CoursePreview /></ProtectedRoute>} />

                {/* Student Specific Routes */}
                <Route path="/rewards" element={<ProtectedRoute roles={['EMPLOYEE', 'INTERN', 'STUDENT']}><RewardsExchange /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />

                {/* Forum Routes */}
                <Route path="/forum" element={<ProtectedRoute><Forum /></ProtectedRoute>} />
                <Route path="/forum/:forumId" element={<ProtectedRoute><ForumThreadListPage /></ProtectedRoute>} />
                <Route path="/forum/:forumId/threads/:threadId" element={<ProtectedRoute><ForumThreadDetailPage /></ProtectedRoute>} />

                {/* FAQ Routes */}
                <Route path="/faq" element={<ProtectedRoute><FaqPage /></ProtectedRoute>} />
                <Route path="/manage/faq" element={<ProtectedRoute roles={['ADMIN', 'HR', 'CEO', 'MENTOR']}><FaqManagement /></ProtectedRoute>} />

                {/* Teacher/Mentor Routes */}
                <Route path="/students" element={<ProtectedRoute roles={['MENTOR', 'ADMIN', 'HR']}><TeacherStudents /></ProtectedRoute>} />
                <Route path="/manage/courses" element={<ProtectedRoute roles={['MENTOR', 'ADMIN', 'HR']}><CourseManagement /></ProtectedRoute>} />
                <Route path="/courses/:id/edit" element={<ProtectedRoute roles={['MENTOR', 'ADMIN', 'HR']}><CourseEditor /></ProtectedRoute>} />

                {/* Admin Specific Routes */}
                <Route path="/admin/users" element={<ProtectedRoute roles={['ADMIN', 'HR', 'MENTOR', 'CEO']}><UsersManagement /></ProtectedRoute>} />
                <Route path="/admin/analytics" element={<ProtectedRoute roles={['ADMIN', 'HR', 'MENTOR', 'CEO']}><Analytics /></ProtectedRoute>} />
                <Route path="/admin/shop" element={<ProtectedRoute roles={['ADMIN', 'HR', 'CEO']}><ShopManager /></ProtectedRoute>} />
                <Route path="/admin/shop-requests" element={<ProtectedRoute roles={['ADMIN', 'HR', 'CEO']}><ShopRequests /></ProtectedRoute>} />

                <Route path="*" element={<NotFound />} />
            </Routes>
        </BrowserRouter>
    );
};

export default AppRoutes;
