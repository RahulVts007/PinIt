import { useState } from 'react';
import {
  Bookmark,
  Pin,
  CalendarDays,
  Paperclip,
  ExternalLink,
  Pencil,
  Trash2,
  Check,
  Eye,
  BellPlus,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { action, Field, Modal, formatDate, localDate, iso } from './Common';

export const categories = [
  'general',
  'announcement',
  'exam',
  'placement',
  'event',
  'assignment',
  'scholarship',
];
export const categoryLabel = (type) => type?.charAt(0).toUpperCase() + type?.slice(1);
const categoryColors = {
  announcement: 'bg-indigo-100 text-indigo-700',
  exam: 'bg-amber-100 text-amber-800',
  placement: 'bg-emerald-100 text-emerald-700',
  event: 'bg-purple-100 text-purple-700',
  assignment: 'bg-blue-100 text-blue-700',
  scholarship: 'bg-pink-100 text-pink-700',
};

export function NoticeCard({ post, canEdit, manager, onEdit, reload }) {
  const [reminder, setReminder] = useState(false);
  const [date, setDate] = useState('');
  const [details, setDetails] = useState(false);
  const [reads, setReads] = useState(null);
  const act = async (callback, message) => {
    if (await action(callback, message)) reload();
  };
  return (
    <article className="card flex min-h-52 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={'badge ' + (categoryColors[post.type] || '')}>{categoryLabel(post.type)}</span>
        {post.pinned && (
          <span className="badge">
            <Pin size={12} /> Pinned
          </span>
        )}
        {post.priority !== 'normal' && (
          <span
            className={`badge ${post.priority === 'urgent' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}
          >
            {categoryLabel(post.priority)}
          </span>
        )}
        {!post.published && <span className="badge">Scheduled</span>}
        {post.expiresAt && new Date(post.expiresAt) <= new Date() && <span className="badge">Expired</span>}
        <button
          aria-label={post.saved ? 'Remove bookmark' : 'Bookmark notice'}
          className="icon-btn ml-auto"
          onClick={() =>
            act(
              () => api.put('/posts/' + post.id + '/bookmark', { saved: !post.saved }),
              post.saved ? 'Bookmark removed' : 'Notice saved'
            )
          }
        >
          <Bookmark
            size={19}
            fill={post.saved ? 'currentColor' : 'none'}
            className={post.saved ? 'text-indigo-600' : ''}
          />
        </button>
      </div>
      <button
        className="text-left text-lg font-semibold hover:text-indigo-600"
        onClick={async () => {
          setDetails(true);
          if (!post.read) await act(() => api.put('/posts/' + post.id + '/read'));
        }}
      >
        {post.title}
      </button>
      <p className="muted line-clamp-3 whitespace-pre-wrap break-words">
        {post.description || 'No description.'}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {post.tags?.map((t) => (
          <span key={t.tag} className="badge">
            #{t.tag}
          </span>
        ))}
      </div>
      {post.dueDate && (
        <p className="flex items-center gap-2 text-sm font-medium text-indigo-600">
          <CalendarDays size={16} /> {formatDate(post.dueDate)}
        </p>
      )}
      {post.link && (
        <a
          className="flex items-center gap-1 text-sm font-medium"
          href={post.link}
          target="_blank"
          rel="noreferrer"
        >
          <ExternalLink size={15} /> Resource link
        </a>
      )}
      {post.attachments?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {post.attachments.map((file) => (
            <a
              className="btn max-w-full truncate text-xs"
              key={file.id}
              href={'/api/posts/' + post.id + '/attachments/' + file.id}
            >
              <Paperclip size={14} />
              {file.name}
            </a>
          ))}
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-slate-200 pt-3">
        <span className="muted mr-auto text-xs">
          {post.creator?.name || 'Unknown'} · {new Date(post.createdAt).toLocaleDateString()}
        </span>
        {post.read ? (
          <span className="text-xs text-emerald-600" title="Read">
            <Check size={17} />
          </span>
        ) : (
          <button
            aria-label="Mark as read"
            className="icon-btn"
            onClick={() => act(() => api.put('/posts/' + post.id + '/read'), 'Marked as read')}
          >
            <Check size={17} />
          </button>
        )}
        <button
          className="icon-btn"
          aria-label="Set reminder"
          onClick={() => {
            // Use the deadline only if it is far enough ahead to survive minute rounding.
            const fallback = new Date(Date.now() + 60 * 60 * 1000);
            const deadline = new Date(post.dueDate);
            const preferred = post.dueDate && deadline.getTime() > Date.now() + 60000 ? deadline : fallback;
            setDate(localDate(preferred));
            setReminder(true);
          }}
        >
          <BellPlus size={18} />
        </button>
        {manager && (
          <button
            className="icon-btn"
            aria-label="Read count"
            onClick={async () => {
              const result = await action(() => api.get('/posts/' + post.id + '/reads'));
              if (result) setReads(result.data.data.count);
            }}
          >
            <Eye size={18} />
            {reads !== null && <span className="ml-1 text-xs">{reads}</span>}
          </button>
        )}
        {canEdit && (
          <>
            <button className="icon-btn" aria-label="Edit notice" onClick={() => onEdit(post)}>
              <Pencil size={16} />
            </button>
            <button
              className="icon-btn hover:text-red-600"
              aria-label="Delete notice"
              onClick={() => {
                if (confirm('Delete this notice and its attachments?'))
                  act(() => api.delete('/posts/' + post.id), 'Notice deleted');
              }}
            >
              <Trash2 size={16} />
            </button>
          </>
        )}
      </div>
      {details && (
        <Modal title={post.title} onClose={() => setDetails(false)}>
          <div className="space-y-4">
            <p className="whitespace-pre-wrap break-words text-sm">{post.description || 'No description.'}</p>
            <p className="muted">
              Posted by {post.creator?.name} · {formatDate(post.createdAt)}
            </p>
            {post.dueDate && <p className="muted">Deadline: {formatDate(post.dueDate)}</p>}
          </div>
        </Modal>
      )}
      {reminder && (
        <Modal title="Set personal reminder" onClose={() => setReminder(false)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const result = await action(
                () =>
                  api.post('/reminders', {
                    organizationId: post.organizationId,
                    title: post.title,
                    dueDate: iso(date),
                  }),
                'Reminder created'
              );
              if (result) setReminder(false);
            }}
          >
            <p className="muted">{post.title}</p>
            <Field label="Remind me at">
              <input
                className="field"
                type="datetime-local"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <button className="btn btn-primary w-full">Save reminder</button>
          </form>
        </Modal>
      )}
    </article>
  );
}

export function NoticeForm({ post, organizationId, manager, onClose, reload }) {
  const [form, setForm] = useState({
    title: post?.title || '',
    description: post?.description || '',
    type: categories.includes(post?.type) ? post.type : 'general',
    priority: post?.priority || 'normal',
    tags: post?.tags?.map((t) => t.tag).join(', ') || '',
    link: post?.link || '',
    dueDate: localDate(post?.dueDate),
    publishAt: localDate(post?.publishAt),
    expiresAt: localDate(post?.expiresAt),
    pinned: post?.pinned || false,
  });
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [attachments, setAttachments] = useState(post?.attachments || []);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const payload = {
      ...form,
      organizationId,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      dueDate: iso(form.dueDate),
      publishAt: iso(form.publishAt),
      expiresAt: iso(form.expiresAt),
    };
    if (post && (post.published || form.publishAt === localDate(post.publishAt))) delete payload.publishAt;
    const result = await action(
      () => (post ? api.patch('/posts/' + post.id, payload) : api.post('/posts', payload)),
      post ? 'Notice updated' : 'Notice saved'
    );
    if (result) {
      if (file) {
        const body = new FormData();
        body.append('file', file);
        await action(
          () => api.post('/posts/' + result.data.data.id + '/attachments', body),
          'Attachment added'
        );
      }
      reload();
      onClose();
    }
    setBusy(false);
  }
  return (
    <Modal title={post ? 'Edit notice' : 'New notice'} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Title">
          <input className="field" required maxLength={150} {...bind('title')} />
        </Field>
        <Field label="Description">
          <textarea className="field" rows="4" maxLength={10000} {...bind('description')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select className="field" {...bind('type')}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select className="field" {...bind('priority')}>
              <option value="normal">Normal</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent</option>
            </select>
          </Field>
        </div>
        <Field label="Tags (comma separated)">
          <input className="field" placeholder="semester, registration" {...bind('tags')} />
        </Field>
        <Field label="Resource link (optional)">
          <input className="field" type="url" {...bind('link')} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Deadline">
            <input className="field" type="datetime-local" {...bind('dueDate')} />
          </Field>
          <Field label="Expires at">
            <input className="field" type="datetime-local" {...bind('expiresAt')} />
          </Field>
        </div>
        {(!post || !post.published) && (
          <Field label="Schedule publication (optional; clear to publish now)">
            <input className="field" type="datetime-local" {...bind('publishAt')} />
          </Field>
        )}
        {manager && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
            />{' '}
            Pin notice to the top
          </label>
        )}
        <Field label="Attachment (PDF, PNG or JPEG, up to 5 MB)">
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            className="field"
            onChange={(e) => setFile(e.target.files[0] || null)}
          />
        </Field>
        {attachments.map((a) => (
          <div key={a.id} className="flex items-center justify-between text-sm">
            {a.name}
            <button
              type="button"
              aria-label="Remove attachment"
              className="icon-btn"
              onClick={async () => {
                if (
                  await action(
                    () => api.delete('/posts/' + post.id + '/attachments/' + a.id),
                    'Attachment removed'
                  )
                ) {
                  setAttachments(attachments.filter((x) => x.id !== a.id));
                  reload();
                }
              }}
            >
              <X size={16} />
            </button>
          </div>
        ))}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Saving…' : post ? 'Save changes' : 'Publish / schedule notice'}
        </button>
      </form>
    </Modal>
  );
}
