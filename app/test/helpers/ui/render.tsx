// Register the jsdom polyfills and node:test cleanup before rendering.
import './setup'

export {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
