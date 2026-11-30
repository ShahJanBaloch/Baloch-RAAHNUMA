// src/pages/student/Notifications.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaBell, FaCheckCircle, FaClock, FaFileAlt, FaInfoCircle } from 'react-icons/fa';
import { studentService } from '../../services/api';
import EmptyState from '../../components/EmptyState';
import { formatDate } from '../../utils/format';

const ICONS = {
  deadline: <FaClock />,
  success: <FaCheckCircle />,
  document: <FaFileAlt />,
  info: <FaInfoCircle />,
};

const TONES = {
  deadline: 'bg-amber-100 text-amber-700',
  success: 'bg-teal-100 text-teal-700',
  document: 'bg-blue-100 text-blue-700',
  info: 'bg-slate-100 text-slate-600',
};

export default function Notifications() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const notes = await studentService.getNotifications();
    setItems(notes);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener('raahnuma:notifications', refresh);
    return () => window.removeEventListener('raahnuma:notifications', refresh);
  }, [load]);

  const unread = useMemo(() => items.filter(item => !item.read).length, [items]);
  const visible = filter === 'unread' ? items.filter(item => !item.read) : items;

  const openNotification = async note => {
    if (!note.read) await studentService.markNotificationRead(note.id);
    if (note.link) navigate(note.link);
  };

  const markRead = async id => {
    const notes = await studentService.markNotificationRead(id);
    setItems(notes);
  };

  const markAll = async () => {
    const notes = await studentService.markAllNotificationsRead();
    setItems(notes);
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-primary">Notifications</h1>
          <p className="mt-2 text-slate-600">Deadline reminders, status updates and missing-document alerts.</p>
        </div>
        {unread > 0 && (
          <button type="button" onClick={markAll} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
            Mark all as read
          </button>
        )}
      </header>

      <div className="flex items-center gap-2">
        {[
          ['all', `All (${items.length})`],
          ['unread', `Unread (${unread})`],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${filter === value ? 'bg-primary text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p role="status" className="py-8 text-center text-slate-500">Loading notifications…</p>
      ) : visible.length ? (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {visible.map(note => (
            <article key={note.id} className={`flex gap-4 p-5 ${note.read ? '' : 'bg-teal-50/40'}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${TONES[note.type] || TONES.info}`}>
                {ICONS[note.type] || ICONS.info}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {note.link ? (
                    <button type="button" onClick={() => openNotification(note)} className={`text-left font-semibold hover:text-secondary ${note.read ? 'text-slate-700' : 'text-primary'}`}>
                      {note.title}
                    </button>
                  ) : (
                    <p className={`font-semibold ${note.read ? 'text-slate-700' : 'text-primary'}`}>{note.title}</p>
                  )}
                  {!note.read && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">New</span>}
                </div>
                <p className="mt-1 text-sm text-slate-600">{note.text}</p>
                <p className="mt-1 text-xs text-slate-400">{formatDate(note.date)}</p>
              </div>
              {!note.read && (
                <button type="button" onClick={() => markRead(note.id)} className="self-start text-xs font-semibold text-secondary hover:underline">
                  Mark read
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FaBell />}
          title={filter === 'unread' ? 'No unread notifications' : 'You’re all caught up'}
          description={filter === 'unread' ? 'Switch to All to see earlier updates.' : 'New reminders will appear here.'}
          action={filter === 'unread' ? <button type="button" onClick={() => setFilter('all')} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">View all</button> : <Link to="/student/explore" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">Explore opportunities</Link>}
        />
      )}
    </section>
  );
}
