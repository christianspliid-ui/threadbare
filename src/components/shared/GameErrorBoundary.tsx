import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class GameErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Said aloud so a played session's log can name the fault (agent round 21: a crash nobody could trace).
    console.error('[GameErrorBoundary]', error?.name, error?.message, info?.componentStack?.split('\n').slice(0, 6).join(' | '));
  }

  private handleRestore = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleCopyError = () => {
    const msg = this.state.error
      ? `${this.state.error.name}: ${this.state.error.message}\n${this.state.error.stack ?? ''}`
      : 'Unknown error';
    navigator.clipboard?.writeText(msg);
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="flex flex-col items-center justify-center gap-6 p-8"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-secondary)',
            minHeight: '300px',
          }}
        >
          <p
            className="italic text-center"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'var(--text-lg)',
              color: 'var(--text-secondary)',
            }}
          >
            The threads of reality fray here. The world endures.
          </p>
          {/* The fault's own words, small: a tester's screenshot then says what broke. */}
          {this.state.error?.message && (
            <p data-testid="game-error-message" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', maxWidth: '60ch', textAlign: 'center', overflowWrap: 'anywhere' }}>
              {this.state.error.message.slice(0, 240)}
            </p>
          )}
          <div className="flex gap-3">
            <button
              onClick={this.handleRestore}
              aria-label="Restore game view"
              className="px-4 py-2 rounded transition-colors duration-150"
              style={{
                backgroundColor: 'var(--accent-gold)',
                color: 'var(--bg-abyss)',
                fontFamily: 'var(--font-body)',
                fontSize: 'var(--text-sm)',
              }}
            >
              Restore
            </button>
            <button
              onClick={this.handleCopyError}
              aria-label="Copy error details"
              className="px-4 py-2 rounded transition-colors duration-150"
              style={{
                backgroundColor: 'var(--bg-raised)',
                color: 'var(--text-tertiary)',
                fontFamily: 'var(--font-body)',
                fontSize: 'var(--text-sm)',
              }}
            >
              Copy Error
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
