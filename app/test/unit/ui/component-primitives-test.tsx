import { Chip } from "@heroui/react/chip"
import { Spinner } from '@heroui/react/spinner'
import { Separator } from '@heroui/react/separator'
import { Modal } from '@heroui/react/modal'
import { Toolbar } from '@heroui/react/toolbar'
import assert from 'node:assert'
import { describe, it } from 'node:test'

import { FilesChangedBadge } from '../../../src/ui/changes/files-changed-badge'



import { render, screen } from '../../helpers/ui/render'

describe('component primitives', () => {
  it('renders a loading status with a decorative spinner icon', () => {
    const view = render(<Spinner size="sm" color="current" />)

    const status = view.getByRole('status')
    const spinner = status.querySelector('svg[data-slot="spinner-icon"]')

    assert.notEqual(spinner, null)
    assert.equal(spinner?.getAttribute('aria-hidden'), 'true')
  })

  it('renders a horizontal rule title when provided', () => {
    const view = render(
      <div className="horizontal-rule">
        <Separator />
        <span className="horizontal-rule-content">Recent Activity</span>
        <Separator />
      </div>
    )

    const wrapper = view.container.querySelector('.horizontal-rule')
    const content = view.container.querySelector('.horizontal-rule-content')

    assert.notEqual(wrapper, null)
    assert.equal(content?.textContent, 'Recent Activity')
  })

  it('renders footer, ref, and toolbar children with their wrapper classes', () => {
    const view = render(
      <>
        <Modal.Footer className="dialog-footer">
          <button type="button">Confirm</button>
        </Modal.Footer>
        <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>refs/heads/main</Chip>
        <Toolbar render={props => <div {...props} id="main-toolbar" />}>
          <span>Toolbar contents</span>
        </Toolbar>
      </>
    )

    const footer = view.container.querySelector('.dialog-footer')
    const ref = view.container.querySelector('em.ref-component')
    const toolbar = view.container.querySelector('#main-toolbar.toolbar')

    assert.notEqual(footer, null)
    assert.equal(
      screen.getByRole('button', { name: 'Confirm' }).textContent,
      'Confirm'
    )
    assert.equal(ref?.textContent, 'refs/heads/main')
    assert.equal(toolbar?.textContent?.trim(), 'Toolbar contents')
  })

  it('renders the changed files badge count and caps large values', () => {
    const view = render(
      <>
        <FilesChangedBadge filesChangedCount={12} />
        <FilesChangedBadge filesChangedCount={301} />
        <FilesChangedBadge filesChangedCount={3000} />
      </>
    )

    const badges = Array.from(view.container.querySelectorAll('.counter'))

    assert.deepEqual(
      badges.map(badge => badge.textContent),
      ['12', '301', '3k']
    )
  })
})
