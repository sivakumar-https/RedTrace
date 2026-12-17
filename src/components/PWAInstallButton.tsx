import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleAction()}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-[#334155] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#161F30] transition-colors whitespace-nowrap cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install Desktop App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {isIOS ? 'Install on iPhone / iPad' : 'Install as Ubuntu / Debian Desktop App'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-decimal list-inside">
                <li>Tap the Share icon in the Safari toolbar.</li>
                <li>Scroll down and tap Add to Home Screen.</li>
              </ol>
            ) : (
              <div className="text-sm text-slate-600 dark:text-slate-300 space-y-3">
                <p>
                  Open the app URL directly in Chromium, Google Chrome, or Brave on Ubuntu/Debian (outside any preview frame), then click the Install icon in the address bar or use:
                </p>
                <p className="text-xs font-mono bg-slate-50 dark:bg-[#0B0F17] p-3 rounded-md border border-slate-200 dark:border-[#1F2937] text-slate-800 dark:text-slate-200">
                  Browser Menu → Cast, save, and share → Install RedTrace
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This creates a standalone desktop window and a native launcher icon in your Ubuntu/Debian application menu with offline shell caching.
                </p>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-md bg-[#D97706] px-3.5 py-2 text-xs font-medium text-white border border-amber-400/30">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached curriculum active</span>
    </div>
  );
};
