import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'
import * as React from 'react'

import { formatDate } from '../../../src/lib/format-date'
import { render, screen } from '../../helpers/ui/render'
import {
  advanceTimersBy,
  enableTestTimers,
  resetTestTimers,
} from '../../helpers/ui/timers'
import { RelativeTime } from '../../../src/ui/relative-time'

const now = Date.parse('2026-03-26T12:00:00.000Z')

describe('RelativeTime', () => {
  beforeEach(() => {
    enableTestTimers(['Date', 'setTimeout'], now)
  })

  afterEach(() => {
    resetTestTimers()
  })

  it('renders recent relative text without a tooltip wrapper when disabled', () => {
    render(<RelativeTime date={new Date(now - 30 * 1000)} tooltip={false} />)

    const text = screen.getByText('刚刚')

    assert.equal(text.tagName, 'SPAN')
    assert.equal(text.textContent, '刚刚')
  })

  it('renders recent relative text with the default tooltip-enabled path', () => {
    render(<RelativeTime date={new Date(now - 30 * 1000)} />)

    const text = screen.getByText('刚刚')

    assert.equal(text.textContent, '刚刚')
  })

  it('updates its rendered text when the date prop changes', () => {
    const view = render(
      <RelativeTime date={new Date(now - 2 * 60 * 1000)} tooltip={false} />
    )

    assert.equal(screen.getByText('2 分钟前').textContent, '2 分钟前')

    view.rerender(
      <RelativeTime date={new Date(now - 2 * 60 * 60 * 1000)} tooltip={false} />
    )

    assert.equal(screen.getByText('2 小时前').textContent, '2 小时前')
  })

  it('refreshes once the scheduled timeout elapses', () => {
    render(<RelativeTime date={new Date(now - 44 * 1000)} tooltip={false} />)

    assert.equal(screen.getByText('刚刚').textContent, '刚刚')

    advanceTimersBy(16 * 1000)

    assert.equal(screen.getByText('1 分钟前').textContent, '1 分钟前')
  })

  it('renders the age of older commits in Chinese by default', () => {
    render(<RelativeTime date={new Date('2015-03-26T12:00:00.000Z')} />)

    assert.ok(screen.getByText('11 年前'))
  })

  it('renders an absolute date for timestamps over a minute in the future', () => {
    const then = new Date(now + 2 * 60 * 1000)

    render(<RelativeTime date={then} tooltip={false} />)

    assert.ok(screen.getByText(formatDate(then)))
  })

  it('renders an absolute date for older timestamps when onlyRelative is false', () => {
    const then = new Date(now - 8 * 24 * 60 * 60 * 1000)

    render(<RelativeTime date={then} onlyRelative={false} tooltip={false} />)

    const absoluteDate = formatDate(then, { date: true, time: false })

    assert.equal(screen.getByText(absoluteDate).textContent, absoluteDate)
  })
})
