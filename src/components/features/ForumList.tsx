import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Pencil, Trash2, ChevronRight, Users, MessageSquare } from 'lucide-react';
import { useForum } from '../../hooks/useForum';
import { useAuth } from '../../hooks/useAuth';
import '../../pages/forum/ForumThreadList.css';


const PRIVILEGED = ['ADMIN', 'HR', 'MENTOR', 'CEO'];

const initials = (name: string) =>
  name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

const relativeTime = (str: string) => {
  const d = Math.floor((Date.now() - new Date(str).getTime()) / 86400000);
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d}d ago`;
};

export const ForumList: React.FC = () => {
  const navigate = useNavigate();
  const { forums, loading, error, getForums, createForum, deleteForum, updateForum } = useForum();
  const { user } = useAuth();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({ name: '', description: '' });

  const isPrivileged = PRIVILEGED.includes(user?.role ?? '');

  useEffect(() => { getForums(); }, []);

  const handleCreate = async () => {
    if (!formData.name.trim()) return;
    await createForum(formData.name, formData.description);
    setFormData({ name: '', description: '' });
    setShowForm(false);
    getForums();
  };

  const handleUpdate = async (id: number) => {
    if (!formData.name.trim()) return;
    await updateForum(id, formData.name, formData.description);
    setFormData({ name: '', description: '' });
    setEditingId(null);
    getForums();
  };

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!confirm('Delete this forum board and all its threads?')) return;
    await deleteForum(id);
    getForums();
  };

  const filtered = useMemo(() =>
    forums.filter(f =>
      f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (f.description ?? '').toLowerCase().includes(searchQuery.toLowerCase())
    ), [forums, searchQuery]);

  const isModal = showForm || editingId !== null;

  return (
    <div className="forum-boards-page">
      {/* Breadcrumb */}
      <nav className="forum-breadcrumb">
        <span className="crumb-home">Forum</span>
      </nav>

      {/* Page header */}
      <div className="forum-page-header">
        <div>
          <h1>Discussion Boards</h1>
          <p>Browse community boards and start a thread</p>
        </div>
        <button className="btn-primary-action" onClick={() => { setShowForm(true); setEditingId(null); setFormData({ name: '', description: '' }); }}>
          <Plus size={16} />
          New Board
        </button>
      </div>

      {/* Search */}
      <div className="forum-search-bar">
        <Search size={16} className="search-icon" />
        <input
          type="text"
          placeholder="Search boards…"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Content layout: board list + right panel */}
      <div className="forum-content-layout">
        {/* Board list */}
        <div className="board-list-section">
          {error && <div className="forum-error">{error}</div>}

          {loading && filtered.length === 0 ? (
            <div className="forum-spinner"><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-boards">
              <MessageSquare size={40} strokeWidth={1.5} />
              <p>{searchQuery ? 'No boards match your search.' : 'No boards yet. Create the first one!'}</p>
            </div>
          ) : (
            <div className="board-list">
              {filtered.map((forum, i) => (
                <div key={forum.id}>
                  <div
                    className="board-row"
                    onClick={() => navigate(`/forum/${forum.id}`)}
                  >
                    {/* Icon */}
                    <div className="board-icon">{initials(forum.name)}</div>

                    {/* Main info */}
                    <div className="board-info">
                      <div className="board-name-row">
                        <h3>{forum.name}</h3>
                        {forum.creator_id === user?.id && <span className="badge-creator">You</span>}
                      </div>
                      <p className="board-desc">{forum.description || 'No description.'}</p>
                      <div className="board-meta">
                        <span><Users size={12} /> {forum.members?.length ?? 0} members</span>
                        <span><MessageSquare size={12} /> {forum.thread_count ?? 0} threads</span>
                        <span>Created {relativeTime(forum.created_at)}</span>
                      </div>
                    </div>

                    {/* Right: actions + arrow */}
                    <div className="board-right">
                      {isPrivileged && (
                        <div className="board-actions">
                          <button className="icon-btn" title="Edit" onClick={e => {
                            e.stopPropagation();
                            setFormData({ name: forum.name, description: forum.description ?? '' });
                            setEditingId(forum.id);
                            setShowForm(false);
                          }}>
                            <Pencil size={14} />
                          </button>
                          <button className="icon-btn danger" title="Delete" onClick={e => handleDelete(e, forum.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                      <ChevronRight size={18} className="board-arrow" />
                    </div>
                  </div>
                  {i < filtered.length - 1 && <div className="row-divider" />}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right sidebar panel */}
        <aside className="forum-side-panel">
          <div className="side-widget">
            <h4>📌 About Forums</h4>
            <p>Start a thread to ask questions, share ideas, or discuss topics with your peers.</p>
          </div>
          <div className="side-widget">
            <h4>🏆 Top Boards</h4>
            {forums.slice(0, 5).map(f => (
              <button key={f.id} className="side-board-link" onClick={() => navigate(`/forum/${f.id}`)}>
                <span className="side-icon">{initials(f.name)}</span>
                <span>{f.name}</span>
              </button>
            ))}
          </div>
        </aside>
      </div>

      {/* Create / Edit modal */}
      {isModal && (
        <div className="forum-modal-overlay" onClick={() => { setShowForm(false); setEditingId(null); }}>
          <div className="forum-modal" onClick={e => e.stopPropagation()}>
            <h2>{editingId !== null ? 'Edit Board' : 'Create New Board'}</h2>
            <input
              className="forum-input"
              placeholder="Board name"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              autoFocus
            />
            <textarea
              className="forum-textarea"
              placeholder="Description (optional)"
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              rows={3}
            />
            <div className="modal-footer">
              <button className="btn-ghost" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</button>
              <button className="btn-primary-action" onClick={() => editingId !== null ? handleUpdate(editingId) : handleCreate()}>
                {editingId !== null ? 'Save Changes' : 'Create Board'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
