import React, { useEffect } from 'react';
import { CheckCircle, XCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(toast.id);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast.id, onClose]);

  const icons = {
    success: <CheckCircle className="text-emerald-400" size={20} color="#10b981" />,
    error: <XCircle className="text-rose-400" size={20} color="#f43f5e" />,
    info: <Info className="text-cyan-400" size={20} color="#38bdf8" />
  };

  return (
    <div className={`toast ${toast.type}`}>
      {icons[toast.type] || icons.info}
      <div className="toast-content">
        <div className="toast-title">{toast.title}</div>
        {toast.message && <div className="toast-message">{toast.message}</div>}
      </div>
      <button className="toast-close" onClick={() => onClose(toast.id)}>
        <X size={16} />
      </button>
    </div>
  );
}
