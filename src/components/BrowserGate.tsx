interface BrowserGateProps {
  children: React.ReactNode
}

const isSupported = 'showDirectoryPicker' in window

export default function BrowserGate({ children }: BrowserGateProps) {
  if (!isSupported) {
    return (
      <div
        style={{
          width: '100vw',
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 32,
          textAlign: 'center',
        }}
      >
        <h1 style={{ fontSize: 22, color: '#e8e8f0' }}>Chrome or Edge required</h1>
        <p style={{ color: '#8888aa', maxWidth: 400, lineHeight: 1.6 }}>
          ThoughtWalker uses the{' '}
          <strong style={{ color: '#e8e8f0' }}>File System Access API</strong> to read your
          Obsidian vault. This API is only available in Chrome and Edge.
        </p>
        <p style={{ color: '#8888aa', fontSize: 13 }}>
          Firefox and Safari do not support it yet.
        </p>
        <a
          href="https://www.google.com/chrome/"
          target="_blank"
          rel="noreferrer"
          style={{
            padding: '10px 20px',
            background: '#4a90d9',
            color: '#fff',
            borderRadius: 8,
            textDecoration: 'none',
            fontSize: 14,
          }}
        >
          Download Chrome
        </a>
      </div>
    )
  }

  return <>{children}</>
}
