import * as React from 'react'
import { Button, Flex, Form, Input, Typography } from 'antd'
import type { IAPIRepoRuleset } from '../../lib/api'
import {
  sanitizedRefName,
  testForInvalidChars,
} from '../../lib/sanitize-ref-name'
import type { Account } from '../../models/account'
import { Branch, BranchType } from '../../models/branch'
import type { Repository } from '../../models/repository'
import type { Dispatcher } from '../dispatcher'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { ModalHost } from '../window/modal-host'
import { desktopToken as token } from './antd-theme'
import {
  checkBranchNameRules,
  IBranchRuleError,
  renderBranchNameRuleError,
} from './branch-name-rule-validation'
import {
  renderBranchHasRemoteWarning,
  renderBranchNameExistsOnRemoteWarning,
} from './branch-name-warnings'
import { showEditMenu } from './edit-menu'

export interface IBranchNameDialogProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
  readonly accounts: ReadonlyArray<Account>
  readonly cachedRepoRulesets: ReadonlyMap<number, IAPIRepoRuleset>
  readonly allBranches: ReadonlyArray<Branch>
  readonly onDismissed: () => void
}

interface IBranchNameFormProps extends IBranchNameDialogProps {
  readonly initialName: string
  readonly branch?: Branch
  readonly title: string
  readonly okButtonText: string
  readonly onSubmit: (name: string) => Promise<void>
  readonly children?: React.ReactNode
  readonly unavailableReason?: string
}

/** Check the final name, including names pre-filled from the branch filter. */
function getLocalNameError(
  name: string,
  branches: ReadonlyArray<Branch>,
  original?: Branch
): string | null {
  if (
    name === '' ||
    name === 'HEAD' ||
    testForInvalidChars(name) ||
    name
      .split('/')
      .some(
        part => part === '' || part.startsWith('.') || part.endsWith('.lock')
      )
  ) {
    return '分支名称无效，请更改名称。'
  }

  const ref = `refs/heads/${name}`
  for (const branch of branches) {
    if (branch.type !== BranchType.Local || branch.ref === original?.ref) {
      continue
    }
    if (branch.ref === ref) {
      return `分支「${name}」已存在。`
    }
    if (branch.ref.startsWith(ref + '/') || ref.startsWith(branch.ref + '/')) {
      return `分支名称与已有分支「${branch.name}」的路径冲突。`
    }
  }
  return null
}

/** Shared validation and submission for creating and renaming local branches. */
export function BranchNameForm(props: IBranchNameFormProps) {
  const {
    accounts,
    repository,
    cachedRepoRulesets,
    allBranches,
    branch,
    initialName,
    unavailableReason,
  } = props
  const id = branch ? 'rename-branch' : 'create-branch'
  const [input, setInput] = React.useState(initialName)
  const [submitting, setSubmitting] = React.useState(false)
  const name = sanitizedRefName(input)
  const unchanged =
    branch !== undefined && (input === initialName || name === initialName)
  const localError = React.useMemo(
    () => getLocalNameError(name, allBranches, branch),
    [name, allBranches, branch]
  )
  const blocked = Boolean(unavailableReason || unchanged || localError)

  // Share the debounced check with the submit path so pressing Enter early
  // cannot bypass a repository rule or trigger a second request.
  const checkRules = React.useMemo(() => {
    let pending: Promise<IBranchRuleError | null> | undefined
    return () => {
      pending ??= checkBranchNameRules(
        name,
        accounts,
        repository,
        cachedRepoRulesets
      ).catch(error => {
        pending = undefined
        throw error
      })
      return pending
    }
  }, [name, accounts, repository, cachedRepoRulesets])
  const [checked, setChecked] = React.useState<{
    readonly check: typeof checkRules
    readonly result: IBranchRuleError | null
  }>()
  const rule = checked?.check === checkRules ? checked.result : null
  React.useEffect(() => {
    if (blocked) {
      return
    }

    let active = true
    const timer = window.setTimeout(async () => {
      try {
        const result = await checkRules()
        if (active) {
          setChecked({ check: checkRules, result })
        }
      } catch (error) {
        log.warn('Unable to check branch name rules', error)
      }
    }, 500)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [blocked, checkRules])

  const canSubmit = !blocked && !submitting && (!rule || rule.isWarning)
  const submit = async () => {
    if (!canSubmit) {
      return
    }

    setSubmitting(true)
    try {
      const result = await checkRules()
      if (result !== null && !result.isWarning) {
        setChecked({ check: checkRules, result })
        return
      }
      await props.onSubmit(name)
    } catch (error) {
      await props.dispatcher.postError(error)
    } finally {
      setSubmitting(false)
    }
  }

  const help = unavailableReason ?? (input === '' ? null : localError)
  const sanitized = !help && !unchanged && input !== name
  return (
    <ModalHost
      id={id}
      className={`${id}-dialog`}
      onDismissed={props.onDismissed}
      dismissDisabled={submitting}
    >
      {({ headingId, dismiss }) => (
        <>
          <Flex
            className="dialog-header branch-name-header"
            align="center"
            gap={token.marginXS}
            style={{ padding: `${token.paddingSM}px ${token.paddingLG}px` }}
          >
            <Typography.Title
              id={headingId}
              level={5}
              ellipsis={true}
              style={{ margin: 0, flex: 1, minWidth: 0 }}
            >
              {props.title}
            </Typography.Title>
            <Button
              type="text"
              size="small"
              className="close"
              title="关闭"
              icon={<Octicon symbol={closeIcon} />}
              onClick={dismiss}
            />
          </Flex>
          <Form
            className="branch-name-form"
            layout="vertical"
            onFinish={submit}
            disabled={submitting}
          >
            <Flex
              className="dialog-content branch-name-content"
              vertical={true}
              gap={token.marginSM}
              style={{ padding: token.paddingLG, paddingTop: token.paddingXS }}
            >
              {branch && renderBranchHasRemoteWarning(branch)}
              <Form.Item
                label="分支名称"
                htmlFor={`${id}-name`}
                style={{ marginBottom: 0 }}
                validateStatus={help ? 'error' : undefined}
                help={help}
                extra={
                  sanitized && (
                    <>
                      将{branch ? '重命名' : '创建'}为{' '}
                      <Typography.Text code={true}>{name}</Typography.Text>。
                    </>
                  )
                }
              >
                <Input
                  id={`${id}-name`}
                  value={input}
                  onChange={event => setInput(event.target.value)}
                  spellCheck={false}
                  onContextMenu={showEditMenu}
                />
              </Form.Item>
              {!blocked &&
                renderBranchNameRuleError(rule, `${id}-errors`, name)}
              {!blocked &&
                renderBranchNameExistsOnRemoteWarning(name, allBranches)}
              {props.children}
            </Flex>
            <Flex
              className="dialog-footer branch-name-actions"
              justify="end"
              gap={token.marginXS}
              style={{
                padding: `${token.paddingSM}px ${token.paddingLG}px`,
                background: token.colorBgLayout,
                borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Button onClick={dismiss}>取消</Button>
              <Button type="primary" htmlType="submit" disabled={!canSubmit}>
                {props.okButtonText}
              </Button>
            </Flex>
          </Form>
        </>
      )}
    </ModalHost>
  )
}
