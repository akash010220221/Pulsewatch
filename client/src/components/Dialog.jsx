import { useEffect, useId, useRef } from 'react';
import Icon from './Icon.jsx';

// Uses the browser's own dialog, which traps focus, closes on Escape and gives
// focus back afterwards. Render it only while it should be open.
export default function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('[data-autofocus]')?.focus();
    return () => dialog.close();
  }, []);

  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={handleCancel}>
      <div className="stack">
        <div className="row spread">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="quiet icon-only" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
