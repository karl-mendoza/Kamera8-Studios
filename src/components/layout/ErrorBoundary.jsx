import { Component } from 'react'

/**
 * Catches render errors in a subtree and shows `fallback` instead.
 * (Error boundaries still require a class component in React 19.)
 */
export class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) console.error('[ErrorBoundary]', error, info.componentStack)
  }

  reset = () => this.setState({ error: null })

  render() {
    const { error } = this.state
    const { fallback, children } = this.props
    if (error) return typeof fallback === 'function' ? fallback({ error, reset: this.reset }) : fallback
    return children
  }
}
