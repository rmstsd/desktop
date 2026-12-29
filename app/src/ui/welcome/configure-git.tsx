import { Button, Flex, Typography } from 'antd'
import * as React from 'react'
import { WelcomeStep } from './welcome'
import { Account } from '../../models/account'
import { desktopToken as token } from '../lib/antd-theme'
import { ConfigureGitUser } from '../lib/configure-git-user'
import { Octicon } from '../octicons'
import { gitBranch } from '../octicons/octicons.generated'

interface IConfigureGitProps {
  readonly accounts: ReadonlyArray<Account>
  readonly advance: (step: WelcomeStep) => void
  readonly done: () => void
  readonly globalUserName: string | undefined
  readonly globalUserEmail: string | undefined
}

/** The Welcome flow step to configure git. */
export class ConfigureGit extends React.Component<IConfigureGitProps, {}> {
  public render() {
    return (
      <Flex
        className="git-setup-step"
        id="configure-git"
        vertical={true}
        gap={token.marginLG}
      >
        <Flex className="git-setup-header" vertical={true} gap={token.marginSM}>
          <Flex className="git-setup-heading" align="center" gap={token.marginSM}>
            <Flex
              className="git-setup-icon"
              align="center"
              justify="center"
              style={{
                width: token.controlHeightLG,
                height: token.controlHeightLG,
                background: token.colorPrimaryBg,
                color: token.colorPrimary,
                borderRadius: token.borderRadiusLG,
              }}
            >
              <Octicon symbol={gitBranch} height={token.sizeMD} />
            </Flex>
            <Typography.Title level={2} style={{ margin: 0 }}>
              配置 Git
            </Typography.Title>
          </Flex>
          <Typography.Text type="secondary">
            Git 会记录每次提交的作者。查看提交的人可以看到你的姓名和邮箱。
          </Typography.Text>
        </Flex>

        <ConfigureGitUser
          accounts={this.props.accounts}
          onSave={this.props.done}
          saveLabel="完成"
          globalUserName={this.props.globalUserName}
          globalUserEmail={this.props.globalUserEmail}
        >
          <Button
            size="large"
            onClick={this.cancel}
            style={{ flex: 1, margin: 0 }}
          >
            取消
          </Button>
        </ConfigureGitUser>
      </Flex>
    )
  }

  private cancel = () => {
    this.props.advance(WelcomeStep.Start)
  }
}
