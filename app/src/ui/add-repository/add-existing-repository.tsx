import * as React from 'react'
import * as Path from 'path'
import { Button, Flex, Form, Input, Spin, Typography } from 'antd'
import untildify from 'untildify'

import {
  addSafeDirectory,
  getRepositoryType,
  type RepositoryType,
} from '../../lib/git'
import { formatPath } from '../../lib/path'
import { PopupType } from '../../models/popup'
import type { Dispatcher } from '../dispatcher'
import {
  desktopToken as token,
  dialogStyles,
  formStyles,
} from '../lib/antd-theme'
import { showEditMenu } from '../lib/edit-menu'
import { showOpenDialog } from '../main-process-proxy'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'
import { ModalHost } from '../window/modal-host'

interface IAddExistingRepositoryProps {
  readonly dispatcher: Dispatcher
  readonly onDismissed: () => void
  readonly path?: string
}

interface IPathForm {
  readonly path: string
}

function unquotePath(path: string) {
  return path.startsWith('"') && path.endsWith('"') ? path.slice(1, -1) : path
}

function resolvedPath(path: string) {
  return Path.resolve('/', untildify(unquotePath(path)))
}

export function AddExistingRepository({
  dispatcher,
  onDismissed,
  path: initialPath = '',
}: IAddExistingRepositoryProps) {
  const [form] = Form.useForm<IPathForm>()
  const [problem, setProblem] =
    React.useState<Exclude<RepositoryType, { kind: 'regular' }>>()
  const [trusting, setTrusting] = React.useState(false)

  const showFilePicker = async () => {
    const path = await showOpenDialog({
      properties: ['createDirectory', 'openDirectory'],
    })
    if (path !== null) {
      form.setFieldValue('path', path)
      setProblem(undefined)
    }
  }

  const checkRepository = async (path: string) => {
    const type = await getRepositoryType(unquotePath(path))
    // 检查期间用户可能已经输入或选择了另一个目录。
    if (form.getFieldValue('path') !== path) return false

    if (type.kind !== 'regular') {
      setProblem(type)
      form.focusField('path')
      return false
    }
    setProblem(undefined)
    return true
  }

  const addRepository = async ({ path }: IPathForm) => {
    if (!(await checkRepository(path))) return

    onDismissed()
    const repositories = await dispatcher.addRepositories([resolvedPath(path)])
    if (repositories.length > 0) {
      dispatcher.selectRepository(repositories[0])
      dispatcher.recordAddExistingRepository()
    }
  }

  const trustDirectory = async () => {
    if (problem?.kind !== 'unsafe' || trusting) return
    const path = form.getFieldValue('path')
    setTrusting(true)
    try {
      await addSafeDirectory(problem.path)
      await checkRepository(path)
    } catch (error) {
      dispatcher.postError(error)
    } finally {
      setTrusting(false)
    }
  }

  const createRepository = () => {
    const path = resolvedPath(form.getFieldValue('path'))
    onDismissed()
    dispatcher.showPopup({ type: PopupType.CreateRepository, path })
  }

  const renderPathError = () => {
    switch (problem?.kind) {
      case 'bare':
        return '此目录似乎是一个裸仓库。GitHub Desktop 暂不支持裸仓库。'
      case 'missing':
        return (
          <>
            此目录似乎不是 Git 仓库。要在此处
            <Button type="link" size="small" onClick={createRepository}>
              新建仓库
            </Button>
            吗？
          </>
        )
      case 'unsafe': {
        const path = unquotePath(form.getFieldValue('path'))
        const unsafePath = formatPath(problem.path)
        const samePath = unsafePath === formatPath(path)
        return (
          <>
            此 Git 仓库
            {!samePath && (
              <>
                （<em>{unsafePath}</em>）
              </>
            )}
            似乎属于这台计算机上的其他用户。添加不受信任的仓库可能会自动执行其中的文件。
            如果你信任该目录的所有者，可以
            <Button type="link" size="small" onClick={trustDirectory}>
              将此目录添加到例外列表
            </Button>
            后继续。
          </>
        )
      }
    }
  }

  return (
    <ModalHost
      className="add-existing-repository-dialog"
      id="add-existing-repository"
      onDismissed={onDismissed}
    >
      {({ headingId, dismiss }) => (
        <>
          <Flex className="dialog-header" style={dialogStyles.header}>
            <Typography.Title
              id={headingId}
              level={4}
              style={dialogStyles.heading}
            >
              添加本地仓库
            </Typography.Title>
            {trusting && <Spin size="small" />}
            <Button
              type="text"
              size="small"
              className="close"
              onClick={dismiss}
            >
              <span className="sr-only">关闭</span>
              <Octicon symbol={closeIcon} />
            </Button>
          </Flex>
          <Form
            className="add-repository-form"
            form={form}
            layout="vertical"
            initialValues={{ path: initialPath }}
            onValuesChange={() => setProblem(undefined)}
            onFinish={addRepository}
            onFinishFailed={() => form.focusField('path')}
            onReset={dismiss}
          >
            <Flex className="dialog-content" vertical style={dialogStyles.body}>
              <Form.Item
                label="本地路径"
                htmlFor="add-existing-repository-path"
                style={formStyles.item}
                validateStatus={problem ? 'error' : undefined}
                help={renderPathError()}
              >
                <Flex
                  className="add-repository-path-picker"
                  align="center"
                  gap={token.marginXS}
                >
                  <Form.Item
                    name="path"
                    noStyle
                    getValueProps={path => ({ value: formatPath(path ?? '') })}
                    rules={[
                      {
                        required: true,
                        transform: unquotePath,
                        message: '请输入或选择仓库路径。',
                      },
                    ]}
                  >
                    <Input
                      id="add-existing-repository-path"
                      placeholder="仓库路径"
                      style={{ flex: 1, minWidth: 0 }}
                      spellCheck={false}
                      onContextMenu={showEditMenu}
                    />
                  </Form.Item>
                  <Button onClick={showFilePicker}>选择</Button>
                </Flex>
              </Form.Item>
            </Flex>
            <Flex className="dialog-footer" style={dialogStyles.footer}>
              <Button htmlType="reset">取消</Button>
              <Button type="primary" htmlType="submit">
                添加仓库
              </Button>
            </Flex>
          </Form>
        </>
      )}
    </ModalHost>
  )
}
