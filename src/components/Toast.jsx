import React, { useEffect } from 'react';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

/**
 * Composant Toast pour afficher des notifications
 * @param {Object} props
 * @param {string} props.message - Message à afficher
 * @param {string} props.type - Type de toast: 'success' | 'error' | 'info'
 * @param {boolean} props.show - Afficher ou masquer le toast
 * @param {Function} props.onClose - Fonction appelée pour fermer le toast
 * @param {number} props.duration - Durée d'affichage en ms (défaut: 3000)
 */
export default function Toast({ message, type = 'info', show, onClose, duration = 3000 }) {
  useEffect(() => {
    if (show && duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [show, duration, onClose]);

  if (!show || !message) return null;

  const icons = {
    success: <CheckCircle className="w-5 h-5" />,
    error: <AlertCircle className="w-5 h-5" />,
    info: <Info className="w-5 h-5" />,
  };

  const styles = {
    success: 'bg-green-500/20 border-green-500/50 text-green-300',
    error: 'bg-red-500/20 border-red-500/50 text-red-300',
    info: 'bg-blue-500/20 border-blue-500/50 text-blue-300',
  };

  return (
    <div
      className={`fixed top-4 right-4 z-[100] flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg backdrop-blur-sm min-w-[300px] max-w-[500px] animate-slide-in ${
        styles[type]
      }`}
    >
      {icons[type]}
      <p className="flex-1 text-sm font-medium">{message}</p>
      <button
        onClick={onClose}
        className="text-current/60 hover:text-current transition"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
