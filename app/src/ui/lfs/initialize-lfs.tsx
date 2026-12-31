import { Button, Flex, Form, Typography } from 'antd'
import { dialogStyles } from '../lib/antd-theme'
import { ModalHost } from '../window/modal-host'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { openExternalLink } from '../lib/open-external-link'

import * as React from 'react'
import { Repository } from '../../models/repository'

import { DialogPathList } from '../lib/dialog-path-list'

const LFSURL = 'https://git-lfs.github.com/'

/**
 * If we're initializing any more than this number, we won't bother listing them
 * all.
 */
const MaxRepositoriesToList = 10

interface IInitializeLFSProps {
  /** The repositories in which LFS needs to be initialized. */
  readonly repositories: ReadonlyArray<Repository>

  /**
   * Event triggered when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissable prop.
   */
  readonly onDismissed: () => void

  /**
   * Called when the user chooses to initialize LFS in the repositories.
   */
  readonly onInitialize: (repositories: ReadonlyArray<Repository>) => void
}

export class InitializeLFS extends React.Component<IInitializeLFSProps, {}> {
  public render() {
    return (
      <ModalHost
        id="initialize-lfs"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onInitialize}
        backdropDismissable={false}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Flex className="dialog-header" style={dialogStyles.header}>
              <Typography.Title
                id={headingId}
                level={4}
                style={dialogStyles.heading}
              >
                初始化 Git LFS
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
            <Form layout="vertical" onFinish={() => submit()}>
              <Flex
                className="dialog-content"
                vertical
                style={dialogStyles.body}
              >
                {this.renderRepositories()}
              </Flex>

              <Flex className="dialog-footer" style={dialogStyles.footer}>
                <Button onClick={dismiss}>暂不初始化</Button>
                <Button type="primary" htmlType="submit">
                  初始化 Git LFS
                </Button>
              </Flex>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }

  private onInitialize = () => {
    this.props.onInitialize(this.props.repositories)
    this.props.onDismissed()
  }

  private renderRepositories() {
    const { repositories } = this.props
    const count = repositories.length
    return (
      <div className="lfs-initialization-summary">
        <p>
          {count === 1 ? '此仓库' : `这 ${count} 个仓库`}使用{' '}
          <Typography.Link href={LFSURL} onClick={openExternalLink}>
            Git LFS
          </Typography.Link>
          。提交更改前需要先初始化 Git LFS。是否立即初始化？
        </p>
        {count <= MaxRepositoriesToList && (
          <DialogPathList
            className="lfs-repository-list"
            items={repositories}
          />
        )}
      </div>
    )
  }
}
