import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg'
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 bg-brand-900/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      {/* HP: muncul dari bawah (bottom sheet). Layar lebar: kotak di tengah. */}
      <div
        className={cn(
          'relative w-full bg-white shadow-xl border border-brand-200 z-10 flex flex-col',
          'rounded-t-2xl sm:rounded-card px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6',
          'max-h-[88dvh] sm:max-h-[90dvh]',
          maxWidth
        )}
      >
        <span className="sm:hidden mx-auto mb-3 h-1 w-10 rounded-full bg-brand-200" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-brand-200 shrink-0">
          <h3 id="modal-title" className="text-lg sm:text-xl font-bold font-display text-brand-900">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 w-10 h-10 shrink-0 inline-flex items-center justify-center text-slate-wet hover:text-brand-900 rounded-full hover:bg-brand-100 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="pt-4 overflow-y-auto overscroll-contain grow">
          {children}
        </div>
      </div>
    </div>
  );
}
