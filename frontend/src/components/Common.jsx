import { useEffect, useRef } from 'react';
import { AlertCircle, Inbox, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { errorMessage } from '../api/axios';

export function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 p-12 text-slate-500">
      <Loader2 className="animate-spin" size={20} /> Loading…
    </div>
  );
}
export function Empty({ title, children }) {
  return (
    <div className="card flex flex-col items-center py-12 text-center">
      <Inbox size={30} className="mb-3 text-slate-400" />
      <h3 className="font-semibold">{title}</h3>
      {children && <p className="muted mt-2 max-w-sm">{children}</p>}
    </div>
  );
}
export function ErrorState({ message, retry }) {
  return (
    <div className="form-error flex items-center gap-2">
      <AlertCircle size={18} />
      {message}
      {retry && (
        <button className="ml-auto font-semibold underline" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  );
}
export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
export function Modal({ title, onClose, children }) {
  const dialog = useRef();
  useEffect(() => {
    dialog.current.showModal();
    const element = dialog.current;
    return () => {
      element?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="panel w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-slate-200 bg-white p-0 text-inherit shadow-xl backdrop:bg-slate-950/50"
    >
      <div className="flex items-center justify-between border-b border-slate-200 p-5">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button aria-label="Close" className="icon-btn" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}
export function Pagination({ page, setPage, length }) {
  if (page === 1 && length < 25) return null;
  return (
    <div className="flex items-center justify-end gap-3 mt-4">
      <button className="btn" disabled={page === 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <span className="muted">Page {page}</span>
      <button className="btn" disabled={length < 25} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  );
}
export async function action(callback, message) {
  try {
    const result = await callback();
    if (message) toast.success(message);
    return result;
  } catch (error) {
    toast.error(errorMessage(error));
    return null;
  }
}
export function formatDate(value) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';
}
export function localDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export const iso = (value) => (value ? new Date(value).toISOString() : null);
