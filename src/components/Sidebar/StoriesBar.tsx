import React from 'react';
import { Plus } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';

interface StoriesBarProps {
  onOpenCreateStory: () => void;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({ onOpenCreateStory }) => {
  const { stories, setActiveStoryIndex, theme } = useTelegram();
  const { user } = useAuth();
  const isLight = theme === 'light';

  return (
    <div
      className={`flex items-center gap-3.5 px-3.5 py-2 overflow-x-auto no-scrollbar ${
        isLight ? 'bg-white' : 'bg-[#191819]'
      }`}
    >
      {/* Add Story Button */}
      <button
        type="button"
        onClick={onOpenCreateStory}
        className="flex flex-col items-center gap-1 min-w-[52px] cursor-pointer group shrink-0"
      >
        <div
          className={`w-12 h-12 rounded-full border border-dashed flex items-center justify-center transition-colors ${
            isLight
              ? 'border-slate-300 bg-slate-50 text-slate-500 group-hover:border-blue-500 group-hover:text-blue-600'
              : 'border-white/25 bg-[#232223] text-[#8e8d8f] group-hover:border-[#c82348] group-hover:text-white'
          }`}
        >
          <Plus className="w-5 h-5" />
        </div>
        <span
          className={`text-[11px] font-medium truncate max-w-[52px] ${
            isLight ? 'text-slate-600' : 'text-[#8e8d8f]'
          }`}
        >
          Story
        </span>
      </button>

      {/* Stories List */}
      {stories.map((story, idx) => (
        <button
          type="button"
          key={story.id}
          id={`story-item-${story.id}`}
          onClick={() => setActiveStoryIndex(idx)}
          className="flex flex-col items-center gap-1 min-w-[52px] cursor-pointer group shrink-0"
        >
          <div
            className={`w-12 h-12 rounded-full p-[2px] transition-transform group-hover:scale-105 ${
              story.isUnread
                ? isLight
                  ? 'bg-gradient-to-tr from-blue-500 to-sky-400'
                  : 'bg-[#c82348]'
                : isLight
                ? 'bg-slate-200'
                : 'bg-white/20'
            }`}
          >
            <img
              src={story.userAvatar}
              alt={story.userName}
              className={`w-full h-full object-cover rounded-full border-2 ${
                isLight ? 'border-white' : 'border-[#191819]'
              }`}
            />
          </div>
          <span
            className={`text-[11px] font-medium truncate max-w-[56px] ${
              isLight ? 'text-slate-600' : 'text-[#d4d3d5]'
            }`}
          >
            {story.userName}
          </span>
        </button>
      ))}
    </div>
  );
};
