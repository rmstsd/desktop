import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import '../helpers/ui/setup'
import { fireEvent, render } from '@testing-library/react'
import { Avatar } from '../../src/ui/lib/avatar'

const user = {
  name: '测试作者',
  email: 'author@example.org',
  avatarURL: 'https://avatars.githubusercontent.com/u/42?v=4&s=24',
  endpoint: null,
}

function avatar(size: number) {
  return <Avatar accounts={[]} user={user} size={size} title={null} />
}

describe('头像分辨率', () => {
  it('小头像保持原有布局，头像地址和邮箱回退地址都请求高清图片', () => {
    const { container } = render(avatar(24))
    const image = () => container.querySelector('img')!
    const initial = new URL(image().src)
    assert.equal(
      image().closest<HTMLElement>('.ant-avatar')?.style.width,
      '24px'
    )
    assert.equal(initial.searchParams.get('s'), '64')
    assert.equal(initial.searchParams.get('v'), '4')

    fireEvent.error(image())
    const fallback = new URL(image().src)
    assert.equal(fallback.searchParams.get('email'), user.email)
    assert.equal(fallback.searchParams.get('s'), '64')
  })

  it('同一用户的头像随缩放和显示大小变化，图片像素向上取整', t => {
    const original = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')
    t.after(() => Object.defineProperty(window, 'devicePixelRatio', original))
    const { container, rerender } = render(avatar(24))
    const imageSize = () =>
      new URL(container.querySelector('img')!.src).searchParams.get('s')
    Object.defineProperty(window, 'devicePixelRatio', { value: 3 })
    rerender(avatar(24))
    assert.equal(imageSize(), '72')
    rerender(avatar(32.5))
    assert.equal(imageSize(), '98')
  })
})
