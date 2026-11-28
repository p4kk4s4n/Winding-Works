import React from 'react';
import { AlertTriangle, RefreshCw, Sparkles, Trash2 } from 'lucide-react';

interface AppErrorBoundaryProps {
  scope?: 'app' | 'scene';
  onSwitchPerformance?: () => void;
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

async function clearCacheAndReload(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Best-effort cleanup
  } finally {
    const sep = window.location.search ? '&' : '?';
    window.location.replace(
      `${window.location.pathname}${window.location.search}${sep}cb=${Date.now()}`
    );
  }
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message =
      error instanceof Error ? error.message : String(error || 'Unknown rendering error');
    return { hasError: true, errorMessage: message };
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleSwitchPerformance = () => {
    this.props.onSwitchPerformance?.();
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isScene = this.props.scope === 'scene';

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#120e0d]/95 p-4 text-center">
        <div className="max-w-md w-full rounded-3xl bg-[#1e1714] border border-rose-500/45 p-6 shadow-2xl">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 mb-3">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-black text-amber-100">
            {isScene ? '3D Workshop Renderer Paused' : 'Workshop Encountered an Error'}
          </h2>
          <p className="mt-1.5 text-xs text-amber-200/75 leading-relaxed">
            {isScene
              ? 'Your device graphics context hit a problem. Try Performance graphics mode or reload the workshop.'
              : 'Something went wrong while loading Winding Works.'}
          </p>
          {this.state.errorMessage && (
            <div className="mt-3 px-3 py-2 rounded-xl bg-black/50 border border-amber-500/20 text-[11px] font-mono text-rose-200 break-words">
              {this.state.errorMessage}
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2">
            {isScene && this.props.onSwitchPerformance && (
              <button
                type="button"
                onClick={this.handleSwitchPerformance}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1b120d] font-black text-sm inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Switch to Performance Mode
              </button>
            )}
            <button
              type="button"
              onClick={this.handleRetry}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
            <button
              type="button"
              onClick={() => void clearCacheAndReload()}
              className="w-full py-2.5 px-4 rounded-xl bg-black/50 hover:bg-black/70 border border-amber-500/35 text-amber-200 font-bold text-xs inline-flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Clear Cache &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
