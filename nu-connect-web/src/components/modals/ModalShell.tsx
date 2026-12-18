import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  headerActions?: React.ReactNode;
  hideCloseButton?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Shared modal container: bottom-sheet on mobile (<640px) with 92dvh cap & >=44px touch targets,
 * centered dialog on desktop, and strictly opaque surface over the canvas.
 */
export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  maxWidthClass = 'max-w-2xl',
  headerActions,
  hideCloseButton = false,
  onClose,
  children,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hideCloseButton) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hideCloseButton, onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#58736b]/40 p-2 pt-[env(safe-area-inset-top)] sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !hideCloseButton) onClose();
      }}
    >
      <div
        className={`flex max-h-[92dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[28px] border-[3px] border-white bg-[#fffaf2] text-[#50484b] shadow-[0_7px_0_#d7c0aa] sm:max-h-[90dvh] sm:rounded-[28px]`}
      >
        {/* Mobile Bottom-Sheet Handle */}
        <div className="flex justify-center bg-[#fffaf2] pt-2 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-[#e4d5c6]" />
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-[#f1e4d8] bg-[#fffaf2] px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-black text-[#50484b] sm:text-lg">{title}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            {!hideCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#e4f2e7] text-[#506b58]"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        <div className="overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 [&_button]:min-h-[44px] [&_input:not([type=checkbox]):not([type=radio]):not([type=color])]:min-h-[44px] [&_input:not([type=checkbox]):not([type=radio]):not([type=color])]:rounded-full [&_input:not([type=checkbox]):not([type=radio]):not([type=color])]:text-[16px] sm:[&_input:not([type=checkbox]):not([type=radio]):not([type=color])]:text-sm [&_select]:min-h-[44px] [&_select]:rounded-full [&_select]:text-[16px] sm:[&_select]:text-sm [&_textarea]:min-h-[44px] [&_textarea]:rounded-[20px] [&_textarea]:text-[16px] sm:[&_textarea]:text-sm">
          {children}
        </div>
      </div>
    </div>
  );
};
