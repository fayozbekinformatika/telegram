import React, { useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';

interface StoryArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ARCHIVE_PARTICLES = [
  { top: '8%', left: '14%', size: 2, opacity: 0.45 },
  { top: '12%', left: '78%', size: 3, opacity: 0.35 },
  { top: '18%', left: '44%', size: 5, opacity: 0.65, star: true },
  { top: '24%', left: '22%', size: 2, opacity: 0.3 },
  { top: '28%', left: '89%', size: 2, opacity: 0.4 },
  { top: '36%', left: '66%', size: 3, opacity: 0.45 },
  { top: '42%', left: '51%', size: 6, opacity: 0.85 },
  { top: '49%', left: '18%', size: 2, opacity: 0.35 },
  { top: '56%', left: '82%', size: 2, opacity: 0.35 },
  { top: '63%', left: '38%', size: 5, opacity: 0.5, star: true },
  { top: '71%', left: '72%', size: 2, opacity: 0.3 },
  { top: '78%', left: '15%', size: 6, opacity: 0.65, star: true },
  { top: '84%', left: '56%', size: 3, opacity: 0.4 },
  { top: '88%', left: '87%', size: 5, opacity: 0.6, star: true },
];

export const StoryArchiveModal: React.FC<StoryArchiveModalProps> = ({ isOpen, onClose }) => {
  const { stories, theme, setActiveStoryIndex } = useTelegram();
  const { user } = useAuth();
  const isLight = theme === 'light';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const myArchivedStories = stories.filter(
    (s) => s.userId === user?.id || s.userId === 'user_me'
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-y-auto animate-in fade-in duration-150 ${
        isLight ? 'bg-slate-50 text-slate-800' : 'bg-[#141315] text-white'
      }`}
    >
      {/* Subtle decorative starfield particles */}
      {!isLight && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          {ARCHIVE_PARTICLES.map((dot, idx) => (
            <div
              key={idx}
              style={{
                top: dot.top,
                left: dot.left,
                opacity: dot.opacity,
              }}
              className="absolute text-white/80 select-none"
            >
              {dot.star ? (
                <span className="text-[11px] leading-none">❄</span>
              ) : (
                <span
                  style={{ width: dot.size, height: dot.size }}
                  className="block rounded-full bg-white"
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 px-6 py-5 max-w-3xl w-full">
        <div className="flex items-center gap-2 mb-3">
          <button
            type="button"
            onClick={onClose}
            className={`p-1 -ml-1.5 rounded-full transition-colors cursor-pointer ${
              isLight
                ? 'text-blue-600 hover:bg-slate-200/70'
                : 'text-[#e84367] hover:bg-white/[0.06]'
            }`}
            title="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[20px] font-semibold leading-tight">Story archive</h1>
        </div>

        <p className={`text-[12px] mb-5 ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
          Only you can see your archive. Stories you keep stay here; the rest are deleted 30 days after their day ends.
        </p>

        {myArchivedStories.length === 0 ? (
          <div
            className={`max-w-[400px] rounded-xl border border-dashed px-4 py-3.5 text-[12.5px] ${
              isLight
                ? 'border-slate-300 text-slate-500 bg-white/70'
                : 'border-white/[0.15] text-[#8e8d8f] bg-white/[0.01]'
            }`}
          >
            Stories you post appear here after their day ends.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl">
            {myArchivedStories.map((story) => {
              const globalIdx = stories.findIndex((s) => s.id === story.id);
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    if (globalIdx >= 0) setActiveStoryIndex(globalIdx);
                  }}
                  className="aspect-[9/14] rounded-xl overflow-hidden border border-white/10 relative group cursor-pointer"
                >
                  <img
                    src={story.mediaUrl}
                    alt={story.caption || 'Archived story'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent text-left">
                    <div className="text-[11px] text-white/90 truncate">{story.timestamp}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
