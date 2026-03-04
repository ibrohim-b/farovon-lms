import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { toast } from 'react-toastify';

interface PurchaseRequest {
    id: number;
    user: { id: string; name: string; email: string } | null;
    item: { id: number; name: string; emoji: string } | null;
    cost: number;
    status: string;
    reviewed_by: string | null;
    reviewed_at: string | null;
    review_note: string | null;
    created_at: string;
}

const ShopRequests: React.FC = () => {
    const [requests, setRequests] = useState<PurchaseRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING');

    // Rejection Modal State
    const [rejectingId, setRejectingId] = useState<number | null>(null);
    const [rejectNote, setRejectNote] = useState('');
    const [processing, setProcessing] = useState(false);

    const load = () => {
        setLoading(true);
        const url = filter === 'ALL' ? '/gamification/admin/requests' : `/gamification/admin/requests?status=${filter}`;
        api.get(url)
            .then(res => setRequests(res.data))
            .catch(() => toast.error('Failed to load shop requests.'))
            .finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, [filter]);

    const handleApprove = async (id: number) => {
        if (!window.confirm('Approve this request? Points have already been deducted.')) return;
        setProcessing(true);
        try {
            await api.post(`/gamification/admin/requests/${id}/approve`, { review_note: null });
            toast.success('Request approved.');
            load();
        } catch {
            toast.error('Failed to approve request.');
        } finally {
            setProcessing(false);
        }
    };

    const handleRejectExecute = async () => {
        if (!rejectingId) return;
        if (!rejectNote.trim()) {
            toast.error('Please provide a reason for rejection.');
            return;
        }
        setProcessing(true);
        try {
            await api.post(`/gamification/admin/requests/${rejectingId}/reject`, { review_note: rejectNote });
            toast.success('Request rejected. Points have been refunded to the user.');
            setRejectingId(null);
            setRejectNote('');
            load();
        } catch {
            toast.error('Failed to reject request.');
            setProcessing(false);
        }
    };

    if (loading && requests.length === 0) {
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
            <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Reward Requests</h1>
                    <p className="text-gray-500 text-sm mt-1">Review student redemptions. Rejecting an item automatically refunds their points.</p>
                </div>

                {/* Filters */}
                <div className="flex bg-gray-100 p-1 rounded-xl w-fit">
                    {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((status) => (
                        <button
                            key={status}
                            onClick={() => setFilter(status as any)}
                            className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${filter === status
                                ? 'bg-white text-violet-700 shadow-sm'
                                : 'text-gray-500 hover:text-gray-900'
                                }`}
                        >
                            {status}
                        </button>
                    ))}
                </div>
            </div>

            {/* Rejection Modal */}
            {rejectingId && (
                <div className="fixed inset-0 bg-gray-900/50 flex items-center justify-center z-50 p-4">
                    <Card className="w-full max-w-md p-6">
                        <h3 className="text-lg font-bold text-gray-900 mb-2">Reject Request</h3>
                        <p className="text-sm text-gray-500 mb-4">
                            Provide a reason for the rejection. Student's points will be fully refunded automatically.
                        </p>
                        <textarea
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-400 focus:outline-none min-h-[100px] mb-4"
                            placeholder="e.g. Out of stock"
                            value={rejectNote}
                            onChange={(e) => setRejectNote(e.target.value)}
                        />
                        <div className="flex gap-3 justify-end">
                            <Button variant="ghost" onClick={() => { setRejectingId(null); setRejectNote(''); }}>
                                Cancel
                            </Button>
                            <Button variant="danger" onClick={handleRejectExecute} disabled={processing}>
                                {processing ? 'Rejecting...' : 'Confirm Rejection'}
                            </Button>
                        </div>
                    </Card>
                </div>
            )}

            <Card className="overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-gray-50 border-b border-gray-100 text-gray-600">
                        <tr>
                            <th className="px-5 py-3 font-semibold">Date</th>
                            <th className="px-5 py-3 font-semibold">User</th>
                            <th className="px-5 py-3 font-semibold">Item</th>
                            <th className="px-5 py-3 font-semibold">Cost</th>
                            <th className="px-5 py-3 font-semibold">Status</th>
                            <th className="px-5 py-3 font-semibold text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {requests.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-5 py-12 text-center text-gray-400">
                                    No requests found for this filter.
                                </td>
                            </tr>
                        ) : (
                            requests.map(req => (
                                <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-5 py-4 whitespace-nowrap text-gray-500 text-xs">
                                        {new Date(req.created_at).toLocaleDateString()}
                                    </td>
                                    <td className="px-5 py-4">
                                        {req.user ? (
                                            <div>
                                                <div className="font-semibold text-gray-900">{req.user.name}</div>
                                                <div className="text-xs text-gray-500">{req.user.email}</div>
                                            </div>
                                        ) : (
                                            <span className="text-gray-400 italic">Deleted User</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-4">
                                        {req.item ? (
                                            <div className="flex items-center gap-2">
                                                <span className="text-lg">{req.item.emoji}</span>
                                                <span className="font-medium text-gray-900">{req.item.name}</span>
                                            </div>
                                        ) : (
                                            <span className="text-gray-400 italic">Deleted Item</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-4 font-mono font-bold text-gray-700">
                                        ⚡ {req.cost}
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${req.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                                            req.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                                                'bg-red-100 text-red-700'
                                            }`}>
                                            {req.status}
                                        </span>
                                        {req.status === 'REJECTED' && req.review_note && (
                                            <div className="text-[10px] text-gray-500 mt-1 max-w-[150px] truncate" title={req.review_note}>
                                                Note: {req.review_note}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-5 py-4 text-right">
                                        {req.status === 'PENDING' ? (
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    variant="ghost"
                                                    className="px-3 py-1 text-xs text-green-700 bg-green-50 hover:bg-green-100 border-green-200"
                                                    onClick={() => handleApprove(req.id)}
                                                    disabled={processing}
                                                >
                                                    Approve
                                                </Button>
                                                <Button
                                                    variant="danger"
                                                    className="px-3 py-1 text-xs"
                                                    onClick={() => setRejectingId(req.id)}
                                                    disabled={processing}
                                                >
                                                    Reject
                                                </Button>
                                            </div>
                                        ) : (
                                            <span className="text-xs text-gray-400 italic">Resolved</span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </Card>
        </MainLayout>
    );
};

export default ShopRequests;
