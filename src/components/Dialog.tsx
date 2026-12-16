import { useEffect, useRef, type ReactNode } from 'react';

export function Dialog({
  title,
  onClose,
  action,
  children,
}: {
  title: string;
  onClose: () => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label={title}
    >
      <header className="sheet-header">
        <button className="back icon-button" onClick={onClose} aria-label="뒤로">
          ‹
        </button>
        <h2>{title}</h2>
        {action ?? <span />}
      </header>
      <div className="sheet-body">{children}</div>
    </dialog>
  );
}
