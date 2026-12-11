import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Map as MapIcon, Search, X } from 'lucide-react';
import { CommonsMapResult, searchCommonsMaps } from '../../services/commonsMaps';

interface MapArchiveModalProps {
  currentYear: number;
  onClose: () => void;
}

export const MapArchiveModal: React.FC<MapArchiveModalProps> = ({ currentYear, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CommonsMapResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const runSearch = useCallback(async (searchTerm: string) => {
    const currentRequest = ++requestId.current;
    setIsLoading(true);
    setError(null);
    try {
      const maps = await searchCommonsMaps(searchTerm);
      if (currentRequest === requestId.current) setResults(maps);
    } catch (searchError) {
      if (currentRequest !== requestId.current) return;
      setError(searchError instanceof Error ? searchError.message : String(searchError));
      setResults([]);
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void runSearch('historical map');
    return () => {
      requestId.current += 1;
    };
  }, [runSearch]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSearch(query || 'historical map');
  };

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-archive-title"
        className="w-full max-w-6xl max-h-[92vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center">
              <MapIcon className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h2 id="map-archive-title" className="font-serif font-bold text-lg text-parchment-50">
                Historical Map Archive
              </h2>
              <p className="text-xs text-parchment-400">
                Search openly licensed map records from Wikimedia Commons · current timeline: {currentYear}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close historical map archive"
            className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-4 sm:p-5 border-b border-charcoal-700 space-y-2">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <label className="flex-1 flex items-center gap-2 bg-charcoal-950 border border-charcoal-700 rounded-lg px-3 py-2 focus-within:border-gold/60">
              <Search className="w-4 h-4 text-parchment-400 shrink-0" />
              <input
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search a place, period, or map (e.g. medieval Europe)"
                className="w-full bg-transparent text-sm text-parchment-100 placeholder-parchment-500 outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 rounded-lg bg-gold text-charcoal-950 font-semibold text-sm hover:bg-amber-300 disabled:opacity-60"
            >
              Search
            </button>
          </form>
          <p className="text-[11px] text-parchment-400">
            Results link to their Commons file pages. Verify each file’s rights there before reuse; map dates and licenses are supplied by Commons metadata.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {isLoading && (
            <p role="status" className="text-sm text-parchment-300 py-6 text-center">
              Searching Wikimedia Commons…
            </p>
          )}
          {error && (
            <div role="alert" className="p-3 mb-4 rounded-lg bg-red-950/70 border border-red-500/40 text-sm text-red-200">
              {error}
            </div>
          )}
          {!isLoading && !error && results.length === 0 && (
            <p className="text-sm text-parchment-400 py-6 text-center">No map files found. Try a broader search.</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {results.map(map => (
              <article key={map.id} className="rounded-xl overflow-hidden bg-charcoal-950 border border-charcoal-700">
                <a href={map.pageUrl} target="_blank" rel="noreferrer" className="block bg-charcoal-800">
                  <img
                    src={map.thumbnailUrl}
                    alt={map.title}
                    loading="lazy"
                    className="w-full h-48 object-contain"
                  />
                </a>
                <div className="p-3 space-y-2">
                  <h3 className="font-serif font-bold text-sm text-parchment-100 leading-snug">{map.title}</h3>
                  <p className="text-[11px] text-parchment-300">Creator: {map.creator}</p>
                  <p className="text-[11px] text-parchment-300">Date metadata: {map.date}</p>
                  <p className="text-[11px] text-parchment-300">
                    License:{' '}
                    {map.licenseUrl ? (
                      <a href={map.licenseUrl} target="_blank" rel="noreferrer" className="text-sky-300 underline">
                        {map.license}
                      </a>
                    ) : (
                      <span>{map.license}</span>
                    )}
                  </p>
                  <a
                    href={map.pageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-gold hover:text-amber-300"
                  >
                    View attribution on Wikimedia Commons <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
