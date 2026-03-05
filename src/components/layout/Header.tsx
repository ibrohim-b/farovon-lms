import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useMotivation } from '../../hooks/useMotivation';
import { FaBell, FaSearch, FaUserCircle, FaStar } from 'react-icons/fa';
import LanguageSwitcher from '../common/LanguageSwitcher';

const Header: React.FC = () => {
    const { t } = useTranslation();
    const { user, logout } = useAuth();
    const { points } = useMotivation();

    return (
        <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-6 sticky top-0 z-10">
            <div className="flex items-center space-x-4">
                {/* Placeholder for Search */}
                <div className="relative hidden md:block">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <FaSearch />
                    </span>
                    <input
                        type="text"
                        className="pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)] w-64"
                        placeholder={t('header.search')}
                    />
                </div>
            </div>

            <div className="flex items-center space-x-6">
                {/* Motivation Stats (Student) */}
                {(user?.role === 'EMPLOYEE' || user?.role === 'INTERN') && (
                    <div className="flex items-center space-x-1 text-[var(--color-primary)] font-medium">
                        <FaStar className="text-yellow-400" />
                        <span>{points} pts</span>
                    </div>
                )}

                {/* Notifications */}
                <button className="text-gray-500 hover:text-[var(--color-primary)] relative">
                    <FaBell size={20} />
                    <span className="absolute top-0 right-0 -mt-1 -mr-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                    </span>
                </button>

                {/* User Profile Dropdown Placeholder */}
                <LanguageSwitcher />
                <div className="flex items-center space-x-2 cursor-pointer group ml-4">
                    <FaUserCircle size={28} className="text-gray-400 group-hover:text-[var(--color-primary)]" />
                    <div className="hidden md:block text-sm">
                        <p className="font-semibold text-gray-700">{user?.name || 'User'}</p>
                        <p className="text-xs text-gray-500 capitalize">{user?.role || 'Guest'}</p>
                    </div>
                    <button onClick={logout} className="ml-2 text-xs text-red-500 hover:underline">
                        {t('sidebar.logout')}
                    </button>
                </div>
            </div>
        </header>
    );
};

export default Header;
