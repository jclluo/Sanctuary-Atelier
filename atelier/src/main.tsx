import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { newId } from '@/lib/uuid';
import { App } from '@/App';
import './index.css';
import './nocturne.css';
import './player.css';
import './controls.css';
import './sky.css';

// Polyfill crypto.randomUUID on non-HTTPS LAN origins (Safari iPadOS over http://192.168.x.x)
if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID !== 'function') {
  try {
    Object.defineProperty(globalThis.crypto, 'randomUUID', {
      value: () => newId(),
      configurable: true,
      writable: true,
    });
  } catch {
    // Fallback already handled via newId() everywhere in app code
  }
}

class RootErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Workbench Atelier render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#0a090b',
            color: '#f5efe4',
            fontFamily: 'ui-sans-serif, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '480px',
              width: '100%',
              borderRadius: '16px',
              border: '1px solid rgba(229,170,59,0.4)',
              background: '#111013',
              padding: '24px',
            }}
          >
            <div style={{ fontSize: '18px', fontWeight: 600, color: '#ffe7a6' }}>Workbench Atelier hit a snag</div>
            <pre
              style={{
                marginTop: '12px',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                fontSize: '12px',
                color: '#ee6f5a',
                background: '#18161b',
                padding: '12px',
                borderRadius: '10px',
              }}
            >
              {this.state.error.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              style={{
                marginTop: '14px',
                padding: '8px 16px',
                borderRadius: '10px',
                border: 'none',
                background: '#e5aa3b',
                color: '#0c0906',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </StrictMode>,
);
