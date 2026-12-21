import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import * as React from 'react'
import { render, screen, fireEvent, within } from '../../helpers/ui/render'
import { Git } from '../../../src/ui/preferences/git'
import {
  CommitIdentityMode,
  ICommitIdentityEdit,
} from '../../../src/lib/managed-commit-identity'

function descriptionOf(element: HTMLElement) {
  const id = element.getAttribute('aria-describedby')
  assert.ok(id)
  return document.getElementById(id)?.textContent ?? ''
}

describe('managed authorship preferences', () => {
  function props(): React.ComponentProps<typeof Git> {
    return {
      name: 'Git name',
      email: 'git@example.com',
      defaultBranch: 'main',
      isLoadingGitConfig: false,
      accounts: [],
      commitIdentityMode: 'git',
      manageExternalApplications: false,
      onManageExternalApplicationsChanged: () => {},
      managedIdentities: [
        {
          endpoint: 'https://api.github.com',
          login: 'alice',
          name: 'Managed name',
          email: 'managed@example.com',
          nameOverridden: false,
          emailOverridden: false,
        },
      ],
      onCommitIdentityModeChanged: (_mode: CommitIdentityMode) => {},
      onManagedIdentityChanged: (_edit: ICommitIdentityEdit) => {},
      onNameChanged: () => {},
      onEmailChanged: () => {},
      onDefaultBranchChanged: () => {},
      onEditGlobalGitConfig: () => {},
      onSelectedTabIndexChanged: () => {},
      onEnableGitHookEnvChanged: () => {},
      onCacheGitHookEnvChanged: () => {},
      onSelectedShellChanged: () => {},
      enableGitHookEnv: false,
      cacheGitHookEnv: true,
      selectedShell: 'bash',
    }
  }

  it('keeps Git configuration controls in Git mode and makes Desktop management explicit', () => {
    let selected: CommitIdentityMode = 'git'
    render(
      <Git
        {...props()}
        onCommitIdentityModeChanged={mode => {
          selected = mode
        }}
      />
    )
    const radio = screen.getByRole('radio', { name: '使用 Git 配置' })
    assert.ok(radio instanceof HTMLInputElement && radio.checked)
    assert.match(descriptionOf(radio), /这里的更改会更新全局 Git 配置/)
    const desktopRadio = screen.getByRole('radio', {
      name: '为每个账户单独设置提交身份',
    })
    assert.match(descriptionOf(desktopRadio), /未关联账户的仓库仍使用 Git 配置/)
    assert.ok(screen.getByText('Git name'))
    assert.ok(screen.getByText('git@example.com'))
    assert.equal(screen.queryByRole('textbox'), null)
    assert.equal(screen.queryByDisplayValue('Managed name'), null)
    fireEvent.click(desktopRadio)
    assert.equal(selected, 'desktop')
  })

  it('previews the sanitized default branch name before saving', () => {
    let branch = ''
    render(
      <Git
        {...props()}
        selectedTabIndex={1}
        onDefaultBranchChanged={value => {
          branch = value
        }}
      />
    )
    const input = screen.getByRole('textbox', {
      name: '新建仓库的默认分支名称',
    })
    fireEvent.change(input, { target: { value: 'feature draft' } })
    assert.equal(branch, 'feature-draft')
    const warning = screen
      .getByText('feature-draft')
      .closest('.warning-helper-text')
    assert.match(warning?.textContent ?? '', /将保存为 feature-draft。/)
  })

  it('only offers external authorship under Desktop management without adding an identity mode', () => {
    let enabled = false
    const initial = {
      ...props(),
      onManageExternalApplicationsChanged: (value: boolean) => {
        enabled = value
      },
    }
    const view = render(<Git {...initial} />)
    assert.equal(
      screen.queryByRole('checkbox', {
        name: '为外部应用管理提交身份',
      }),
      null
    )
    view.rerender(<Git {...initial} commitIdentityMode="desktop" />)
    assert.equal(screen.getAllByRole('radio').length, 2)
    const checkbox = screen.getByRole('checkbox', {
      name: '为外部应用管理提交身份',
    })
    assert.ok(checkbox instanceof HTMLInputElement && !checkbox.checked)
    assert.match(descriptionOf(checkbox), /仓库的本地 Git 配置仍然优先/)
    fireEvent.click(checkbox)
    assert.equal(enabled, true)
    view.rerender(
      <Git
        {...initial}
        commitIdentityMode="git"
        manageExternalApplications={true}
      />
    )
    assert.equal(
      screen.queryByRole('checkbox', {
        name: '为外部应用管理提交身份',
      }),
      null
    )
    view.rerender(
      <Git
        {...initial}
        commitIdentityMode="desktop"
        manageExternalApplications={true}
      />
    )
    const remembered = screen.getByRole('checkbox', {
      name: '为外部应用管理提交身份',
    })
    assert.ok(remembered instanceof HTMLInputElement && remembered.checked)
  })

  it('edits Git configuration inline and shows the updated draft after Done', () => {
    let name = 'Git name'
    let email = 'git@example.com'
    const initial = {
      ...props(),
      onNameChanged: (value: string) => {
        name = value
      },
      onEmailChanged: (value: string) => {
        email = value
      },
    }
    const view = render(<Git {...initial} />)

    const edit = screen.getByRole('button', {
      name: '编辑全局 Git 提交身份',
    })
    assert.equal(edit.getAttribute('aria-expanded'), 'false')
    assert.ok(screen.getByText('全局 Git 配置'))
    fireEvent.click(edit)

    const done = screen.getByRole('button', {
      name: '完成编辑全局 Git 提交身份',
    })
    assert.equal(done.getAttribute('aria-expanded'), 'true')
    assert.ok(screen.getByRole('group', { name: '全局 Git 配置' }))
    fireEvent.change(screen.getByLabelText('姓名'), {
      target: { value: 'Updated name' },
    })
    fireEvent.change(screen.getByLabelText('邮箱'), {
      target: { value: 'updated@example.com' },
    })
    assert.equal(name, 'Updated name')
    assert.equal(email, 'updated@example.com')

    view.rerender(<Git {...initial} name={name} email={email} />)
    fireEvent.click(done)
    assert.equal(screen.queryByRole('textbox'), null)
    assert.ok(screen.getByText('Updated name'))
    assert.ok(screen.getByText('updated@example.com'))
    fireEvent.click(
      screen.getByRole('button', { name: '编辑全局 Git 提交身份' })
    )
    assert.ok(screen.getByDisplayValue('Updated name'))
    assert.ok(screen.getByDisplayValue('updated@example.com'))
    assert.ok(screen.getByRole('button', { name: '全局 Git 配置文件' }))
  })

  it('waits for Git configuration to load before allowing edits', () => {
    const initial = props()
    const view = render(
      <Git {...initial} name="" email="" isLoadingGitConfig={true} />
    )
    const edit = screen.getByRole('button', {
      name: '编辑全局 Git 提交身份',
    })
    assert.equal(edit.getAttribute('aria-disabled'), 'true')
    assert.ok(screen.getByText('正在加载 Git 配置…'))
    assert.equal(screen.queryByText('未设置姓名'), null)
    fireEvent.click(edit)
    assert.equal(screen.queryByRole('textbox'), null)
    view.rerender(<Git {...initial} />)
    assert.equal(edit.getAttribute('aria-disabled'), null)
    fireEvent.click(edit)
    assert.ok(screen.getByDisplayValue('Git name'))
  })

  it('shows compact rows and edits one signed-out identity in place', () => {
    const edits: ICommitIdentityEdit[] = []
    render(
      <Git
        {...props()}
        commitIdentityMode="desktop"
        onManagedIdentityChanged={edit => edits.push(edit)}
      />
    )
    assert.equal(screen.queryByDisplayValue('Git name'), null)
    assert.equal(screen.queryByRole('textbox'), null)
    const row = screen.getByRole('listitem')
    assert.ok(within(row).getByText('Managed name'))
    assert.ok(within(row).getByText('managed@example.com'))
    assert.ok(within(row).getByText('@alice'))
    assert.ok(within(row).getByText('已退出登录'))

    const edit = screen.getByRole('button', {
      name: '编辑 GitHub.com 上 @alice 的提交身份',
    })
    assert.equal(edit.getAttribute('aria-expanded'), 'false')
    fireEvent.click(edit)
    const done = screen.getByRole('button', {
      name: '完成编辑 GitHub.com 上 @alice 的提交身份',
    })
    assert.equal(done.getAttribute('aria-expanded'), 'true')
    assert.equal(document.activeElement, screen.getByLabelText('姓名'))
    assert.equal(screen.getAllByText('来自个人资料').length, 2)

    fireEvent.change(screen.getByLabelText('邮箱'), {
      target: { value: 'edited@example.com' },
    })
    assert.deepEqual(edits, [
      {
        endpoint: 'https://api.github.com',
        login: 'alice',
        email: 'edited@example.com',
      },
    ])
    assert.ok(
      screen.getByText(/关闭后，只有 GitHub Desktop 会使用这些提交身份/)
    )

    fireEvent.click(done)
    assert.equal(screen.queryByRole('textbox'), null)
  })

  it('expands only one identity at a time and marks custom fields', () => {
    const initial = props()
    const alice = initial.managedIdentities[0]
    render(
      <Git
        {...initial}
        commitIdentityMode="desktop"
        managedIdentities={[
          alice,
          {
            ...alice,
            endpoint: 'https://ghe.example.com/api/v3',
            login: 'bob',
            name: 'Bob',
            nameOverridden: true,
          },
        ]}
      />
    )
    fireEvent.click(
      screen.getByRole('button', {
        name: '编辑 GitHub.com 上 @alice 的提交身份',
      })
    )
    fireEvent.click(
      screen.getByRole('button', {
        name: '编辑 ghe.example.com 上 @bob 的提交身份',
      })
    )
    assert.equal(screen.getAllByLabelText('姓名').length, 1)
    assert.ok(screen.getByDisplayValue('Bob'))
    assert.ok(screen.getByText('自定义'))
    assert.ok(screen.getByText('来自个人资料'))
    assert.ok(
      screen.getByRole('button', {
        name: '编辑 GitHub.com 上 @alice 的提交身份',
      })
    )
  })

  it('explains each invalid field and flags the collapsed row', () => {
    const initial = props()
    render(
      <Git
        {...initial}
        commitIdentityMode="desktop"
        managedIdentities={[
          { ...initial.managedIdentities[0], name: ' ', email: 'a <b>' },
        ]}
      />
    )
    assert.ok(screen.getByText('请输入有效的姓名和邮箱'))
    fireEvent.click(
      screen.getByRole('button', {
        name: '编辑 GitHub.com 上 @alice 的提交身份',
      })
    )
    assert.equal(screen.queryByText('请输入有效的姓名和邮箱'), null)
    const nameError = screen.getByText('请输入姓名。', {
      selector: '.input-description-content',
    })
    const emailError = screen.getByText('邮箱不能包含尖括号或换行符。', {
      selector: '.input-description-content',
    })
    assert.equal(
      screen.getByLabelText('姓名').getAttribute('aria-describedby'),
      nameError.parentElement?.id
    )
    assert.equal(
      screen.getByLabelText('邮箱').getAttribute('aria-describedby'),
      emailError.parentElement?.id
    )
  })
})
