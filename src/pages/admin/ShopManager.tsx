import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FaPlus, FaEdit, FaTrash, FaToggleOn, FaToggleOff } from 'react-icons/fa';

interface ShopItem {
    id: number;
    name: string;
    tagline: string;
    cost: number;
    item_type: string;
    emoji: string;
    color: string;
    monthly_limit: number | null;
    stock: number | null;
    available_stock: number | null;
    is_active: boolean;
    requires_approval: boolean;
    created_at: string;
}

const GRADIENT_OPTIONS = [
    { label: 'Amber', value: 'from-amber-600 to-yellow-500' },
    { label: 'Orange', value: 'from-orange-500 to-amber-600' },
    { label: 'Violet', value: 'from-violet-500 to-purple-600' },
    { label: 'Indigo', value: 'from-indigo-600 to-blue-500' },
    { label: 'Dark', value: 'from-gray-800 to-gray-950' },
    { label: 'Green', value: 'from-green-600 to-emerald-500' },
    { label: 'Red', value: 'from-orange-400 to-red-500' },
    { label: 'Sky', value: 'from-sky-500 to-cyan-500' },
    { label: 'Pink', value: 'from-pink-500 to-rose-500' },
    { label: 'Teal', value: 'from-teal-500 to-cyan-600' },
];

const ITEM_TYPES = ['consumable', 'permanent', 'monthly'];

const emptyForm = {
    name: '',
    tagline: '',
    cost: 100,
    item_type: 'consumable',
    emoji: '🎁',
    color: 'from-gray-500 to-gray-700',
    monthly_limit: null as number | null,
    stock: null as number | null,
    is_active: true,
    requires_approval: true,
};

const ShopManager: React.FC = () => {
    const [items, setItems] = useState<ShopItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState({ ...emptyForm });
    const [saving, setSaving] = useState(false);

    const load = () => {
        api.get('/gamification/admin/shop')
            .then(res => setItems(res.data))
            .catch(() => toast.error('Failed to load shop items.'))
            .finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    const resetForm = () => {
        setForm({ ...emptyForm });
        setEditingId(null);
        setShowForm(false);
    };

    const openEdit = (item: ShopItem) => {
        setForm({
            name: item.name,
            tagline: item.tagline,
            cost: item.cost,
            item_type: item.item_type,
            emoji: item.emoji,
            color: item.color,
            monthly_limit: item.monthly_limit,
            stock: item.stock,
            is_active: item.is_active,
            requires_approval: item.requires_approval,
        });
        setEditingId(item.id);
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!form.name.trim() || !form.tagline.trim()) {
            toast.error('Name and tagline are required.');
            return;
        }
        setSaving(true);
        try {
            if (editingId) {
                await api.put(`/gamification/admin/shop/${editingId}`, form);
                toast.success('Item updated.');
            } else {
                await api.post('/gamification/admin/shop', form);
                toast.success('Item created.');
            }
            resetForm();
            load();
        } catch (e: any) {
            toast.error(e.response?.data?.detail || 'Save failed.');
        } finally {
            setSaving(false);
        }
    };

    const toggleActive = async (item: ShopItem) => {
        try {
            await api.put(`/gamification/admin/shop/${item.id}`, { is_active: !item.is_active });
            load();
        } catch {
            toast.error('Failed to update item.');
        }
    };

    const handleDelete = async (id: number) => {
        if (!window.confirm('Permanently delete this item? Students who already purchased it keep their redemption.')) return;
        try {
            await api.delete(`/gamification/admin/shop/${id}`);
            toast.success('Item deleted.');
            load();
        } catch {
            toast.error('Failed to delete item.');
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
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Shop Manager</h1>
                    <p className="text-gray-500 text-sm mt-1">Add, edit, or deactivate reward items. Students purchase items with points.</p>
                </div>
                <Button variant="primary" onClick={() => { resetForm(); setShowForm(true); }}>
                    <FaPlus className="inline mr-2" size={12} /> Add Item
                </Button>
            </div>

            {/* Create / Edit Form */}
            {showForm && (
                <Card className="p-6 mb-6 border-2 border-violet-200 bg-violet-50/40">
                    <h2 className="font-bold text-gray-900 mb-4">{editingId ? 'Edit Item' : 'New Shop Item'}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Name *</label>
                            <input
                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none"
                                value={form.name}
                                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                                placeholder="e.g. Branded T-Shirt"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Emoji</label>
                            <input
                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none"
                                value={form.emoji}
                                onChange={e => setForm(f => ({ ...f, emoji: e.target.value }))}
                                placeholder="🎁"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Tagline *</label>
                            <input
                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none"
                                value={form.tagline}
                                onChange={e => setForm(f => ({ ...f, tagline: e.target.value }))}
                                placeholder="Short description shown to students"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Cost (points) *</label>
                            <input
                                type="number"
                                min={1}
                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none"
                                value={form.cost}
                                onChange={e => setForm(f => ({ ...f, cost: parseInt(e.target.value) || 1 }))}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Type</label>
                            <select
                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none bg-white"
                                value={form.item_type}
                                onChange={e => setForm(f => ({ ...f, item_type: e.target.value }))}
                            >
                                {ITEM_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Card Gradient</label>
                            <select
                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none bg-white"
                                value={form.color}
                                onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
                            >
                                {GRADIENT_OPTIONS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                            </select>
                        </div>
                        {form.item_type === 'monthly' && (
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Monthly Limit</label>
                                <input
                                    type="number"
                                    min={1}
                                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none"
                                    value={form.monthly_limit ?? 1}
                                    onChange={e => setForm(f => ({ ...f, monthly_limit: parseInt(e.target.value) || 1 }))}
                                />
                            </div>
                        )}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Stock <span className="font-normal text-gray-400">(leave blank = unlimited)</span>
                            </label>
                            <input
                                type="number"
                                min={0}
                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-400 focus:outline-none"
                                placeholder="e.g. 5"
                                value={form.stock ?? ''}
                                onChange={e => {
                                    const val = e.target.value;
                                    setForm(f => ({ ...f, stock: val === '' ? null : parseInt(val) || 0 }));
                                }}
                            />
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                            <input
                                type="checkbox"
                                id="requires_approval"
                                checked={form.requires_approval}
                                onChange={e => setForm(f => ({ ...f, requires_approval: e.target.checked }))}
                                className="w-4 h-4 text-violet-600 rounded border-gray-300 focus:ring-violet-500"
                            />
                            <label htmlFor="requires_approval" className="text-sm font-medium text-gray-700 cursor-pointer">
                                Requires HR/CEO Approval
                            </label>
                        </div>
                    </div>
                    <div className="flex gap-3 mt-5">
                        <Button variant="primary" onClick={handleSave} disabled={saving}>
                            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Item'}
                        </Button>
                        <Button variant="ghost" onClick={resetForm}>Cancel</Button>
                    </div>
                </Card>
            )}

            {/* Items Table */}
            <Card className="overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                        <tr>
                            <th className="text-left px-5 py-3 font-semibold text-gray-600">Item</th>
                            <th className="text-left px-5 py-3 font-semibold text-gray-600">Type</th>
                            <th className="text-right px-5 py-3 font-semibold text-gray-600">Cost</th>
                            <th className="text-center px-5 py-3 font-semibold text-gray-600">Stock</th>
                            <th className="text-center px-5 py-3 font-semibold text-gray-600">Status</th>
                            <th className="text-right px-5 py-3 font-semibold text-gray-600">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {items.map(item => (
                            <tr key={item.id} className={`hover:bg-gray-50 transition-colors ${!item.is_active ? 'opacity-50' : ''}`}>
                                <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center text-xl shrink-0`}>
                                            {item.emoji}
                                        </div>
                                        <div>
                                            <p className="font-semibold text-gray-900">{item.name}</p>
                                            <p className="text-xs text-gray-400 line-clamp-1">{item.tagline}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-5 py-4">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full capitalize ${item.item_type === 'permanent' ? 'bg-blue-100 text-blue-700' :
                                        item.item_type === 'monthly' ? 'bg-amber-100 text-amber-700' :
                                            'bg-gray-100 text-gray-600'
                                        }`}>
                                        {item.item_type}
                                    </span>
                                    {item.requires_approval && (
                                        <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-600 border border-amber-200">
                                            Requires Approval
                                        </span>
                                    )}
                                </td>
                                <td className="px-5 py-4 text-right font-bold font-mono text-gray-900">
                                    ⚡ {item.cost.toLocaleString()}
                                </td>
                                <td className="px-5 py-4 text-center">
                                    {item.stock == null ? (
                                        <span className="text-lg text-gray-400" title="Unlimited">∞</span>
                                    ) : (
                                        <div className="flex flex-col items-center">
                                            <span className={`text-sm font-bold ${item.available_stock === 0 ? 'text-red-500' :
                                                    item.available_stock! <= 2 ? 'text-amber-500' :
                                                        'text-green-600'
                                                }`}>
                                                {item.available_stock}
                                            </span>
                                            <span className="text-[10px] text-gray-400">/ {item.stock} total</span>
                                            {item.available_stock === 0 && (
                                                <span className="text-[10px] font-bold text-red-400 bg-red-50 px-1.5 rounded mt-0.5">Out of Stock</span>
                                            )}
                                        </div>
                                    )}
                                </td>
                                <td className="px-5 py-4 text-center">
                                    <button
                                        onClick={() => toggleActive(item)}
                                        className={`text-xl ${item.is_active ? 'text-green-500' : 'text-gray-300'} hover:opacity-70 transition-opacity`}
                                        title={item.is_active ? 'Active — click to deactivate' : 'Inactive — click to activate'}
                                    >
                                        {item.is_active ? <FaToggleOn /> : <FaToggleOff />}
                                    </button>
                                </td>
                                <td className="px-5 py-4">
                                    <div className="flex gap-2 justify-end">
                                        <button
                                            onClick={() => openEdit(item)}
                                            className="p-1.5 text-gray-400 hover:text-violet-600 transition-colors"
                                            title="Edit"
                                        >
                                            <FaEdit size={14} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(item.id)}
                                            className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                                            title="Delete"
                                        >
                                            <FaTrash size={14} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {items.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-5 py-12 text-center text-gray-400">
                                    No shop items yet. Click "Add Item" to create the first one.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </Card>

            {/* Summary */}
            <div className="mt-4 flex gap-4 text-sm text-gray-500">
                <span>{items.filter(i => i.is_active).length} active items</span>
                <span>·</span>
                <span>{items.filter(i => !i.is_active).length} inactive</span>
                <span>·</span>
                <span>Cost range: {items.length > 0 ? `${Math.min(...items.map(i => i.cost)).toLocaleString()} – ${Math.max(...items.map(i => i.cost)).toLocaleString()}` : '—'} pts</span>
            </div>
        </MainLayout >
    );
};

export default ShopManager;
