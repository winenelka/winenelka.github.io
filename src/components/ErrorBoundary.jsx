import { Component } from 'react';

/** A thrown render error used to blank the whole page. Now it shows a
 *  recoverable message instead. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Wire this to Sentry or similar before launch.
    console.error('Unhandled UI error', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash-screen">
        <h1>صارت مشكلة غير متوقّعة</h1>
        <p>Une erreur inattendue est survenue.</p>
        <button onClick={() => window.location.reload()}>
          عاود تحميل الصفحة / Recharger
        </button>
      </div>
    );
  }
}
