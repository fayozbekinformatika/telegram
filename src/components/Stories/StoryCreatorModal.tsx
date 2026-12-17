import React, { useState, useRef } from 'react';
import { X, Image as ImageIcon } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';

interface StoryCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StoryCreatorModal: React.FC<StoryCreatorModalProps> = ({ isOpen, onClose }) => {
  const { addStory, theme } = useTelegram();
  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [caption, setCaption] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isLight = theme === 'light';

  if (!isOpen) return null;

  const handleFile = (file: File) => {
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setMediaUrl(result);
        setMediaType(isVideo ? 'video' : 'image');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const resetAndClose = () => {
    setMediaUrl('');
    setMediaType('image');
    setCaption('');
    setIsDragging(false);
    onClose();
  };

  const handleShare = () => {
    if (!mediaUrl) return;
    addStory(mediaUrl, caption.trim() || undefined, mediaType);
    resetAndClose();
  };

  return (
    <div
      onClick={resetAndClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[440px] rounded-2xl p-5 shadow-2xl border ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#191819] border-white/[0.06] text-white'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className={`text-[17px] font-bold leading-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              New story
            </h2>
            <p className={`text-[12.5px] mt-1 ${isLight ? 'text-slate-500' : 'text-[#9c9b9e]'}`}>
              Just the picture or the video — no words — and it is gone in a day.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className={`p-1 rounded-full transition-colors cursor-pointer shrink-0 ${
              isLight ? 'text-slate-400 hover:text-slate-700' : 'text-[#8e8d8f] hover:text-white'
            }`}
            aria-label="Close"
          >
            <X className="w-4 h-4 stroke-[2.4]" />
          </button>
        </div>

        {/* Hidden File Picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Dashed Picture / Video Picker */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-4 relative h-[210px] rounded-2xl border border-dashed flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-colors ${
            isDragging
              ? isLight
                ? 'border-blue-500 bg-blue-50/50'
                : 'border-[#c82348] bg-[#c82348]/10'
              : isLight
              ? 'border-slate-300 bg-slate-50 hover:border-slate-400'
              : 'border-white/[0.12] bg-[#161517]/80 hover:border-white/[0.22]'
          }`}
        >
          {mediaUrl ? (
            <>
              {mediaType === 'video' ? (
                <video
                  src={mediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Story preview"
                  className="w-full h-full object-contain bg-black/40"
                />
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMediaUrl('');
                  setMediaType('image');
                }}
                className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Remove"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center px-4 text-center select-none">
              <ImageIcon
                className={`w-7 h-7 mb-2 stroke-[1.7] ${
                  isLight ? 'text-slate-400' : 'text-[#9c9b9e]'
                }`}
              />
              <span className={`text-[13.5px] ${isLight ? 'text-slate-500' : 'text-[#9c9b9e]'}`}>
                Choose a picture or a video
              </span>
            </div>
          )}
        </div>

        {/* Optional Caption Input */}
        <div className="mt-3.5">
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && mediaUrl) {
                e.preventDefault();
                handleShare();
              }
            }}
            placeholder="Add a caption (optional)"
            className={`w-full px-3.5 py-2.5 rounded-xl border text-[13.5px] outline-none transition-colors ${
              isLight
                ? 'bg-transparent border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                : 'bg-transparent border-white/[0.12] text-white placeholder:text-[#7f7e81] focus:border-[#c82348]'
            }`}
          />
        </div>

        {/* Footer Action */}
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={!mediaUrl}
            onClick={handleShare}
            className={`px-5 py-2 rounded-full text-[13.5px] font-semibold transition-colors ${
              mediaUrl
                ? isLight
                  ? 'bg-blue-500 hover:bg-blue-600 text-white cursor-pointer'
                  : 'bg-[#c82348] hover:bg-[#b31e40] text-white cursor-pointer'
                : isLight
                ? 'bg-blue-200 text-white cursor-not-allowed'
                : 'bg-[#7a2035] text-white/55 cursor-not-allowed'
            }`}
          >
            Share
          </button>
        </div>
      </div>
    </div>
  );
};
