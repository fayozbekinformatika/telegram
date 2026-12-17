import React, { useRef, useState } from 'react';
import { ArrowLeft, Check, Image as ImageIcon, Moon, Palette, Pipette, Sun } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useToast } from '../../context/ToastContext';

interface AppearancePanelProps {
  onBack: () => void;
}

interface ThemePreset {
  id: string;
  name: string;
  subtitle?: string;
  wallpaper: string;
  accent: string;
  cardBg: string;
  incomingBubble: string;
  outgoingBubble: string;
  patternDots?: boolean;
}

const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'classic',
    name: 'Default',
    wallpaper: 'classic',
    accent: '#c82348',
    cardBg: '#1d1c1d',
    incomingBubble: '#2d2c2e',
    outgoingBubble: '#c82348',
  },
  {
    id: 'forest',
    name: 'Forest',
    wallpaper: 'forest',
    accent: '#248bf2',
    cardBg: 'linear-gradient(180deg, #1b312d 0%, #162221 100%)',
    incomingBubble: '#222b2e',
    outgoingBubble: '#2563a8',
  },
  {
    id: 'astro',
    name: 'Astro',
    subtitle: 'Day theme',
    wallpaper: 'astro',
    accent: '#248bf2',
    cardBg: '#0c101b',
    incomingBubble: '#1a2234',
    outgoingBubble: '#25527c',
    patternDots: true,
  },
  {
    id: 'pinky',
    name: 'Pinky',
    subtitle: 'Day theme',
    wallpaper: 'pinky',
    accent: '#a855f7',
    cardBg: '#131117',
    incomingBubble: '#25212c',
    outgoingBubble: '#9333ea',
    patternDots: true,
  },
];

const ACCENT_COLORS = [
  '#c82348',
  '#248bf2',
  '#4caf50',
  '#f97316',
  '#ef4444',
  '#a855f7',
  '#469696',
  '#9c7d57',
];

const QUICK_WALLPAPER_COLORS = [
  '#1e1d1e',
  '#101824',
  '#13221d',
  '#241422',
  '#262018',
  '#e4e9f0',
];

export const AppearancePanel: React.FC<AppearancePanelProps> = ({ onBack }) => {
  const { theme, setTheme, themeColor, setThemeColor, chatWallpaper, setChatWallpaper } = useTelegram();
  const { showToast } = useToast();
  const isLight = theme === 'light';

  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    if (chatWallpaper === 'forest' || chatWallpaper === 'astro' || chatWallpaper === 'pinky') {
      return chatWallpaper;
    }
    return 'classic';
  });
  const [showColorPickerRow, setShowColorPickerRow] = useState(false);

  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const accentInputRef = useRef<HTMLInputElement | null>(null);
  const solidColorInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectThemePreset = (preset: ThemePreset) => {
    setSelectedPresetId(preset.id);
    setChatWallpaper(preset.wallpaper);
    setThemeColor(preset.accent);
    localStorage.setItem('tg_theme_color', preset.accent);
  };

  const handleSelectAccent = (color: string) => {
    setThemeColor(color);
    localStorage.setItem('tg_theme_color', color);
  };

  const handleUploadWallpaper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      if (url) {
        setChatWallpaper(url);
        showToast('Wallpaper updated');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className={`flex flex-col h-full ${isLight ? 'bg-white text-slate-800' : 'bg-[#191819] text-white'}`}>
      {/* Top Header */}
      <div
        className={`px-3.5 py-3 flex items-center gap-3 border-b shrink-0 ${
          isLight ? 'border-slate-200' : 'border-white/[0.06]'
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          className={`p-1.5 -ml-1 rounded-full transition-colors cursor-pointer ${
            isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-[#9c9b9d] hover:text-white hover:bg-white/[0.06]'
          }`}
          title="Back to chats"
        >
          <ArrowLeft className="w-[18px] h-[18px]" />
        </button>
        <h2 className="text-[15px] font-semibold">Appearance</h2>
      </div>

      {/* Scrollable Settings Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 space-y-6">
        {/* Theme Section */}
        <div>
          <h3 className={`text-[13px] font-semibold ${isLight ? 'text-blue-600' : 'text-[#e84367]'}`}>
            Theme
          </h3>
          <p className={`text-[11.5px] leading-relaxed mt-1 mb-3 ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
            A theme sets the colors and the wallpaper of chat, by day and by night. Chat follows the site&apos;s dark mode.
          </p>

          <div className="grid grid-cols-3 gap-2.5">
            {THEME_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectThemePreset(preset)}
                  className="flex flex-col items-center text-center cursor-pointer group"
                >
                  <div
                    style={{ background: preset.cardBg }}
                    className={`w-full h-[106px] rounded-xl p-2 flex flex-col justify-center gap-1.5 relative overflow-hidden border transition-all ${
                      isSelected
                        ? isLight
                          ? 'border-blue-500 ring-1 ring-blue-500/40'
                          : 'border-[#c82348] ring-1 ring-[#c82348]/40'
                        : isLight
                        ? 'border-slate-200 group-hover:border-slate-300'
                        : 'border-white/[0.08] group-hover:border-white/20'
                    }`}
                  >
                    {preset.patternDots && (
                      <div
                        className="absolute inset-0 opacity-25 pointer-events-none"
                        style={{
                          backgroundImage:
                            'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)',
                          backgroundSize: '12px 12px',
                        }}
                      />
                    )}
                    <div
                      style={{ backgroundColor: preset.incomingBubble }}
                      className="w-9 h-3.5 rounded-md self-start relative z-10"
                    />
                    <div
                      style={{ backgroundColor: preset.outgoingBubble }}
                      className="w-10 h-3.5 rounded-md self-end relative z-10"
                    />
                    {isSelected && (
                      <span
                        className={`absolute bottom-1.5 right-1.5 w-4 h-4 rounded-full text-white flex items-center justify-center shadow ${
                          isLight ? 'bg-blue-500' : 'bg-[#c82348]'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11.5px] font-medium mt-1.5 leading-tight ${
                      isSelected
                        ? isLight
                          ? 'text-blue-600'
                          : 'text-[#e84367]'
                        : isLight
                        ? 'text-slate-700'
                        : 'text-[#d4d3d5]'
                    }`}
                  >
                    {preset.name}
                  </span>
                  {preset.subtitle && (
                    <span className={`text-[10px] leading-tight ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>
                      {preset.subtitle}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color Section */}
        <div>
          <div className="flex items-baseline gap-2 mb-2.5">
            <h3 className={`text-[13px] font-semibold ${isLight ? 'text-blue-600' : 'text-[#e84367]'}`}>
              Accent color
            </h3>
            <span className={`text-[11.5px] ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>
              The theme&apos;s
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_COLORS.map((color) => {
              const active = themeColor.toLowerCase() === color.toLowerCase();
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => handleSelectAccent(color)}
                  style={{ backgroundColor: color }}
                  className={`w-7 h-7 rounded-full transition-transform hover:scale-110 cursor-pointer flex items-center justify-center ${
                    active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#191819]' : ''
                  }`}
                  title={color}
                />
              );
            })}

            <button
              type="button"
              onClick={() => accentInputRef.current?.click()}
              style={{
                background:
                  'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #5ac8fa, #007aff, #af52de, #ff3b30)',
              }}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white shadow cursor-pointer hover:scale-110 transition-transform relative"
              title="Custom color"
            >
              <Pipette className="w-3.5 h-3.5 drop-shadow" />
              <input
                ref={accentInputRef}
                type="color"
                value={themeColor}
                onChange={(e) => handleSelectAccent(e.target.value)}
                className="sr-only"
              />
            </button>
          </div>
        </div>

        {/* Chat Wallpaper Section */}
        <div>
          <h3 className={`text-[13px] font-semibold mb-2.5 ${isLight ? 'text-blue-600' : 'text-[#e84367]'}`}>
            Chat wallpaper
          </h3>

          {/* Day / Night Dual Preview */}
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className="flex flex-col items-center cursor-pointer group"
            >
              <div
                className={`w-full h-[145px] rounded-xl bg-white border p-2.5 flex flex-col justify-center gap-2 relative overflow-hidden transition-all ${
                  isLight
                    ? 'border-blue-500 ring-1 ring-blue-500/40'
                    : 'border-white/[0.1] group-hover:border-white/25'
                }`}
              >
                <div className="bg-slate-100 text-slate-800 rounded-xl px-2 py-1 text-[9.5px] leading-snug self-start max-w-[92%] shadow-2xs text-left">
                  Good morning! 👋
                  <span className="block text-[8px] text-slate-400 text-right">9:41</span>
                </div>
                <div
                  style={{ backgroundColor: themeColor }}
                  className="text-white rounded-xl px-2 py-1 text-[9.5px] leading-snug self-end max-w-[92%] shadow-2xs text-left"
                >
                  Do you know what time it is?
                  <span className="block text-[8px] text-white/75 text-right">9:42 ✓✓</span>
                </div>
              </div>
              <div className="flex items-center gap-1 mt-1.5 text-[11.5px] font-medium">
                <Sun className="w-3.5 h-3.5 text-[#9c9b9d]" />
                <span>Day</span>
              </div>
              <span className={`text-[10px] ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>Default</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme('night')}
              className="flex flex-col items-center cursor-pointer group"
            >
              <div
                className={`w-full h-[145px] rounded-xl bg-[#181718] border p-2.5 flex flex-col justify-center gap-2 relative overflow-hidden transition-all ${
                  !isLight
                    ? 'border-[#c82348] ring-1 ring-[#c82348]/40'
                    : 'border-slate-200 group-hover:border-slate-300'
                }`}
              >
                <div className="bg-[#272628] text-white rounded-xl px-2 py-1 text-[9.5px] leading-snug self-start max-w-[92%] text-left">
                  Good morning! 👋
                  <span className="block text-[8px] text-[#8e8d8f] text-right">9:41</span>
                </div>
                <div
                  style={{ backgroundColor: themeColor }}
                  className="text-white rounded-xl px-2 py-1 text-[9.5px] leading-snug self-end max-w-[92%] text-left"
                >
                  Do you know what time it is?
                  <span className="block text-[8px] text-white/75 text-right">9:42 ✓✓</span>
                </div>
              </div>
              <div className="flex items-center gap-1 mt-1.5 text-[11.5px] font-medium">
                <Moon className="w-3.5 h-3.5 text-[#9c9b9d]" />
                <span>Night</span>
              </div>
              <span className={`text-[10px] ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>Default</span>
            </button>
          </div>

          {/* Night/Day Wallpaper Controls */}
          <div className="space-y-2.5">
            <h4 className={`text-[12.5px] font-semibold ${isLight ? 'text-slate-800' : 'text-white'}`}>
              {isLight ? 'Day wallpaper' : 'Night wallpaper'}
            </h4>

            <input
              ref={wallpaperInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadWallpaper}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => wallpaperInputRef.current?.click()}
              className={`w-full flex items-center gap-3 py-1.5 px-2 -mx-2 rounded-xl text-[13px] transition-colors cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.05] text-[#e5e4e6]'
              }`}
            >
              <ImageIcon className={`w-4 h-4 shrink-0 ${isLight ? 'text-blue-600' : 'text-[#e84367]'}`} />
              <span>Upload a wallpaper</span>
            </button>

            <button
              type="button"
              onClick={() => setShowColorPickerRow((prev) => !prev)}
              className={`w-full flex items-center gap-3 py-1.5 px-2 -mx-2 rounded-xl text-[13px] transition-colors cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.05] text-[#e5e4e6]'
              }`}
            >
              <Palette className={`w-4 h-4 shrink-0 ${isLight ? 'text-blue-600' : 'text-[#e84367]'}`} />
              <span>Set a color</span>
            </button>

            {showColorPickerRow && (
              <div className="flex items-center gap-2 py-1">
                {QUICK_WALLPAPER_COLORS.map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setChatWallpaper(`color:${bg}`)}
                    style={{ backgroundColor: bg }}
                    className={`w-6 h-6 rounded-full border border-white/20 cursor-pointer hover:scale-110 transition-transform ${
                      chatWallpaper === `color:${bg}` ? 'ring-2 ring-[#c82348]' : ''
                    }`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => solidColorInputRef.current?.click()}
                  className="px-2 py-0.5 rounded-full text-[11px] bg-white/[0.08] hover:bg-white/[0.14] cursor-pointer"
                >
                  Custom
                </button>
                <input
                  ref={solidColorInputRef}
                  type="color"
                  onChange={(e) => setChatWallpaper(`color:${e.target.value}`)}
                  className="sr-only"
                />
              </div>
            )}

            <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>
              A picture (JPEG, PNG or WebP, up to 10 MB), or a pattern (SVG or Telegram .tgv, up to 5 MB).
            </p>
          </div>

          {/* Wallpapers Grid */}
          <div className="mt-4">
            <h4 className={`text-[13px] font-semibold mb-2.5 ${isLight ? 'text-blue-600' : 'text-[#e84367]'}`}>
              Wallpapers
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {THEME_PRESETS.map((preset) => {
                const active = chatWallpaper === preset.wallpaper;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setChatWallpaper(preset.wallpaper)}
                    style={{ background: preset.cardBg }}
                    className={`h-[92px] rounded-xl border relative overflow-hidden cursor-pointer transition-all ${
                      active
                        ? isLight
                          ? 'border-blue-500 ring-1 ring-blue-500/40'
                          : 'border-[#c82348] ring-1 ring-[#c82348]/40'
                        : 'border-white/[0.08] hover:border-white/25'
                    }`}
                    title={preset.name}
                  >
                    <div
                      className="absolute inset-0 opacity-30"
                      style={{
                        backgroundImage:
                          'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)',
                        backgroundSize: '14px 14px',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
