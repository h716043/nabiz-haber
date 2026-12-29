import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Beklenmeyen bir arayüz hatası oluştu.',
    };
  }

  componentDidCatch(error) {
    console.error('NABIZ UI Error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: '#f6f4ee',
          color: '#111317',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: '100%',
            background: '#fff',
            border: '1px solid #e1dbd0',
            borderRadius: 12,
            padding: 24,
            textAlign: 'center',
            boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
          }}
        >
          <h1 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700 }}>
            NABIZ yüklenirken bir hata oluştu
          </h1>
          <p style={{ margin: '0 0 18px', fontSize: 14, color: '#4c535d', lineHeight: 1.5 }}>
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              height: 40,
              padding: '0 20px',
              borderRadius: 8,
              border: 0,
              background: '#c81e1e',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Sayfayı Yenile
          </button>
        </div>
      </div>
    );
  }
}
