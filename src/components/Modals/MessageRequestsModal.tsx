import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';

interface MessageRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MessageRequestsModal: React.FC<MessageRequestsModalProps> = ({ isOpen, onClose }) => {
  const { theme } = useTelegram();
  const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received');
  const isLight = theme === 'light';

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      <div
        className={`relative w-full max-w-[380px] rounded-2xl shadow-2xl z-10 border p-5 animate-in fade-in zoom-in-95 ${
          isLight
            ? 'bg-white text-slate-800 border-slate-200'
            : 'bg-[#191819] text-white border-white/[0.08]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-3.5 mb-4">
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-full transition-colors cursor-pointer ${
              isLight
                ? 'text-slate-500 hover:bg-slate-100'
                : 'text-[#9c9b9d] hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
          <h2 className="text-[16px] font-semibold leading-tight">Message requests</h2>
        </div>

        {/* Tabs */}
        <div
          className={`flex items-center gap-2 pb-3.5 border-b ${
            isLight ? 'border-slate-200' : 'border-white/[0.06]'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab('received')}
            className={`px-3.5 py-1 rounded-full text-[12.5px] transition-colors cursor-pointer ${
              activeTab === 'received'
                ? isLight
                  ? 'bg-blue-500 text-white font-semibold'
                  : 'bg-[#c82348] text-white font-semibold'
                : isLight
                ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 font-medium'
                : 'text-[#9c9b9d] hover:text-white hover:bg-white/[0.05] font-medium'
            }`}
          >
            Received
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sent')}
            className={`px-3.5 py-1 rounded-full text-[12.5px] transition-colors cursor-pointer ${
              activeTab === 'sent'
                ? isLight
                  ? 'bg-blue-500 text-white font-semibold'
                  : 'bg-[#c82348] text-white font-semibold'
                : isLight
                ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 font-medium'
                : 'text-[#9c9b9d] hover:text-white hover:bg-white/[0.05] font-medium'
            }`}
          >
            Sent
          </button>
        </div>

        {/* Body */}
        <div className="py-8 flex items-center justify-center text-center">
          <p className={`text-[12.5px] ${isLight ? 'text-slate-400' : 'text-[#8e8d8f]'}`}>
            {activeTab === 'received'
              ? 'No one is asking to message you'
              : 'No sent message requests'}
          </p>
        </div>
      </div>
    </div>
  );
};
