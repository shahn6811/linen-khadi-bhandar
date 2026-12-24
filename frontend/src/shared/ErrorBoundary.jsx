import React from "react";

export class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error("UI error:", error?.message || "Unexpected error");
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main
        role="alert"
        style={{
          maxWidth: 480,
          margin: "12vh auto",
          padding: 24,
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <h1>Something went wrong</h1>
        <p>We ran into an unexpected display error. Your saved data is safe.</p>
        <div
          style={{
            display: "flex",
            gap: 12,
            justifyContent: "center",
            marginTop: 20,
          }}
        >
          <button
            className="primary"
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
          <button className="outline" onClick={() => location.reload()}>
            Reload page
          </button>
        </div>
      </main>
    );
  }
}
