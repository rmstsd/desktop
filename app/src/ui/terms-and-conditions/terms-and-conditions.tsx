import { ModalHost } from '../window/modal-host'
import { Form } from '../lib/antd-ui/form'
import { Fieldset } from '../lib/antd-ui/fieldset'
import { Octicon } from '../octicons'
import { x as closeIcon } from '../octicons/octicons.generated'

import { Link } from '../lib/antd-ui/link'
import { openExternalLink } from '../lib/open-external-link'
import { Modal } from '../lib/antd-ui/modal'
import { ButtonGroup } from '../lib/antd-ui/button-group'
import { Button } from '../lib/antd-ui/button'
import * as React from 'react'

interface ITermsAndConditionsProps {
  /** A function called when the dialog is dismissed. */
  readonly onDismissed: () => void
}

const contact = 'https://github.com/contact'
const logos = 'https://github.com/logos'
const privacyStatement =
  'https://help.github.com/articles/github-privacy-statement/'
const license = 'https://creativecommons.org/licenses/by/4.0/'

export class TermsAndConditions extends React.Component<
  ITermsAndConditionsProps,
  {}
> {
  public render() {
    return (
      <ModalHost
        id="terms-and-conditions"
        onDismissed={this.props.onDismissed}
        onSubmit={this.props.onDismissed}
      >
        {({ headingId, dismiss, submit }) => (
          <>
            <Modal.Header className="dialog-header">
              <Modal.Heading level={1} id={headingId}>
                GitHub 开源应用程序条款与条件
              </Modal.Heading>
              <Button
                variant="ghost"
                size="sm"
                className="close"
                onPress={dismiss}
              >
                <span className="sr-only">关闭</span>
                <Octicon symbol={closeIcon} />
              </Button>
            </Modal.Header>
            <Form onSubmit={submit} onReset={dismiss}>
              <Fieldset>
                <Modal.Body className="dialog-content">
                  <p>
                    本《GitHub
                    开源应用程序条款与条件》（以下简称“应用程序条款”）是你（以个人身份或代表某个实体）与
                    GitHub, Inc. 就你使用 GitHub 应用程序（例如 GitHub
                    Desktop）及相关文档（以下简称“软件”）所订立的法律协议。本应用程序条款适用于软件的可执行代码版本。软件源代码另行提供，并依据开源软件许可协议免费授权。如果你不同意本应用程序条款中的任何内容，请勿下载、安装、使用或复制本软件。
                  </p>

                  <h2>连接到 GitHub</h2>

                  <p>
                    如果你将软件配置为连接 GitHub.com
                    网站上的一个或多个账户，或连接某个 GitHub Enterprise Server
                    实例，你对软件的使用还须遵守适用于你的 GitHub.com
                    网站服务条款，和/或适用于该 GitHub Enterprise
                    实例的许可协议（以下简称“GitHub 条款”）。
                  </p>

                  <p>
                    任何违反适用 GitHub
                    条款的软件使用行为，也违反本应用程序条款。
                  </p>

                  <h2>开源许可与声明</h2>

                  <p>
                    本软件所依据的开源许可证收录在软件随附的《开源声明》文档中。该文档还包含所有适用开源许可证的副本。
                  </p>

                  <p>
                    如果适用于开源组件的许可证要求 GitHub
                    提供与本软件相关的源代码，GitHub
                    特此作出该项提供承诺。你可以通过以下方式联系 GitHub
                    行使此权利：{' '}
                    <Link
                      href={contact}
                      className="link-button-component"
                      onClick={openExternalLink}
                    >
                      联系我们
                    </Link>
                    。
                  </p>

                  <p>
                    除非你与 GitHub 另有书面约定，你与 GitHub
                    之间的协议至少包含本应用程序条款。软件源代码所适用的开源许可证构成单独的书面协议。在开源许可证明确取代本应用程序条款的有限范围内，你与
                    GitHub
                    就使用本软件或其中特定组件所达成的协议以该开源许可证为准。
                  </p>

                  <h2>GitHub 标志</h2>

                  <p>
                    软件随附的许可不包含 GitHub
                    商标（包括软件标志设计）的使用权。GitHub
                    保留其所有商标的商标权及相关版权。GitHub
                    标志包括例如文件名中带有“logo”、存放在“logos”文件夹中的各种风格化设计。
                  </p>

                  <p>
                    GitHub、GitHub Desktop、GitHub for Mac、GitHub for
                    Windows、Atom、Octocat 以及相关 GitHub
                    标志和/或风格化名称均为 GitHub 的商标。除
                    GitHub《标志与使用政策》允许的情形外，未经 GitHub
                    事先书面许可，你不得以任何方式展示或使用这些商标：{' '}
                    <Link
                      href={logos}
                      className="link-button-component"
                      onClick={openExternalLink}
                    >
                      查看标志政策
                    </Link>
                    。
                  </p>

                  <h2>隐私</h2>

                  <p>
                    本软件可能会收集个人信息。你可以在设置面板中控制软件收集哪些信息。如果软件代表
                    GitHub 收集个人信息，GitHub 将依据
                    <Link
                      href={privacyStatement}
                      className="link-button-component"
                      onClick={openExternalLink}
                    >
                      GitHub 隐私声明
                    </Link>
                    处理这些信息。
                  </p>

                  <h2>附加服务</h2>

                  <h3>自动更新服务</h3>

                  <p>
                    本软件可能包含自动更新服务（以下简称“服务”）。如果你选择使用该服务，或下载了会自动启用该服务的软件，则有新版本可用时，GitHub
                    将自动更新软件。
                  </p>

                  <h3>免责声明与责任限制</h3>

                  <p>
                    本服务按“现状”提供，不作任何明示或默示的保证。你须自行承担使用本服务的风险。GitHub
                    不保证：(i) 服务符合你的特定要求；(ii)
                    服务与任何特定平台完全兼容；(iii)
                    服务不会中断、能够及时提供、安全或没有错误；(iv)
                    使用服务所得结果准确或可靠；(v)
                    你通过服务购买或取得的任何产品、服务、信息或其他材料的质量符合你的预期；或
                    (vi) 服务中的任何错误都会得到修正。
                  </p>

                  <p>
                    你明确理解并同意，对于任何与本服务相关的直接、间接、附带、特殊、后果性或惩罚性损害，GitHub
                    均不承担责任，包括但不限于利润、商誉、使用、数据或其他无形损失（即使
                    GitHub 已被告知可能发生此类损害）。例如：(i)
                    使用或无法使用本服务；(ii)
                    因通过本服务购买或取得的商品、数据、信息或服务，或通过本服务收到的消息、进行的交易而产生的替代商品和服务采购成本；(iii)
                    未经授权访问或篡改你的传输内容或数据；(iv)
                    任何第三方在本服务上的言论或行为；或 (v)
                    任何其他与本服务相关的事项。
                  </p>

                  <p>
                    GitHub
                    保留随时临时或永久修改或停止服务（或其任何部分）的权利，无论是否事先通知。对于服务价格变更、暂停或终止，GitHub
                    不对你或任何第三方承担责任。
                  </p>

                  <h2>其他条款</h2>

                  <ol>
                    <li>
                      不弃权。GitHub
                      未行使或执行本应用程序条款中的任何权利或条款，不构成对该权利或条款的放弃。
                    </li>

                    <li>
                      完整协议。本应用程序条款及任何适用的隐私声明构成你与
                      GitHub 之间的完整协议，并约束你对软件的使用，同时取代你与
                      GitHub
                      之间此前的任何协议（包括但不限于先前版本的应用程序条款）。
                    </li>

                    <li>
                      适用法律。你同意本应用程序条款及你对软件的使用受加利福尼亚州法律管辖。与软件有关的任何争议，必须提交至位于加利福尼亚州旧金山或附近且具有管辖权的法院。
                    </li>

                    <li>
                      第三方软件包。本软件支持第三方“软件包”，这些软件包可能会修改、添加、删除或更改软件功能。此类软件包不受本应用程序条款约束，可能附有各自的许可证，用于规范你对相应软件包的使用。
                    </li>

                    <li>
                      不得修改；完整协议。本应用程序条款仅可通过 GitHub
                      授权代表签署的书面修订文件，或 GitHub
                      发布的修订版本进行修改。本应用程序条款、任何适用的开源许可与声明以及
                      GitHub 隐私声明，共同构成你与 GitHub
                      之间协议的完整且排他性陈述。本应用程序条款取代你与 GitHub
                      就本条款主题事项达成的任何提议、先前的口头或书面协议以及其他通信。
                    </li>

                    <li>
                      GitHub 政策许可。本应用程序条款依据{' '}
                      <Link
                        href={license}
                        className="link-button-component"
                        onClick={openExternalLink}
                      >
                        知识共享署名许可协议
                      </Link>
                      授权。你可以依照知识共享许可协议的条款自由使用。
                    </li>

                    <li>
                      联系我们。关于本应用程序条款的任何问题，请发送邮件至{' '}
                      <Link
                        href={contact}
                        className="link-button-component"
                        onClick={openExternalLink}
                      >
                        support@github.com
                      </Link>
                      。
                    </li>
                  </ol>
                </Modal.Body>

                <Modal.Footer className="dialog-footer">
                  <ButtonGroup className="button-group">
                    <Button
                      variant="primary"
                      className="button-component"
                      type="submit"
                    >
                      关闭
                    </Button>
                  </ButtonGroup>
                </Modal.Footer>
              </Fieldset>
            </Form>
          </>
        )}
      </ModalHost>
    )
  }
}
