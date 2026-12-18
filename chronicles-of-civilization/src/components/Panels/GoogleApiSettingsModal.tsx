import React, { useState } from 'react';
import { X, Key, Globe, CheckCircle2, ExternalLink, ShieldCheck, Eye, EyeOff } from 'lucide-react';

interface GoogleApiSettingsModalProps {
  currentKey: string;
  onSaveKey: (key: string) => void;
  onClose: () => void;
  mapEngine: 'globe3d' | 'atlas' | 'google';
  onSelectMapEngine: (engine: 'globe3d' | 'atlas' | 'google') => void;
  googleMapType: 'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid';
  onSelectGoogleMapType: (type: 'satellite' | 'terrain' | 'dark_roadmap' | 'hybrid') => void;
}

export const GoogleApiSettingsModal: React.FC<GoogleApiSettingsModalProps> = ({
  currentKey,
  onSaveKey,
  onClose,
  mapEngine,
  onSelectMapEngine,
  googleMapType,
  onSelectGoogleMapType
}) => {
  const [apiKeyInput, setApiKeyInput] = useState(currentKey);
  const [showKey, setShowKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(apiKeyInput.trim());
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="w-full max-w-2xl bg-charcoal-900 border border-gold/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <Key className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-white">
                Google Maps Platform Integration
              </h3>
              <p className="text-xs text-parchment-400">
                Configure your Google API key and toggle photorealistic satellite and terrain views.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-5 text-xs sm:text-sm text-parchment-200 overflow-y-auto max-h-[75vh]">
          {/* Engine Selector */}
          <div>
            <label className="block text-xs uppercase font-serif font-bold text-[#E6EAF0] tracking-wider mb-2">
              Select Active Cartographic Engine
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onSelectMapEngine('globe3d')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  mapEngine === 'globe3d'
                    ? 'bg-gold/20 border-gold text-white font-bold shadow-glow-gold'
                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-300 hover:border-gold/30'
                }`}
              >
                <div className="font-serif text-sm">🌐 3D Earth (Three.js)</div>
                <div className="text-[11px] text-parchment-400 mt-1 font-normal">
                  Curved 3D territories, atmospheric glow, terrain relief &amp; cultural monuments.
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectMapEngine('atlas')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  mapEngine === 'atlas'
                    ? 'bg-gold/20 border-gold text-white font-bold shadow-glow-gold'
                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-300 hover:border-gold/30'
                }`}
              >
                <div className="font-serif text-sm">🏛 ChronoAtlas (2D)</div>
                <div className="text-[11px] text-parchment-400 mt-1 font-normal">
                  Flat MapLibre vector cartography with Cliopatria &amp; Pleiades.
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!currentKey || currentKey.trim() === '') {
                    // Keep the user in the settings flow until a valid key is saved.
                    return;
                  }
                  onSelectMapEngine('google');
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  mapEngine === 'google'
                    ? 'bg-gold/20 border-gold text-white font-bold shadow-glow-gold'
                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-300 hover:border-gold/30'
                } ${(!currentKey || currentKey.trim() === '') ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                <div className="font-serif text-sm">🌍 Google Maps Platform</div>
                <div className="text-[11px] text-parchment-400 mt-1 font-normal">
                  {(!currentKey || currentKey.trim() === '')
                    ? 'Add a valid API key first to unlock Google Maps.'
                    : 'Satellite Earth imagery, terrain topography, and Google vector cartography.'}
                </div>
              </button>
            </div>
          </div>

          {/* Google Maps Layer Type Selector */}
          {mapEngine === 'google' && (
            <div>
              <label className="block text-xs uppercase font-serif font-bold text-[#E6EAF0] tracking-wider mb-2">
                Google Maps Layer Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  { id: 'satellite', label: 'Satellite', desc: 'Photorealistic imagery' },
                  { id: 'hybrid', label: 'Hybrid', desc: 'Satellite + borders' },
                  { id: 'terrain', label: 'Terrain', desc: 'Elevation & relief' },
                  { id: 'dark_roadmap', label: 'Dark Retro', desc: 'Styled vector roads' },
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectGoogleMapType(item.id as any)}
                    className={`p-2.5 rounded-lg border text-center transition-all ${
                      googleMapType === item.id
                        ? 'bg-gold text-charcoal-950 font-bold border-gold shadow'
                        : 'bg-charcoal-950 text-parchment-300 border-charcoal-700 hover:border-gold/40'
                    }`}
                  >
                    <div className="font-serif">{item.label}</div>
                    <div className="text-[9px] opacity-75 mt-0.5">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* API Key Form */}
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="block text-xs uppercase font-serif font-bold text-[#E6EAF0] tracking-wider mb-1.5">
                Google Maps JavaScript API Key
              </label>
              <div className="relative flex items-center">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full bg-charcoal-950 border border-charcoal-700 rounded-lg px-3 py-2 pr-10 text-xs text-parchment-100 placeholder-parchment-500 font-mono focus:outline-none focus:border-gold"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3 text-parchment-400 hover:text-parchment-100"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-parchment-400 mt-1">
                Your key is stored locally in your browser session and never sent to external servers.
              </p>
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 font-serif font-bold text-xs flex items-center gap-1.5 transition-colors shadow"
              >
                <Key className="w-3.5 h-3.5" />
                <span>Save and Apply Key</span>
              </button>

              {apiKeyInput && (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyInput('');
                    onSaveKey('');
                  }}
                  className="px-3 py-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-parchment-400 hover:text-red-400 text-xs transition-colors"
                >
                  Clear Key
                </button>
              )}

              {isSaved && (
                <span className="text-xs text-emerald-400 flex items-center gap-1 font-serif">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Key saved successfully!</span>
                </span>
              )}
            </div>
          </form>

          {/* Quick Guide to getting a free Google Maps API Key */}
          <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs space-y-1.5">
            <div className="font-serif font-bold text-[#E6EAF0] text-xs flex items-center justify-between">
              <span>Need a Google Maps API Key?</span>
              <a
                href="https://console.cloud.google.com/google/maps-apis/overview"
                target="_blank"
                rel="noreferrer"
                className="text-gold hover:underline flex items-center gap-1 text-[11px]"
              >
                <span>Google Cloud Console</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <ol className="list-decimal pl-4 space-y-1 text-[11px] text-parchment-300">
              <li>Open Google Cloud Console and select or create a project.</li>
              <li>Enable the <strong>Maps JavaScript API</strong>.</li>
              <li>Create credentials → API Key.</li>
              <li>Paste the key into the field above or set <code className="text-gold">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="text-parchment-100">.env</code>.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
