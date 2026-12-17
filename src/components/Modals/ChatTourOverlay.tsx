import React, { useEffect, useLayoutEffect, useState, useCallback } from 'react';
import { X } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';

interface ChatTourOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TourStep {
  id: string;
  targetSelector: string;
  title: string;
  description: string;
  rounded: 'full' | 'xl' | '2xl' | 'none';
  padding: number;
  placement: 'right-of-sidebar' | 'right-of-menu' | 'left-of-fab' | 'left-of-chat' | 'above-composer' | 'above-emoji';
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'chats',
    targetSelector: '[data-tour-id="tour-chats"]',
    title: 'Your chats',
    description: 'All your conversations live here. The tabs split them into private chats, groups and your own folders.',
    rounded: 'xl',
    padding: 4,
    placement: 'right-of-sidebar',
  },
  {
    id: 'menu',
    targetSelector: '[data-tour-id="tour-menu"]',
    title: 'Main menu',
    description: 'Saved Messages, archived chats, contacts, and new groups and folders.',
    rounded: 'full',
    padding: 4,
    placement: 'right-of-menu',
  },
  {
    id: 'compose',
    targetSelector: '[data-tour-id="tour-compose"]',
    title: 'Start a new chat',
    description:
      'People from your groups you can write to straight away. Anyone else you find by search has to accept your request first — and requests sent to you wait at the top of the list.',
    rounded: 'full',
    padding: 6,
    placement: 'left-of-fab',
  },
  {
    id: 'conversation',
    targetSelector: '[data-tour-id="tour-conversation"]',
    title: 'Conversation view',
    description: 'Messages in the selected chat show up here.',
    rounded: 'none',
    padding: 0,
    placement: 'left-of-chat',
  },
  {
    id: 'composer',
    targetSelector: '[data-tour-id="tour-composer"]',
    title: 'Write a message',
    description: 'Type here to send text, voice or files.',
    rounded: 'full',
    padding: 6,
    placement: 'above-composer',
  },
  {
    id: 'emoji',
    targetSelector: '[data-tour-id="tour-emoji"]',
    title: 'Emoji, stickers and GIFs',
    description: 'All three are behind this button.',
    rounded: 'full',
    padding: 4,
    placement: 'above-emoji',
  },
];

export const ChatTourOverlay: React.FC<ChatTourOverlayProps> = ({ isOpen, onClose }) => {
  const { theme, activeChatId, setActiveChatId } = useTelegram();
  const isLight = theme === 'light';
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Ensure a chat is open when reaching composer/emoji steps so the real controls are visible
  useEffect(() => {
    if (!isOpen) return;
    if (stepIndex >= 3 && !activeChatId) {
      setActiveChatId('chat_saved');
    }
  }, [isOpen, stepIndex, activeChatId, setActiveChatId]);

  const measureTarget = useCallback(() => {
    if (!isOpen) return;
    const step = TOUR_STEPS[stepIndex];
    const el = document.querySelector(step.targetSelector) as HTMLElement | null;
    if (el) {
      setTargetRect(el.getBoundingClientRect());
    } else {
      setTargetRect(null);
    }
  }, [isOpen, stepIndex]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measureTarget();
    const timer = setTimeout(measureTarget, 60);
    window.addEventListener('resize', measureTarget);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
    };
  }, [isOpen, stepIndex, activeChatId, measureTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (stepIndex < TOUR_STEPS.length - 1) setStepIndex((i) => i + 1);
        else onClose();
      }
      if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIndex, onClose]);

  if (!isOpen) return null;

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth =
    step.id === 'compose' && targetRect
      ? Math.min(276, Math.max(220, targetRect.left - 24))
      : 292;

  const getCardStyle = (): React.CSSProperties => {
    if (!targetRect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: cardWidth,
      };
    }

    let left = 24;
    let top = 120;

    switch (step.placement) {
      case 'right-of-sidebar':
        left = targetRect.right + 16;
        top = Math.min(vh - 200, Math.max(80, targetRect.top + 48));
        break;
      case 'right-of-menu':
        left = Math.max(16, targetRect.left + 32);
        top = targetRect.top - 12;
        break;
      case 'left-of-fab':
        left = Math.max(12, targetRect.left - cardWidth - 14);
        top = Math.max(16, targetRect.bottom - 205);
        break;
      case 'left-of-chat':
        left = Math.max(16, targetRect.left - 245);
        top = Math.min(vh - 180, Math.max(90, targetRect.top + targetRect.height * 0.4));
        break;
      case 'above-composer':
        left = Math.min(vw - cardWidth - 16, Math.max(16, targetRect.left + targetRect.width * 0.35));
        top = Math.max(16, targetRect.top - 156);
        break;
      case 'above-emoji':
        left = Math.min(vw - cardWidth - 16, Math.max(16, targetRect.right - cardWidth + 40));
        top = Math.max(16, targetRect.top - 156);
        break;
    }

    // Clamp cleanly within viewport on smaller screens
    left = Math.min(Math.max(12, left), vw - cardWidth - 12);
    top = Math.min(Math.max(12, top), vh - 210);

    return { left, top, width: cardWidth };
  };

  const spotlightRadius =
    step.rounded === 'full'
      ? '9999px'
      : step.rounded === '2xl'
      ? '16px'
      : step.rounded === 'xl'
      ? '12px'
      : '0px';

  return (
    <div className="fixed inset-0 z-[70]">
      {/* Clickable transparent backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Spotlight Cutout */}
      {targetRect ? (
        <div
          className={`fixed pointer-events-none transition-all duration-200 ease-out ${
            step.id === 'emoji' || step.id === 'menu' || step.id === 'compose'
              ? 'ring-2 ring-white/30'
              : 'ring-1 ring-white/15'
          }`}
          style={{
            top: targetRect.top - step.padding,
            left: targetRect.left - step.padding,
            width: targetRect.width + step.padding * 2,
            height: targetRect.height + step.padding * 2,
            borderRadius: spotlightRadius,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.62)',
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/60 pointer-events-none" />
      )}

      {/* Tour Step Popover Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={getCardStyle()}
        className={`fixed z-[75] rounded-2xl border p-4 shadow-2xl transition-all duration-200 ease-out ${
          isLight
            ? 'bg-white text-slate-800 border-slate-200'
            : 'bg-[#252425] text-white border-white/[0.08]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[14.5px] font-semibold leading-snug">{step.title}</h3>
          <button
            type="button"
            onClick={onClose}
            className={`p-0.5 rounded-full transition-colors cursor-pointer shrink-0 ${
              isLight ? 'text-slate-400 hover:text-slate-700' : 'text-[#8e8d8f] hover:text-white'
            }`}
            title="Close tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-[12.5px] leading-relaxed mt-1.5 mb-4 ${isLight ? 'text-slate-600' : 'text-[#9c9b9d]'}`}>
          {step.description}
        </p>

        <div className="flex items-center justify-between gap-2">
          <span className={`text-[11.5px] tabular-nums ${isLight ? 'text-slate-400' : 'text-[#8e8d8f]'}`}>
            {stepIndex + 1} of {TOUR_STEPS.length}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className={`px-3 py-1 rounded-lg text-[12.5px] font-medium transition-colors ${
                isFirst
                  ? isLight
                    ? 'bg-slate-100 text-slate-300 cursor-default'
                    : 'bg-[#302f31] text-[#6e6d6f] cursor-default'
                  : isLight
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer'
                  : 'bg-[#353436] text-[#d4d3d5] hover:bg-[#434244] cursor-pointer'
              }`}
            >
              Back
            </button>

            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setStepIndex((i) => i + 1);
              }}
              className={`px-3.5 py-1 rounded-lg text-[12.5px] font-semibold text-white transition-colors cursor-pointer ${
                isLight ? 'bg-blue-500 hover:bg-blue-600' : 'bg-[#c82348] hover:bg-[#b31e40]'
              }`}
            >
              {isLast ? 'Got it' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
