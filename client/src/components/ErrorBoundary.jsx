import { Component } from 'react';

// Shows a message instead of a blank page when a page crashes or cannot be
// loaded, for example because a new version was deployed. React needs a class here.
export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="page">
        <h1>Something went wrong</h1>
        <p>PulseWatch may have been updated. Reload the page to continue.</p>
        <div>
          <button type="button" className="primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </main>
    );
  }
}
