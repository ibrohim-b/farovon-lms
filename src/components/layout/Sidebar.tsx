import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import {
    FaHome,
    FaBook,
    FaTrophy,
    FaStore,
    FaUsers,
    FaChartBar,
    FaCog,
    FaComments,
    FaLightbulb
} from 'react-icons/fa';
import GTokenBalance from '../common/GTokenBalance';


const Sidebar: React.FC = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const isStudent = ['STUDENT', 'EMPLOYEE', 'INTERN'].includes(user?.role ?? '');

    const studentLinks = [
        { to: '/', icon: <FaHome />, label: t('sidebar.dashboard') },
        { to: '/courses', icon: <FaBook />, label: t('sidebar.courses') },
        { to: '/forum', icon: <FaComments />, label: t('sidebar.forum') },
        { to: '/faq', icon: <FaLightbulb />, label: t('sidebar.faq') },
        { to: '/profile', icon: <FaTrophy />, label: t('sidebar.myContribution') },
        { to: '/rewards', icon: <FaStore />, label: t('sidebar.shop') },
    ];

    const teacherLinks = [
        { to: '/', icon: <FaHome />, label: t('sidebar.dashboard') },
        { to: '/courses', icon: <FaBook />, label: t('sidebar.courses') },
        { to: '/forum', icon: <FaComments />, label: t('sidebar.forum') },
        { to: '/faq', icon: <FaLightbulb />, label: t('sidebar.faq') },
        { to: '/manage/faq', icon: <FaLightbulb />, label: t('sidebar.faq') },
        { to: '/students', icon: <FaUsers />, label: t('sidebar.users') },
        { to: '/admin/users', icon: <FaUsers />, label: t('sidebar.users') },
        { to: '/admin/analytics', icon: <FaChartBar />, label: t('sidebar.analytics') },
    ];

    const adminLinks = [
        { to: '/', icon: <FaHome />, label: t('sidebar.dashboard') },
        { to: '/courses', icon: <FaBook />, label: t('sidebar.courses') },
        { to: '/forum', icon: <FaComments />, label: t('sidebar.forum') },
        { to: '/faq', icon: <FaLightbulb />, label: t('sidebar.faq') },
        { to: '/manage/faq', icon: <FaLightbulb />, label: t('sidebar.faq') },
        { to: '/admin/users', icon: <FaUsers />, label: t('sidebar.users') },
        { to: '/admin/analytics', icon: <FaChartBar />, label: t('sidebar.analytics') },
        { to: '/admin/shop', icon: <FaStore />, label: t('sidebar.shopManagement') },
        { to: '/admin/shop-requests', icon: <FaStore />, label: t('sidebar.shop') },
        { to: '/admin/settings', icon: <FaCog />, label: t('sidebar.settings') },
    ];

    // const links = user?.role === 'ADMIN' ? adminLinks :
    //     user?.role === 'MENTOR' ? teacherLinks :
    //         studentLinks;

    let links: any;
    switch (user?.role) {
        case 'ADMIN':
            links = adminLinks;
            break;
        case 'HR':
        case 'CEO':
            links = adminLinks;
            break;
        case 'MENTOR':
        case 'TEACHER':
            links = teacherLinks;
            break;
        case 'STUDENT':
        case 'EMPLOYEE':
        case 'INTERN':
        default:
            links = studentLinks;
            break;
    }

    return (
        <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-full">
            {/* Logo */}
            <div className="h-16 flex items-center px-6 border-b border-gray-200">
                <h1 className="text-2xl font-bold text-[var(--color-primary)]">FAROVON <span className="text-gray-800 text-lg">LMS</span></h1>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto py-4">
                <ul className="space-y-1">
                    {links.map((link: { to: string; icon: React.ReactNode; label: string }) => (
                        <li key={link.to}>
                            <NavLink
                                to={link.to}
                                className={({ isActive }) =>
                                    `flex items-center px-6 py-3 text-sm font-medium transition-colors ${isActive
                                        ? 'bg-blue-50 text-[var(--color-primary)] border-r-4 border-[var(--color-primary)]'
                                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                    }`
                                }
                            >
                                <span className="mr-3 text-lg">{link.icon}</span>
                                {link.label}
                            </NavLink>
                        </li>
                    ))}
                </ul>
            </nav>

            {/* Bottom G-Token balance for students */}
            {isStudent && (
                <div className="px-4 py-3 border-t border-gray-100 bg-gradient-to-r from-violet-50 to-indigo-50">
                    <p className="text-[9px] text-gray-400 font-black uppercase tracking-[0.2em] mb-1">Points</p>
                    <GTokenBalance className="text-gray-700" showLabel={false} />
                </div>
            )}
            {/* Bottom Info */}
            <div className="p-4 border-t border-gray-200 text-xs text-gray-500">
                &copy; 2026 FAROVON Dev
            </div>
        </aside>
    );
};

export default Sidebar;
