import React from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

interface MainLayoutProps {
    children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
    return (
        <div className="flex h-screen bg-[var(--color-gray-50)] overflow-hidden">
            {/* Sidebar for desktop */}
            <div className="hidden md:flex flex-shrink-0">
                <Sidebar />
            </div>

            <div className="flex flex-col flex-1 w-0 overflow-hidden">
                <Header />

                <main className="flex-1 relative overflow-y-auto focus:outline-none p-6">
                    <div className="max-w-7xl mx-auto">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default MainLayout;
