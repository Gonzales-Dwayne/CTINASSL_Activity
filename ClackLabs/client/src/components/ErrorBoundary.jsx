import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error) { console.error('Store page failed to render:', error) }
  render() {
    if (!this.state.failed) return this.props.children
    return <main role="alert" style={{ minHeight: '60vh', display: 'grid', placeContent: 'center', gap: 12, padding: 24, textAlign: 'center', fontFamily: 'var(--font-site)' }}><h1>Something went wrong.</h1><p>Reload the page or return to the store.</p><button type="button" onClick={() => { this.setState({ failed: false }); window.location.hash = '#/'; }}>Return to ClackLabs</button></main>
  }
}
