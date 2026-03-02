import React from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useMotivation } from '../../hooks/useMotivation';
import { toast } from 'react-toastify';
import { FaStar, FaCoffee, FaGift, FaBook, FaHeadphones } from 'react-icons/fa';

interface Reward {
    id: string;
    name: string;
    cost: number;
    icon: React.ReactNode;
    description: string;
    color: string;
}

const REWARDS: Reward[] = [
    { id: '1', name: 'Free Coffee Token', cost: 100, icon: <FaCoffee size={32} />, description: 'Redeemable at the company cafeteria.', color: 'text-amber-700 bg-amber-100' },
    { id: '2', name: 'Amazon Gift Card ($10)', cost: 500, icon: <FaGift size={32} />, description: 'Digital gift card sent to your email.', color: 'text-orange-600 bg-orange-100' },
    { id: '3', name: 'Premium Tech Book', cost: 1000, icon: <FaBook size={32} />, description: 'Order any O\'Reilly book on us.', color: 'text-blue-600 bg-blue-100' },
    { id: '4', name: 'Noise-Cancelling Headphones', cost: 5000, icon: <FaHeadphones size={32} />, description: 'Sony WH-1000XM5. Limit 1 per year.', color: 'text-gray-800 bg-gray-200' },
];

const RewardsExchange: React.FC = () => {
    const { points, redeemReward } = useMotivation();

    const handleRedeem = (reward: Reward) => {
        if (points < reward.cost) {
            toast.error('Not enough points to redeem this reward.');
            return;
        }

        // Attempt local state mock redemption
        if (redeemReward(reward.cost)) {
            toast.success(`Successfully redeemed: ${reward.name}! Further instructions sent to your email.`);
        } else {
            toast.error('Redemption failed due to an error.');
        }
    };

    return (
        <MainLayout>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Rewards Exchange</h1>
                    <p className="text-gray-500 mt-1">Spend your hard-earned points on great perks.</p>
                </div>

                <Card className="px-6 py-3 bg-[var(--color-primary)] text-white border-0 flex items-center space-x-3">
                    <div className="bg-yellow-400 p-2 rounded-full text-yellow-800">
                        <FaStar size={24} />
                    </div>
                    <div>
                        <p className="text-sm font-medium opacity-90">Current Balance</p>
                        <p className="text-2xl font-bold">{points} pts</p>
                    </div>
                </Card>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {REWARDS.map(reward => (
                    <Card key={reward.id} className="flex flex-col h-full text-center">
                        <div className={`h-32 flex items-center justify-center rounded-t-lg mx-1 mt-1 ${reward.color}`}>
                            {reward.icon}
                        </div>

                        <div className="p-5 flex flex-col flex-1">
                            <h3 className="font-bold text-gray-900 mb-1">{reward.name}</h3>
                            <p className="text-xs text-gray-500 mb-4 h-10">{reward.description}</p>

                            <div className="mt-auto pt-4 border-t border-gray-100">
                                <div className="flex justify-between items-center mb-4 text-sm">
                                    <span className="text-gray-600">Cost:</span>
                                    <span className="font-bold text-[var(--color-primary)] flex items-center">
                                        <FaStar className="text-yellow-400 mr-1" /> {reward.cost} pts
                                    </span>
                                </div>

                                <Button
                                    fullWidth
                                    variant={points >= reward.cost ? 'primary' : 'ghost'}
                                    disabled={points < reward.cost}
                                    onClick={() => handleRedeem(reward)}
                                >
                                    {points >= reward.cost ? 'Redeem Now' : 'Not Enough Points'}
                                </Button>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>
        </MainLayout>
    );
};

export default RewardsExchange;
