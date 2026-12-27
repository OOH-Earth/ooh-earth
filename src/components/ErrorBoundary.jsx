import { Component } from 'react';
import { isChunkError } from '@/lib/chunkError';

// No error boundary existed anywhere in the app before this — any uncaught
// render-time exception in any route white-screened the whole app with no
// recovery path. This is the minimal, standard fix: catch it, show a plain
// message and a way back, log it for diagnosis. Deliberately undesigned
// (no brand styling) to stay a safety net, not a new UI surface.
// Never reloads on its own: a reload can discard what someone has typed, and an
// automatic one can loop while the network is down.
//
//   variant "page"    (default) replaces the route
//   variant "section" replaces one lazily loaded block, leaving the page usable
//   variant "silent"  renders nothing: for optional extras such as the live feed
//   variant "overlay" a dismissible notice over an untouched page
//
// A change of resetKey clears the error: the pathname for routes, and each press
// of the opening control for overlays, so the notice comes back.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error: error || new Error('Unknown error') };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled render error:', error, info?.componentStack);
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null, dismissed: false });
    }
  }

  render() {
    const { error, dismissed } = this.state;
    if (!error) return this.props.children;
    const { variant = 'page' } = this.props;
    if (dismissed || variant === 'silent') return null;

    const chunk = isChunkError(error);
    const message = chunk
      ? {
          page: 'This page did not load. Check your connection, then try again.',
          section: 'This section did not load. Reloading clears anything you have not saved.',
          overlay:
            'That panel did not load. This page has not changed. Reloading clears anything you have not saved.',
        }[variant]
      : 'Something went wrong loading this page.';

    return (
      <div role="alert" style={STYLES[variant]}>
        <div>
          <p style={{ fontSize: 14, marginBottom: 12 }}>{message}</p>
          {chunk && (
            <button type="button" onClick={() => window.location.reload()} style={BUTTON}>
              {variant === 'page' ? 'Try again' : 'Reload page'}
            </button>
          )}
          {variant === 'overlay' && (
            <button type="button" onClick={() => this.setState({ dismissed: true })} style={BUTTON}>
              Dismiss
            </button>
          )}
          {variant === 'page' && (
            <a href="/" style={{ ...BUTTON, border: 'none', textDecoration: 'underline' }}>
              Back to home
            </a>
          )}
        </div>
      </div>
    );
  }
}

const BASE = {
  background: '#000',
  color: '#fff',
  fontFamily: 'system-ui, sans-serif',
  textAlign: 'center',
  padding: 24,
};

const STYLES = {
  page: {
    ...BASE,
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: BASE,
  overlay: {
    ...BASE,
    position: 'fixed',
    left: 12,
    right: 12,
    top: 72,
    zIndex: 1300,
    border: '1px solid #EDFF00',
  },
};

const BUTTON = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: 44,
  margin: '0 8px',
  padding: '0 16px',
  border: '1px solid #EDFF00',
  background: 'transparent',
  color: '#EDFF00',
  font: 'inherit',
  fontSize: 14,
  cursor: 'pointer',
};
