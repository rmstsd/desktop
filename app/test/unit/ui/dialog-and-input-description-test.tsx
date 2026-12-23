import { Description } from '@heroui/react/description'
import { alert as warningIcon } from '../../../src/ui/octicons/octicons.generated'
import { AriaLiveContainer } from '../../../src/ui/accessibility/aria-live-container'

import { Alert } from '@heroui/react/alert'
import {
  stop as stopIcon,
  check as checkIcon,
} from '../../../src/ui/octicons/octicons.generated'
import { Octicon } from '../../../src/ui/octicons'
import assert from 'node:assert'
import { describe, it } from 'node:test'

import { render, screen } from '../../helpers/ui/render'

describe('dialog and input descriptions', () => {
  it('renders dialog error and success banners with alert semantics', () => {
    const view = render(
      <>
        <Alert
          status="danger"
          className="dialog-banner dialog-error"
          role="alert"
        >
          <Octicon symbol={stopIcon} />
          <Alert.Content>Unable to fetch remotes.</Alert.Content>
        </Alert>
        <Alert
          status="success"
          className="dialog-banner dialog-success"
          role="alert"
        >
          <Octicon symbol={checkIcon} />
          <Alert.Content>Branch renamed successfully.</Alert.Content>
        </Alert>
      </>
    )

    const alerts = screen.getAllByRole('alert')
    const errorBanner = view.container.querySelector(
      '.dialog-banner.dialog-error'
    )
    const successBanner = view.container.querySelector(
      '.dialog-banner.dialog-success'
    )

    assert.equal(alerts.length, 2)
    assert.notEqual(errorBanner?.querySelector('svg.octicon'), null)
    assert.notEqual(successBanner?.querySelector('svg.octicon'), null)
    assert.ok(screen.getByText('Unable to fetch remotes.'))
    assert.ok(screen.getByText('Branch renamed successfully.'))
  })

  it('renders caption styling without error semantics', () => {
    const view = render(
      <Description
        id="branch-caption"
        className="input-description input-description-caption"
      >
        <span className="input-description-content">
          Branch names may include slashes.
        </span>
      </Description>
    )

    const description = view.container.querySelector(
      '.input-description-caption'
    )

    assert.notEqual(description, null)
    assert.equal(description?.getAttribute('role'), null)
    assert.equal(description?.querySelector('svg.octicon'), null)
    assert.equal(
      view.container.querySelector('.input-description-content')?.textContent,
      'Branch names may include slashes.'
    )
  })

  it('renders input errors as alerts when they are not tied to tracked input', () => {
    render(
      <Description
        id="branch-error"
        className="input-description input-description-error"
        role="alert"
      >
        <Octicon symbol={stopIcon} />
        <span className="input-description-content">
          A branch with that name already exists.
        </span>
      </Description>
    )

    const alert = screen.getByRole('alert')

    assert.ok(alert.classList.contains('input-description-error'))
    assert.notEqual(alert.querySelector('svg.octicon'), null)
    assert.equal(
      alert.querySelector('.input-description-content')?.textContent,
      'A branch with that name already exists.'
    )
  })

  it('renders input warnings with warning styling and aria-live content', () => {
    const view = render(
      <>
        {' '}
        <Description
          id="branch-warning"
          className="input-description input-description-warning"
        >
          <Octicon symbol={warningIcon} />
          <span className="input-description-content">
            This branch name already exists on the remote.
          </span>
        </Description>
        <AriaLiveContainer
          message="This branch name already exists on the remote."
          trackedUserInput="branch"
        />
      </>
    )

    const warning = view.container.querySelector('.input-description-warning')
    const ariaLive = view.container.querySelector('.sr-only')

    assert.notEqual(warning, null)
    assert.equal(warning?.getAttribute('role'), null)
    assert.notEqual(warning?.querySelector('svg.octicon'), null)
    assert.equal(
      warning?.querySelector('.input-description-content')?.textContent,
      'This branch name already exists on the remote.'
    )
    assert.equal(ariaLive?.getAttribute('aria-live'), 'polite')
    assert.ok(
      ariaLive?.textContent?.startsWith(
        'This branch name already exists on the remote.'
      )
    )
  })
})
