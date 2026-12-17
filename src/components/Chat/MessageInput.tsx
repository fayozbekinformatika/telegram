import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Paperclip,
  Smile,
  Mic,
  Video,
  Sparkles,
  X,
  Image as ImageIcon,
  FileText,
  BarChart2,
  MapPin,
  Loader2,
  Square,
} from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { StickerEmojiPicker } from './StickerEmojiPicker';
import { Message } from '../../types/telegram';

interface MessageInputProps {
  chatId: string;
  replyToMessage: Message | null;
  onCancelReply: () => void;
  editingMessage?: Message | null;
  onCancelEdit?: () => void;
  onOpenCreatePoll: () => void;
}

export const MessageInput: React.FC<MessageInputProps> = ({
  chatId,
  replyToMessage,
  onCancelReply,
  editingMessage,
  onCancelEdit,
  onOpenCreatePoll,
}) => {
  const { sendMessage, editMessage, rewriteMessageWithAI, theme, setChatTyping } = useTelegram();
  const [text, setText] = useState('');
  const lastTypingPingRef = useRef<number>(0);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showAIRewriteMenu, setShowAIRewriteMenu] = useState(false);
  const [isRewritingAI, setIsRewritingAI] = useState(false);
  
  // Voice & Circular Video Recording state
  const [recordMode, setRecordMode] = useState<'voice' | 'video'>('voice');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recordingTimerRef = useRef<any>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const isGlobalPointerDown = useRef(false);
  const clickTimeoutRef = useRef<any>(null);
  const isHeldDownRef = useRef<boolean>(false);

  const handleRecordDown = (e: React.PointerEvent) => {
    isHeldDownRef.current = true;
    clickTimeoutRef.current = setTimeout(() => {
      clickTimeoutRef.current = null;
      if (isHeldDownRef.current) {
        startRecording();
      }
    }, 250);
  };

  const handleRecordUp = (e: React.PointerEvent) => {
    isHeldDownRef.current = false;
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
      setRecordMode(prev => prev === 'voice' ? 'video' : 'voice');
    }
  };

  const handleRecordLeave = (e: React.PointerEvent) => {
    isHeldDownRef.current = false;
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    const handleGlobalPointerUp = (e: PointerEvent) => {
      isGlobalPointerDown.current = false;
      if (isRecording) {
        const target = e.target as HTMLElement;
        if (target.closest('button[data-action="cancel"]')) return;
        
        if (recordingSeconds >= 1) {
          stopAndSendRecording();
        } else {
          cancelRecording();
        }
      }
    };
    
    if (isRecording) {
      window.addEventListener('pointerup', handleGlobalPointerUp);
    }
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp);
    };
  }, [isRecording, recordingSeconds]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isLight = theme === 'light';

  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.text || '');
    }
  }, [editingMessage]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      setChatTyping(chatId, false);
    };
  }, [chatId]);

  const stopTypingNow = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    lastTypingPingRef.current = 0;
    setChatTyping(chatId, false);
  };

  const notifyTyping = (value: string) => {
    if (!value.trim()) {
      stopTypingNow();
      return;
    }
    const nowTs = Date.now();
    if (nowTs - lastTypingPingRef.current > 1500) {
      lastTypingPingRef.current = nowTs;
      setChatTyping(chatId, true);
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      lastTypingPingRef.current = 0;
      setChatTyping(chatId, false);
    }, 3000);
  };

  const handleSend = () => {
    if (!text.trim()) return;
    stopTypingNow();
    if (editingMessage) {
      editMessage(chatId, editingMessage.id, text.trim());
      setText('');
      onCancelEdit?.();
      return;
    }
    sendMessage(chatId, text.trim(), undefined, undefined, undefined, replyToMessage?.id);
    setText('');
    onCancelReply();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleAIRewrite = async (style: string) => {
    if (!text.trim()) return;
    setIsRewritingAI(true);
    setShowAIRewriteMenu(false);
    const rewritten = await rewriteMessageWithAI(text, style);
    setText(rewritten);
    setIsRewritingAI(false);
  };

  const handleSelectEmoji = (emoji: string) => {
    setText((prev) => prev + emoji);
  };

  const handleSelectSticker = (stickerUrl: string) => {
    sendMessage(chatId, '', 'sticker', stickerUrl, undefined, replyToMessage?.id);
    onCancelReply();
  };

  const handleSelectGif = (gifUrl: string) => {
    sendMessage(chatId, '', 'gif', gifUrl, undefined, replyToMessage?.id);
    onCancelReply();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const url = event.target?.result as string;
        sendMessage(chatId, text || file.name, 'image', url, undefined, replyToMessage?.id);
        setText('');
        onCancelReply();
      };
      reader.readAsDataURL(file);
    }
  };

  const startRecording = async () => {
    setIsRecording(true);
    setRecordingSeconds(0);
    recordedChunksRef.current = [];

    recordingTimerRef.current = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);

    try {
      if (recordMode === 'video') {
        // Real Video Note recording (Webcam circular stream)
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 360, height: 360, facingMode: 'user' },
          audio: true,
        });
        mediaStreamRef.current = stream;

        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }

        const options = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? { mimeType: 'video/webm;codecs=vp9' }
          : MediaRecorder.isTypeSupported('video/webm')
          ? { mimeType: 'video/webm' }
          : {};

        const mediaRecorder = new MediaRecorder(stream, options);
        mediaRecorderRef.current = mediaRecorder;

        mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            recordedChunksRef.current.push(e.data);
          }
        };

        mediaRecorder.start(200);
      } else {
        // Real Voice Note recording (Microphone audio)
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const options = MediaRecorder.isTypeSupported('audio/webm')
          ? { mimeType: 'audio/webm' }
          : {};

        const mediaRecorder = new MediaRecorder(stream, options);
        mediaRecorderRef.current = mediaRecorder;

        mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            recordedChunksRef.current.push(e.data);
          }
        };

        mediaRecorder.start(200);
      }
    } catch (err) {
      console.warn('Camera/Microphone access fallback enabled:', err);
    }
  };

  const stopAndSendRecording = () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    const finalSeconds = recordingSeconds || 5;
    const durationStr = `0:${finalSeconds < 10 ? '0' : ''}${finalSeconds}`;

    const recorder = mediaRecorderRef.current;

    const finishSend = (dataUrl?: string) => {
      setIsRecording(false);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
      mediaRecorderRef.current = null;

      if (recordMode === 'video') {
        const fallbackUrl = 'https://assets.mixkit.co/videos/preview/mixkit-womans-feet-splashing-in-the-water-41221-large.mp4';
        sendMessage(
          chatId,
          `🎥 Video Note (${durationStr})`,
          'video_note',
          dataUrl || fallbackUrl,
          undefined,
          replyToMessage?.id
        );
      } else {
        sendMessage(
          chatId,
          `🎙 Voice Message (${durationStr})`,
          'voice',
          dataUrl || undefined,
          undefined,
          replyToMessage?.id
        );
      }
      onCancelReply();
      setRecordingSeconds(0);
    };

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const mimeType = recordMode === 'video' ? 'video/webm' : 'audio/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          const reader = new FileReader();
          reader.onloadend = () => {
            finishSend(reader.result as string);
          };
          reader.readAsDataURL(blob);
        } else {
          finishSend();
        }
      };
      recorder.stop();
    } else {
      finishSend();
    }
  };

  const cancelRecording = () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {}
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  return (
    <div className="relative px-3 sm:px-4 pb-3 pt-1">
      <div className="max-w-3xl mx-auto w-full">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImageUpload}
        accept="image/*"
        className="hidden"
      />

      {/* Edit Message Bar */}
      {editingMessage && (
        <div
          className={`flex items-center justify-between px-3.5 py-2 rounded-2xl mb-2 border shadow-md ${
            isLight
              ? 'bg-white border-slate-200'
              : 'bg-[#232223] border-white/[0.06]'
          }`}
        >
          <div className="text-xs min-w-0">
            <span
              className={`font-semibold block ${isLight ? 'text-blue-600' : 'text-[#ff6b8b]'}`}
            >
              Edit message
            </span>
            <span className={`truncate block ${isLight ? 'text-slate-600' : 'text-gray-300'}`}>
              {editingMessage.text}
            </span>
          </div>
          <button
            onClick={() => {
              setText('');
              onCancelEdit?.();
            }}
            className={`p-1 ${isLight ? 'text-slate-400 hover:text-slate-700' : 'text-[#8e8d8f] hover:text-white'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Reply-To Preview Bar */}
      {replyToMessage && !editingMessage && (
        <div
          className={`flex items-center justify-between px-3.5 py-2 rounded-2xl mb-2 border shadow-md ${
            isLight
              ? 'bg-white border-slate-200'
              : 'bg-[#232223] border-white/[0.06]'
          }`}
        >
          <div className="text-xs min-w-0">
            <span
              className={`font-semibold block ${isLight ? 'text-blue-600' : 'text-[#ff6b8b]'}`}
            >
              {replyToMessage.senderName}
            </span>
            <span className={`truncate block ${isLight ? 'text-slate-600' : 'text-gray-300'}`}>
              {replyToMessage.text}
            </span>
          </div>
          <button
            onClick={onCancelReply}
            className={`p-1 ${isLight ? 'text-slate-400 hover:text-slate-700' : 'text-[#8e8d8f] hover:text-white'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* AI Text Rewrite Popover */}
      {showAIRewriteMenu && (
        <div
          className={`absolute bottom-16 left-12 border p-2 rounded-2xl shadow-xl z-30 space-y-1 w-56 animate-in fade-in zoom-in-95 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#17212b] border-gray-700'
          }`}
        >
          <p className="text-[11px] font-bold text-amber-500 px-2.5 py-1 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Gemini AI Rewrite
          </p>
          <button
            onClick={() => handleAIRewrite('grammar')}
            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-xl flex items-center justify-between ${
              isLight
                ? 'text-slate-700 hover:bg-slate-100'
                : 'text-gray-200 hover:bg-[#202b36]'
            }`}
          >
            <span>Fix Grammar & Spelling</span>
            <span className="text-[10px] text-slate-400">Auto</span>
          </button>
          <button
            onClick={() => handleAIRewrite('formal')}
            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-xl flex items-center justify-between ${
              isLight
                ? 'text-slate-700 hover:bg-slate-100'
                : 'text-gray-200 hover:bg-[#202b36]'
            }`}
          >
            <span>Rasmiy Style (Formal)</span>
            <span>🤝</span>
          </button>
          <button
            onClick={() => handleAIRewrite('short')}
            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-xl flex items-center justify-between ${
              isLight
                ? 'text-slate-700 hover:bg-slate-100'
                : 'text-gray-200 hover:bg-[#202b36]'
            }`}
          >
            <span>Qisqa Style (Short)</span>
            <span>🎯</span>
          </button>
          <button
            onClick={() => handleAIRewrite('zen')}
            className={`w-full text-left px-2.5 py-1.5 text-xs rounded-xl flex items-center justify-between ${
              isLight
                ? 'text-slate-700 hover:bg-slate-100'
                : 'text-gray-200 hover:bg-[#202b36]'
            }`}
          >
            <span>Zen / Yengil Style</span>
            <span>🗿</span>
          </button>
        </div>
      )}

      {/* Attachment Popover */}
      {showAttachmentMenu && (
        <div
          className={`absolute bottom-16 left-4 border p-2 rounded-2xl shadow-xl z-30 space-y-1 w-48 animate-in fade-in zoom-in-95 ${
            isLight ? 'bg-white border-slate-200' : 'bg-[#17212b] border-gray-700'
          }`}
        >
          <button
            onClick={() => {
              setShowAttachmentMenu(false);
              fileInputRef.current?.click();
            }}
            className={`w-full text-left px-3 py-2 text-xs rounded-xl flex items-center gap-2.5 ${
              isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-gray-200 hover:bg-[#202b36]'
            }`}
          >
            <ImageIcon className="w-4 h-4 text-blue-600" />
            <span>Photo or Video</span>
          </button>

          <button
            onClick={() => {
              setShowAttachmentMenu(false);
              onOpenCreatePoll();
            }}
            className={`w-full text-left px-3 py-2 text-xs rounded-xl flex items-center gap-2.5 ${
              isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-gray-200 hover:bg-[#202b36]'
            }`}
          >
            <BarChart2 className="w-4 h-4 text-emerald-500" />
            <span>Poll / Quiz</span>
          </button>

          <button
            onClick={() => {
              setShowAttachmentMenu(false);
              sendMessage(
                chatId,
                '📍 Shared Location: Tashkent, Uzbekistan (41.2995° N, 69.2401° E)',
                'file'
              );
            }}
            className={`w-full text-left px-3 py-2 text-xs rounded-xl flex items-center gap-2.5 ${
              isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-gray-200 hover:bg-[#202b36]'
            }`}
          >
            <MapPin className="w-4 h-4 text-amber-500" />
            <span>Location</span>
          </button>
        </div>
      )}

      {/* Sticker & Emoji Picker */}
      {showEmojiPicker && (
        <StickerEmojiPicker
          onSelectEmoji={handleSelectEmoji}
          onSelectSticker={handleSelectSticker}
          onSelectGif={handleSelectGif}
          onClose={() => setShowEmojiPicker(false)}
        />
      )}

      {/* Floating Webcam Circular Video Note Preview Modal during recording (Centered in screen) */}
      {isRecording && recordMode === 'video' && (
        <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center p-4 pb-20 animate-in fade-in zoom-in-95">
          <div className="flex flex-col items-center">
            <div className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-full border-4 border-white/90 shadow-2xl overflow-hidden bg-black flex items-center justify-center ring-4 ring-white/20">
              <video
                ref={videoPreviewRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover rounded-full transform -scale-x-100"
              />
              <svg className="absolute inset-0 w-full h-full transform -rotate-90 pointer-events-none" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="48" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />
                <circle
                  cx="50"
                  cy="50"
                  r="48"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="3"
                  strokeDasharray="301.59"
                  strokeDashoffset={301.59 - (301.59 * Math.min(recordingSeconds, 60)) / 60}
                  strokeLinecap="round"
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute top-4 bg-red-600/90 text-white text-xs font-bold px-3 py-1 rounded-full backdrop-blur-md shadow-md uppercase tracking-wider flex items-center gap-2 z-10 border border-white/20">
                <div className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                0:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds}
              </div>
            </div>
            <span className="text-xs font-medium mt-3 text-white bg-black/80 px-3 py-1 rounded-full backdrop-blur-md border border-white/20 shadow-lg">
              🎥 Circular Video Note (Кружочек)
            </span>
          </div>
        </div>
      )}

      {/* Voice / Circular Video Note Recording Bar */}
      {isRecording ? (
        <div
          className={`flex items-center justify-between p-2.5 rounded-full border shadow-lg animate-pulse ${
            recordMode === 'video'
              ? 'bg-[#232223] border-[#c82348]/60 text-[#ff6b8b]'
              : isLight
              ? 'bg-red-50 border-red-200 text-red-600'
              : 'bg-[#232223] border-red-500/40 text-red-400'
          }`}
        >
          <div className="flex items-center gap-3 pl-2">
            {recordMode === 'video' ? (
              <div className="relative w-8 h-8 rounded-full border-2 border-[#c82348] overflow-hidden flex items-center justify-center bg-[#c82348]/20">
                <Video className="w-4 h-4 text-[#ff6b8b] animate-bounce" />
              </div>
            ) : (
              <div className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
            )}
            <span className="text-xs font-mono font-bold tabular-nums">
              {recordMode === 'video' ? 'Recording Video Note...' : 'Recording Voice Note...'} 0:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              data-action="cancel"
              onClick={cancelRecording}
              className={`text-xs px-3 py-1.5 rounded-full ${
                isLight ? 'text-slate-500 hover:bg-slate-200' : 'text-gray-400 hover:bg-white/[0.08]'
              }`}
            >
              Cancel
            </button>
            <button
              onClick={stopAndSendRecording}
              className="w-9 h-9 rounded-full bg-[#c82348] hover:bg-[#b31e40] text-white flex items-center justify-center shadow-xs"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* Floating Pill Message Composer */
        <div data-tour-id="tour-composer" className="flex items-center gap-2.5">
          <div
            className={`flex-1 flex items-center gap-1 rounded-full px-2.5 py-1 border shadow-lg ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#232223] border-white/[0.06]'
            }`}
          >
            {/* Attachment Button */}
            <button
              onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isLight
                  ? 'text-slate-400 hover:text-blue-600 hover:bg-slate-100'
                  : 'text-[#8e8d8f] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Paperclip className="w-5 h-5" />
            </button>

            {/* Text Input Field */}
            <div className="flex-1 relative">
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  const val = e.target.value;
                  setText(val);
                  notifyTyping(val);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Message"
                className={`w-full text-[14.5px] px-1.5 py-2 outline-none transition-all ${
                  isLight
                    ? 'bg-transparent text-slate-800 placeholder:text-slate-400'
                    : 'bg-transparent text-[#f2f1f3] placeholder:text-[#7c7b7d]'
                }`}
              />
            </div>

            {/* Sticker / Emoji Toggle */}
            <button
              data-tour-id="tour-emoji"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100' : 'text-[#8e8d8f] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Smile className="w-5 h-5" />
            </button>
          </div>

          {/* Separate Circular Crimson Send / Record Button */}
          {text.trim() ? (
            <button
              onClick={handleSend}
              className={`w-11 h-11 rounded-full text-white flex items-center justify-center transition-colors shadow-lg cursor-pointer shrink-0 ${
                isLight ? 'bg-blue-500 hover:bg-blue-600' : 'bg-[#c82348] hover:bg-[#b31e40]'
              }`}
            >
              <Send className="w-[18px] h-[18px]" />
            </button>
          ) : (
            <div className="relative group flex items-center shrink-0">
              <button
                onPointerDown={handleRecordDown}
                onPointerUp={handleRecordUp}
                onPointerLeave={handleRecordLeave}
                onContextMenu={(e) => e.preventDefault()}
                title={recordMode === 'voice' ? "Ovozli xabar yozish" : "Video xabar yozish"}
                className={`w-11 h-11 rounded-full text-white flex items-center justify-center transition-colors shadow-lg cursor-pointer touch-none ${
                  isLight ? 'bg-blue-500 hover:bg-blue-600' : 'bg-[#c82348] hover:bg-[#b31e40]'
                }`}
              >
                {recordMode === 'voice' ? (
                  <Mic className="w-[18px] h-[18px]" />
                ) : (
                  <Video className="w-[18px] h-[18px]" />
                )}
              </button>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
