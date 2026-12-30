import * as React from 'react'
import { Button, Checkbox, Dropdown, Flex, Tooltip, type MenuProps } from 'antd'
import type { CommitOptions } from '../../lib/app-state'
import { desktopToken as token } from '../lib/antd-theme'
import { gear, Octicon } from '../octicons'

interface ICommitOptionsButtonProps extends CommitOptions {
  readonly disabled: boolean
  readonly pushAfterCommit?: boolean
  readonly canPushAfterCommit: boolean
  readonly onPushAfterCommitChanged?: () => void
  readonly showAllowEmptyCommitOption?: boolean
  readonly onChange: (options: Partial<CommitOptions>) => void
}

export function CommitOptionsButton(props: ICommitOptionsButtonProps) {
  const [popup, setPopup] = React.useState<'menu' | 'tooltip' | null>(null)
  const open = popup === 'menu' && !props.disabled
  const trigger = React.useRef<HTMLButtonElement>(null)
  const { skipCommitHooks, signOffCommits, allowEmptyCommit, pushAfterCommit } =
    props
  const active =
    skipCommitHooks || signOffCommits || allowEmptyCommit || pushAfterCommit
  const items: MenuProps['items'] = []

  React.useEffect(() => {
    if (props.disabled) {
      setPopup(null)
    }
  }, [props.disabled])

  const onKeyDown: MenuProps['onKeyDown'] = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setPopup(null)
      trigger.current?.focus({ preventScroll: true })
    } else if (event.key === ' ' && event.target instanceof HTMLElement) {
      // Menu 默认只响应回车键，空格键也应切换当前选项。
      event.preventDefault()
      event.stopPropagation()
      event.target.click()
    }
  }

  function option(
    key: keyof CommitOptions | 'pushAfterCommit',
    text: string,
    checked: boolean,
    disabled = false
  ) {
    items.push({
      key,
      disabled,
      label: (
        <Flex className="commit-option" align="center" gap={token.marginXS}>
          <Checkbox
            checked={checked}
            disabled={disabled}
            tabIndex={-1}
            style={{ pointerEvents: 'none' }}
          />
          {text}
        </Flex>
      ),
      onClick: ({ domEvent }) => {
        // 回车选中后焦点会回到齿轮，避免同一次按键再次打开菜单。
        domEvent.preventDefault()
        domEvent.stopPropagation()
        if (key === 'pushAfterCommit') {
          props.onPushAfterCommitChanged?.()
        } else {
          props.onChange({ [key]: !checked })
        }
        trigger.current?.focus({ preventScroll: true })
      },
    })
  }

  if (props.onPushAfterCommitChanged) {
    option(
      'pushAfterCommit',
      '提交后推送',
      !!pushAfterCommit,
      !props.canPushAfterCommit
    )
  }
  option('skipCommitHooks', '跳过 Git 钩子', skipCommitHooks)
  option('signOffCommits', '添加 Signed-off-by 签署行', signOffCommits)
  if (props.showAllowEmptyCommitOption) {
    option('allowEmptyCommit', '允许空提交', allowEmptyCommit)
  }

  return (
    <Dropdown
      trigger={['click']}
      placement="topRight"
      autoFocus={true}
      destroyOnHidden={true}
      open={open}
      onOpenChange={next => setPopup(next ? 'menu' : null)}
      classNames={{ root: 'commit-options-menu' }}
      menu={{ items, onKeyDown }}
      styles={{
        root: {
          width: 'max-content',
          maxWidth: `calc(100vw - ${token.marginSM * 2}px)`,
        },
        menu: {
          padding: token.paddingXXS,
          maxHeight: `calc(100vh - ${token.marginSM * 2}px)`,
          overflowY: 'auto',
        },
        item: {
          minHeight: token.controlHeight,
          padding: `${token.paddingXXS}px ${token.paddingXS}px`,
          borderRadius: token.borderRadiusSM,
        },
      }}
    >
      <Tooltip
        title="配置提交选项"
        placement="left"
        open={popup === 'tooltip' && !props.disabled}
        onOpenChange={next => {
          if (!open && !props.disabled) {
            setPopup(next ? 'tooltip' : null)
          }
        }}
      >
        <Button
          ref={trigger}
          type="text"
          disabled={props.disabled}
          icon={
            <>
              <Octicon symbol={gear} />
              <span className="sr-only">配置提交选项</span>
            </>
          }
          style={{
            color: open || active ? token.colorPrimary : token.colorTextSecondary,
            background: open ? token.colorPrimaryBg : undefined,
          }}
          onClick={event => event.preventDefault()}
        />
      </Tooltip>
    </Dropdown>
  )
}
