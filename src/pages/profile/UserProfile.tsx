import React from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import { useAuth } from '../../hooks/useAuth';
import { useMotivation } from '../../hooks/useMotivation';
import { FaUserCircle, FaEnvelope, FaBuilding, FaMapMarkerAlt, FaCalendarAlt } from 'react-icons/fa';

const UserProfile: React.FC = () => {
    const { user } = useAuth();
    const { achievements } = useMotivation();

    return (
        <MainLayout>
            <div className="max-w-4xl mx-auto space-y-6">
                {/* Profile Header */}
                <Card className="overflow-hidden">
                    <div className="h-32 bg-gradient-to-r from-blue-500 to-indigo-600"></div>
                    <div className="px-8 pb-8 relative">
                        <div className="absolute -top-32 bg-white p-2 rounded-full shadow-lg">
                            <FaUserCircle size={100} className="text-gray-300" />
                        </div>

                        <div className="mt-14 flex justify-between items-start">
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">{user?.name}</h1>
                                <p className="text-gray-500 capitalize">@{user?.id} • {user?.role}</p>

                                <div className="flex flex-wrap gap-4 text-sm text-gray-600 mt-4">
                                    <div className="flex items-center"><FaEnvelope className="mr-2" /> {user?.email || `${user?.id}@farovon.tj`}</div>
                                    <div className="flex items-center"><FaBuilding className="mr-2" /> IT Department</div>
                                    <div className="flex items-center"><FaMapMarkerAlt className="mr-2" /> Dushanbe, TJ</div>
                                    <div className="flex items-center"><FaCalendarAlt className="mr-2" /> Joined Jan 2026</div>
                                </div>
                            </div>

                            <Badge variant="primary" className="px-4 py-2 text-sm shadow-sm ring-1 ring-blue-200">
                                Top 10% Learner
                            </Badge>
                        </div>
                    </div>
                </Card>

                {/* Achievements Section */}
                <Card className="p-6">
                    <h2 className="text-xl font-bold text-gray-900 mb-4">Achievements Board</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {achievements.map((ach) => (
                            <div key={ach.id} className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100 shadow-inner flex flex-col items-center justify-center">
                                <div className="text-4xl mb-2">{ach.icon}</div>
                                <h3 className="font-semibold text-gray-800 text-sm mb-1">{ach.title}</h3>
                                <p className="text-xs text-gray-500 opacity-80">{new Date(ach.dateEarned).toLocaleDateString()}</p>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>
        </MainLayout>
    );
};

export default UserProfile;
