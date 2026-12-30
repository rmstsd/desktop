import { Typography } from 'antd'
import * as React from 'react'
import { getHTMLURL } from '../../lib/api'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface IEnterpriseServerConfirmationProps {
  readonly endpoint: string
}

export const enterpriseServerConfirmationDescriptionId =
  'enterprise-server-confirmation-description'

/** Explains the destination of an Enterprise sign-in requested by Git. */
export class EnterpriseServerConfirmation extends React.Component<IEnterpriseServerConfirmationProps> {
  public render() {
    return (
      <div
        id={enterpriseServerConfirmationDescriptionId}
        className="enterprise-server-confirmation"
      >
        <p>Git 请求登录以下服务器。</p>
        <p>
          <Typography.Text code={true}>
            {getHTMLURL(this.props.endpoint)}
          </Typography.Text>
        </p>
        <div className="enterprise-server-warning">
          <Octicon symbol={octicons.alert} />
          <p>
            <strong>请仅在你认识并信任此服务器时继续。</strong>
            请核对浏览器中显示的地址是否与上方一致。如果不一致，请取消登录并联系仓库管理员。
          </p>
        </div>
      </div>
    )
  }
}
