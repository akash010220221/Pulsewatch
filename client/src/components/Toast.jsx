import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ToastContext = createContext(() => {});

// Returns a function that shows a short message, such as toast('Monitor added').
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  // A new object each time, so repeating a message restarts the timer.
  const show = useCallback((message) => setToast({ message }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div className="toasts" role="status">
        {toast && <p className="toast">{toast.message}</p>}
      </div>
    </ToastContext>
  );
}
