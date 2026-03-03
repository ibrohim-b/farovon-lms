import { useState, useCallback } from 'react';
import { forumAPI } from '../services/api';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ForumAuthor {
  id: string;
  name: string;
  email?: string | null;
  role?: string;
}

export interface Forum {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  creator_id: string;
  creator: ForumAuthor;
  members: Array<{
    forum_id: number;
    user_id: string;
    joined_at: string;
    user: ForumAuthor;
  }>;
  thread_count: number;
}

export interface ForumReply {
  id: number;
  thread_id: number;
  author_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  author: ForumAuthor;
}

export interface ForumThread {
  id: number;
  forum_id: number;
  author_id: string;
  title: string;
  body: string;
  status: 'OPEN' | 'CLOSED' | 'ARCHIVED';
  is_pinned: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
  author: ForumAuthor;
  reply_count?: number;          // present in list view
  last_reply?: ForumReply | null;// present in list view
  replies?: ForumReply[];        // present in detail view
}

// ─── Hook ───────────────────────────────────────────────────────────────────

export const useForum = () => {
  const [forums, setForums] = useState<Forum[]>([]);
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [currentThread, setCurrentThread] = useState<ForumThread | null>(null);
  const [currentForum, setCurrentForum] = useState<Forum | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleErr = (err: any) =>
    setError(err.response?.data?.detail || 'An error occurred');

  // ─── Forum Boards ──────────────────────────────────────────────────────────

  const getForums = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await forumAPI.getForums();
      setForums(res.data);
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const createForum = useCallback(async (name: string, description?: string) => {
    setLoading(true); setError(null);
    try {
      const res = await forumAPI.createForum({ name, description });
      setForums(prev => [...prev, res.data]);
      return res.data as Forum;
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const updateForum = useCallback(async (forumId: number, name?: string, description?: string) => {
    setLoading(true); setError(null);
    try {
      const res = await forumAPI.updateForum(forumId, { name, description });
      setForums(prev => prev.map(f => f.id === forumId ? res.data : f));
      return res.data as Forum;
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const deleteForum = useCallback(async (forumId: number) => {
    setLoading(true); setError(null);
    try {
      await forumAPI.deleteForum(forumId);
      setForums(prev => prev.filter(f => f.id !== forumId));
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const joinForum = useCallback(async (forumId: number) => {
    setError(null);
    try { await forumAPI.joinForum(forumId); }
    catch (err) { handleErr(err); }
  }, []);

  // ─── Threads ───────────────────────────────────────────────────────────────

  const getThreads = useCallback(async (forumId: number) => {
    setLoading(true); setError(null);
    try {
      const res = await forumAPI.getThreads(forumId);
      setThreads(res.data);
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const getThread = useCallback(async (forumId: number, threadId: number) => {
    setLoading(true); setError(null);
    try {
      const res = await forumAPI.getThread(forumId, threadId);
      setCurrentThread(res.data);
      return res.data as ForumThread;
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const createThread = useCallback(async (forumId: number, title: string, body: string) => {
    setLoading(true); setError(null);
    try {
      const res = await forumAPI.createThread(forumId, { title, body });
      return res.data as ForumThread;
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const updateThread = useCallback(async (forumId: number, threadId: number, title?: string, body?: string) => {
    setLoading(true); setError(null);
    try {
      const res = await forumAPI.updateThread(forumId, threadId, { title, body });
      setCurrentThread(res.data);
      setThreads(prev => prev.map(t => t.id === threadId ? res.data : t));
      return res.data as ForumThread;
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const deleteThread = useCallback(async (forumId: number, threadId: number) => {
    setLoading(true); setError(null);
    try {
      await forumAPI.deleteThread(forumId, threadId);
      setThreads(prev => prev.filter(t => t.id !== threadId));
    } catch (err) { handleErr(err); }
    finally { setLoading(false); }
  }, []);

  const archiveThread = useCallback(async (forumId: number, threadId: number) => {
    setError(null);
    try {
      const res = await forumAPI.archiveThread(forumId, threadId);
      // Refresh thread state
      setCurrentThread(prev => prev ? { ...prev, status: res.data.status } : prev);
      setThreads(prev => prev.map(t => t.id === threadId ? { ...t, status: res.data.status } : t));
    } catch (err) { handleErr(err); }
  }, []);

  const pinThread = useCallback(async (forumId: number, threadId: number) => {
    setError(null);
    try {
      const res = await forumAPI.pinThread(forumId, threadId);
      setCurrentThread(prev => prev ? { ...prev, is_pinned: res.data.is_pinned } : prev);
      setThreads(prev => prev.map(t => t.id === threadId ? { ...t, is_pinned: res.data.is_pinned } : t));
    } catch (err) { handleErr(err); }
  }, []);

  // ─── Replies ───────────────────────────────────────────────────────────────

  const postReply = useCallback(async (forumId: number, threadId: number, content: string) => {
    setError(null);
    try {
      const res = await forumAPI.postReply(forumId, threadId, { content });
      setCurrentThread(prev =>
        prev ? { ...prev, replies: [...(prev.replies || []), res.data] } : prev
      );
      return res.data as ForumReply;
    } catch (err) { handleErr(err); }
  }, []);

  const updateReply = useCallback(async (
    forumId: number, threadId: number, replyId: number, content: string
  ) => {
    setError(null);
    try {
      const res = await forumAPI.updateReply(forumId, threadId, replyId, { content });
      setCurrentThread(prev =>
        prev ? {
          ...prev,
          replies: prev.replies?.map(r => r.id === replyId ? res.data : r)
        } : prev
      );
      return res.data as ForumReply;
    } catch (err) { handleErr(err); }
  }, []);

  const deleteReply = useCallback(async (forumId: number, threadId: number, replyId: number) => {
    setError(null);
    try {
      await forumAPI.deleteReply(forumId, threadId, replyId);
      setCurrentThread(prev =>
        prev ? { ...prev, replies: prev.replies?.filter(r => r.id !== replyId) } : prev
      );
    } catch (err) { handleErr(err); }
  }, []);

  return {
    forums, threads, currentThread, currentForum, loading, error,
    setCurrentForum,
    getForums, createForum, updateForum, deleteForum, joinForum,
    getThreads, getThread, createThread, updateThread, deleteThread,
    archiveThread, pinThread,
    postReply, updateReply, deleteReply,
  };
};
