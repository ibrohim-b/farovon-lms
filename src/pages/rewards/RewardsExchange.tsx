import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { toast } from 'react-toastify';


interface ShopItem {
    id: string;
    name: string;
    tagline: string;
    cost: number;
    type: string;
    emoji: string;
    color: string;
    stock: number | null;
    available_stock: number | null;
    out_of_stock: boolean;
    can_afford: boolean;
    already_owned: boolean;
    monthly_limit_reached: boolean;
}

interface ShopData {
    balance: number;
    items: ShopItem[];
}

interface PurchaseHistory {
    id: number;
    item_name: string;
    emoji: string;
    color: string;
    cost: number;
    status: string;
    review_note: string | null;
    created_at: string;
}

const RewardsExchange: React.FC = () => {
    const [data, setData] = useState<ShopData | null>(null);
    const [history, setHistory] = useState<PurchaseHistory[]>([]);
    const [loading, setLoading] = useState(true);
    const [purchasing, setPurchasing] = useState<string | null>(null);

    const load = () => {
        Promise.all([
            api.get('/gamification/shop'),
            api.get('/gamification/shop/my-requests')
        ])
            .then(([shopRes, historyRes]) => {
                setData(shopRes.data);
                setHistory(historyRes.data);
            })
            .catch(() => toast.error('Failed to load shop data.'))
            .finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    const handlePurchase = async (item: ShopItem) => {
        if (!item.can_afford) { toast.error('Insufficient points.'); return; }
        if (item.already_owned) { toast.info('You already own this item.'); return; }
        if (item.monthly_limit_reached) { toast.info('Monthly limit reached for this item.'); return; }
        if (item.out_of_stock) { toast.error('This item is out of stock.'); return; }

        setPurchasing(item.id);
        try {
            const res = await api.post(`/gamification/shop/purchase/${item.id}`);
            load(); // reload balance + ownership + history
            if (res.data.status === 'PENDING') {
                toast.info(`Request sent for ${item.name}! Pending approval.`);
            } else {
                toast.success(`${item.name} activated! 🎉`);
            }
        } catch (e: any) {
            toast.error(e.response?.data?.detail || 'Purchase failed.');
        } finally {
            setPurchasing(null);
        }
    };

    if (loading) {
        return (
            <MainLayout>
                <div className="flex items-center justify-center h-64">
                    <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
                </div>
            </MainLayout>
        );
    }

    return (
        <MainLayout>


            {/* Hero header */}
            <div className="relative rounded-3xl overflow-hidden mb-8 bg-gradient-to-br from-gray-950 via-violet-950 to-gray-950 px-8 py-10">
                {/* Decorative orb */}
                <div className="absolute top-0 right-8 w-56 h-56 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-16 w-40 h-40 bg-indigo-600/10 rounded-full blur-2xl pointer-events-none" />

                <p className="text-violet-400 text-[10px] font-black uppercase tracking-[0.25em] mb-2">
                    Learning Rewards
                </p>
                <h1
                    className="text-4xl font-black text-white mb-3"
                    style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                >
                    Rewards Shop
                </h1>
                <p className="text-gray-400 text-sm max-w-lg">
                    Exchange points for exclusive benefits, aesthetic upgrades, and real rewards.
                    Your hard work, acknowledged.
                </p>

                {/* Balance chip */}
                <div className="mt-6 inline-flex items-center gap-2.5 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5">
                    <span className="text-yellow-400 text-lg">⭐</span>
                    <div>
                        <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Balance</p>
                        <p
                            className="text-white font-black text-xl tabular-nums leading-none"
                            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                        >
                            {(data?.balance ?? 0).toLocaleString()} pts
                        </p>
                    </div>
                </div>
            </div>

            {/* Shop items */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {(data?.items ?? []).map(item => {
                    const unavailable = !item.can_afford || item.already_owned || item.monthly_limit_reached || item.out_of_stock;
                    return (
                        <div
                            key={item.id}
                            className={`relative rounded-2xl overflow-hidden border transition-all duration-300 ${unavailable
                                ? 'border-gray-100 opacity-80'
                                : 'border-gray-200 hover:border-violet-300 hover:shadow-xl hover:shadow-violet-100/50'
                                }`}
                        >
                            {/* Gradient banner */}
                            <div className={`h-36 bg-gradient-to-br ${item.color} flex items-center justify-center relative overflow-hidden`}>
                                <div className="absolute inset-0 bg-black/10" />
                                <span className="text-5xl relative z-10 drop-shadow-xl">{item.emoji}</span>
                                {item.type === 'permanent' && item.already_owned && (
                                    <span className="absolute top-3 right-3 bg-green-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                                        Owned
                                    </span>
                                )}
                                {item.type === 'consumable' && (
                                    <span className="absolute top-3 left-3 bg-black/30 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                                        Consumable
                                    </span>
                                )}
                                {item.type === 'monthly' && (
                                    <span className="absolute top-3 left-3 bg-black/30 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                                        Monthly
                                    </span>
                                )}
                                {/* Stock badge — only shown when stock is finite */}
                                {item.stock !== null && (
                                    item.out_of_stock ? (
                                        <span className="absolute bottom-3 right-3 bg-red-600/90 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-lg">
                                            Out of Stock
                                        </span>
                                    ) : (
                                        <span className={`absolute bottom-3 right-3 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-lg ${item.available_stock! <= 2 ? 'bg-amber-500/90' : 'bg-green-600/90'
                                            }`}>
                                            {item.available_stock} left
                                        </span>
                                    )
                                )}
                            </div>

                            <div className="p-5 bg-white">
                                <h3 className="font-black text-gray-900 text-base mb-1">{item.name}</h3>
                                <p className="text-xs text-gray-500 leading-relaxed mb-4">{item.tagline}</p>

                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-yellow-400">⭐</span>
                                        <span
                                            className="font-black text-gray-900 text-lg tabular-nums"
                                            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                                        >
                                            {item.cost.toLocaleString()}
                                        </span>
                                        <span className="text-gray-400 text-xs">pts</span>
                                    </div>
                                    {!item.can_afford && !item.already_owned && (
                                        <span className="text-[10px] text-red-400 font-bold">
                                            Need {(item.cost - (data?.balance ?? 0)).toLocaleString()} more pts
                                        </span>
                                    )}
                                </div>

                                <Button
                                    fullWidth
                                    variant={unavailable ? 'ghost' : 'primary'}
                                    disabled={unavailable || purchasing === item.id}
                                    onClick={() => handlePurchase(item)}
                                >
                                    {purchasing === item.id ? 'Processing...' :
                                        item.already_owned ? '✓ Already Owned' :
                                            item.monthly_limit_reached ? 'Limit Reached' :
                                                item.out_of_stock ? 'Out of Stock' :
                                                    !item.can_afford ? 'Insufficient Points' :
                                                        'Redeem →'}
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Token earn guide */}
            <div className="mt-8 bg-gray-50 rounded-2xl p-6 border border-gray-100">
                <h2 className="font-black text-gray-900 mb-4 flex items-center gap-2">
                    <span>⭐</span> How to Earn Points
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { action: 'Complete a lesson', reward: '+10', icon: '📖' },
                        { action: 'Pass a quiz', reward: '+25', icon: '✏️' },
                        { action: 'Pass an exam', reward: '+50', icon: '🎯' },
                        { action: 'Finish a course', reward: '+100', icon: '🏆' },
                    ].map(item => (
                        <div key={item.action} className="bg-white rounded-xl p-4 border border-gray-100 text-center">
                            <span className="text-2xl">{item.icon}</span>
                            <p
                                className="text-violet-600 font-black text-base mt-2"
                                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                            >
                                {item.reward}
                            </p>
                            <p className="text-gray-500 text-[11px] mt-0.5">{item.action}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Request History */}
            {history.length > 0 && (
                <div className="mt-8 bg-white rounded-2xl border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-100 bg-gray-50/50">
                        <h2 className="font-black text-gray-900 flex items-center gap-2">
                            <span>📦</span> My Requests & History
                        </h2>
                    </div>
                    <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50/50 text-gray-600 border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-3 font-semibold">Date</th>
                                <th className="px-6 py-3 font-semibold">Item</th>
                                <th className="px-6 py-3 font-semibold">Cost</th>
                                <th className="px-6 py-3 font-semibold">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {history.map(req => (
                                <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 text-xs">
                                        {new Date(req.created_at).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${req.color} flex items-center justify-center text-sm shrink-0`}>
                                                {req.emoji}
                                            </div>
                                            <span className="font-medium text-gray-900">{req.item_name}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 font-mono font-bold text-gray-700">
                                        ⚡ {req.cost}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${req.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                                            req.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                                                'bg-red-100 text-red-700'
                                            }`}>
                                            {req.status}
                                        </span>
                                        {req.status === 'REJECTED' && req.review_note && (
                                            <div className="text-[10px] text-gray-500 mt-1 max-w-[200px] truncate" title={req.review_note}>
                                                Note: {req.review_note}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </MainLayout>
    );
};

export default RewardsExchange;
