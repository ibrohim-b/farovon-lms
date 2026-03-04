import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import { useAuth } from '../../hooks/useAuth';
import { useMotivation } from '../../hooks/useMotivation';
import { FaUserCircle, FaEnvelope, FaBuilding, FaMapMarkerAlt, FaCalendarAlt, FaLock } from 'react-icons/fa';
import api from '../../services/api';
import GTokenBalance from '../../components/common/GTokenBalance';

interface BadgeDef {
    id: string;
    name: string;
    emoji: string;
    description: string;
    flavor: string;
    threshold: number;
    unlocked: boolean;
    unlocked_at?: string;
    progress: number;
}

const UserProfile: React.FC = () => {
    const { user } = useAuth();
    const { achievements } = useMotivation();
    const [badges, setBadges] = useState<BadgeDef[]>([]);

    useEffect(() => {
        api.get('/gamification/badges')
            .then(res => setBadges(res.data))
            .catch(() => { });
    }, []);

    return (
        <MainLayout>
            <div className="max-w-4xl mx-auto space-y-6">
                {/* Profile Header */}
                <Card className="overflow-hidden">
                    <div className="h-32 bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600" />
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

                            <div className="flex flex-col items-end gap-2">
                                <Badge variant="primary" className="px-4 py-2 text-sm shadow-sm ring-1 ring-blue-200">
                                    Top 10% Learner
                                </Badge>
                                <GTokenBalance className="text-gray-700" />
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Success Badges */}
                <Card className="p-6">
                    <div className="flex items-center gap-2 mb-1">
                        <h2 className="text-xl font-bold text-gray-900">Success Badges</h2>
                        <span className="text-xs font-bold text-violet-500 bg-violet-50 px-2 py-0.5 rounded-full">NEW</span>
                    </div>
                    <p className="text-sm text-gray-500 mb-5">Milestones that reflect your learning discipline and progress.</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {badges.map(badge => (
                            <div
                                key={badge.id}
                                className={`relative rounded-2xl border p-5 flex flex-col transition-all ${badge.unlocked
                                    ? 'border-violet-200 bg-gradient-to-br from-violet-50 to-indigo-50 shadow-md shadow-violet-100'
                                    : 'border-gray-100 bg-gray-50'
                                    }`}
                            >
                                {!badge.unlocked && (
                                    <div className="absolute top-3 right-3 text-gray-300">
                                        <FaLock size={12} />
                                    </div>
                                )}
                                <div className={`text-4xl mb-3 ${!badge.unlocked ? 'grayscale opacity-40' : ''}`}>
                                    {badge.emoji}
                                </div>
                                <h3 className={`font-black text-sm mb-1 ${badge.unlocked ? 'text-violet-900' : 'text-gray-500'}`}>
                                    {badge.name}
                                </h3>
                                <p className="text-xs text-gray-500 leading-relaxed mb-3 flex-1">
                                    {badge.unlocked ? badge.description : badge.flavor}
                                </p>
                                {/* Progress bar */}
                                {!badge.unlocked && (
                                    <div>
                                        <div className="flex justify-between text-[10px] text-gray-400 font-semibold mb-1">
                                            <span>Progress</span>
                                            <span>{badge.progress} / {badge.threshold}</span>
                                        </div>
                                        <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-violet-400 rounded-full transition-all"
                                                style={{ width: `${Math.min(100, (badge.progress / badge.threshold) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                )}
                                {badge.unlocked && (
                                    <p className="text-[10px] text-violet-500 font-bold uppercase tracking-wider">
                                        ✓ Unlocked {badge.unlocked_at
                                            ? new Date(badge.unlocked_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
                                            : ''}
                                    </p>
                                )}
                            </div>
                        ))}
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

