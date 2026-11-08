import { Component } from 'react'

// Catches errors in optional parts of a screen (like the map) and hides that
// part instead of blanking the whole app. Reporting must always keep working.
export default class SafetyNet extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(err) {
    console.error('Kapit: may bahaging hindi gumana', err)
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
