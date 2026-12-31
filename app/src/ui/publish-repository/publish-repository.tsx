import { Checkbox, Flex, Form, Input, Select } from 'antd'
import { dialogStyles, formStyles } from '../lib/antd-theme'
import { showEditMenu } from '../lib/edit-menu'

import * as React from 'react'
import { Account } from '../../models/account'
import { API, IAPIOrganization } from '../../lib/api'

import { merge } from '../../lib/merge'
import { caseInsensitiveCompare } from '../../lib/compare'
import { sanitizedRepositoryName } from '../add-repository/sanitized-repository-name'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { RepositoryPublicationSettings } from '../../models/publish-settings'
import { AccountPicker } from '../account-picker'

interface IPublishRepositoryProps {
  /**
   * The account to publish with, or null when the user still has to choose
   * one.
   */
  readonly account: Account | null

  /** The available accounts that the user is able to use when publishing */
  readonly accounts: ReadonlyArray<Account>

  readonly onSelectedAccountChanged: (account: Account) => void

  /** The settings to use when publishing the repository. */
  readonly settings: RepositoryPublicationSettings

  /** The function called when any of the publish settings are changed. */
  readonly onSettingsChanged: (settings: RepositoryPublicationSettings) => void
}

interface IPublishRepositoryState {
  readonly orgs: ReadonlyArray<IAPIOrganization>
}

/** The Publish Repository component. */
export class PublishRepository extends React.Component<
  IPublishRepositoryProps,
  IPublishRepositoryState
> {
  /** The repository name entered by the user. It has not yet been sanitized. */
  private name: string

  public constructor(props: IPublishRepositoryProps) {
    super(props)

    this.state = { orgs: [] }
    this.name = props.settings.name
  }

  public async componentWillMount() {
    this.fetchOrgs(this.props.account)
  }

  public componentWillReceiveProps(nextProps: IPublishRepositoryProps) {
    if (this.props.account !== nextProps.account) {
      this.setState({ orgs: [] })
      this.fetchOrgs(nextProps.account)
    }
  }

  private async fetchOrgs(account: Account | null) {
    if (account === null) {
      return
    }
    const api = API.fromAccount(account)
    const apiOrgs = await api.fetchOrgs()

    // Ignore organizations for an account that's no longer selected.
    if (this.props.account !== account) {
      return
    }

    const orgs = [...apiOrgs]
    orgs.sort((a, b) => caseInsensitiveCompare(a.login, b.login))
    this.setState({ orgs })
  }

  private updateSettings<K extends keyof RepositoryPublicationSettings>(
    subset: Pick<RepositoryPublicationSettings, K>
  ) {
    const existingSettings = this.props.settings
    const newSettings = merge(existingSettings, subset)
    this.props.onSettingsChanged(newSettings)
  }

  private onNameChange = (name: string) => {
    this.name = name

    name = sanitizedRepositoryName(name)
    this.updateSettings({ name })
  }

  private onDescriptionChange = (description: string) => {
    this.updateSettings({ description })
  }

  private onPrivateChange = (checked: boolean) => {
    this.updateSettings({ private: checked })
  }

  private onOrgChange = (id: number) => {
    const org = this.state.orgs.find(org => org.id === id) ?? null
    this.updateSettings({ org })
  }

  private renderOrgs(): React.JSX.Element | null {
    if (this.state.orgs.length === 0) {
      return null
    }

    const options = [
      { value: -1, label: '无' },
      ...this.state.orgs.map(org => ({ value: org.id, label: org.login })),
    ]
    return (
      <Form.Item
        layout="vertical"
        htmlFor="org-select"
        label="组织"
        style={formStyles.item}
      >
        <Select
          className="select-component"
          size="small"
          style={{ minWidth: '10em' }}
          value={this.props.settings.org?.id ?? -1}
          onChange={this.onOrgChange}
          options={options}
          id="org-select"
        />
      </Form.Item>
    )
  }

  public render() {
    return (
      <Flex className="dialog-content" vertical style={dialogStyles.body}>
        <div className="row-component publish-repository-account">
          <AccountPicker
            accounts={this.props.accounts}
            openButtonClassName="dialog-preferred-focus"
            selectedAccount={this.props.account}
            onSelectedAccountChanged={this.props.onSelectedAccountChanged}
            groupByHost
          />
        </div>

        <div className="row-component publish-repository-name">
          <Form.Item
            layout="vertical"
            label="名称"
            htmlFor="publish-repository-name"
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.name}
              onChange={event => this.onNameChange(event.currentTarget.value)}
              id="publish-repository-name"
            />
          </Form.Item>
        </div>

        {this.renderSanitizedName()}

        <div className="row-component publish-repository-description">
          <Form.Item
            layout="vertical"
            label="描述"
            htmlFor="publish-repository-description"
            style={formStyles.item}
          >
            <Input
              spellCheck={false}
              onContextMenu={showEditMenu}
              value={this.props.settings.description}
              onChange={event =>
                this.onDescriptionChange(event.currentTarget.value)
              }
              id="publish-repository-description"
            />
          </Form.Item>
        </div>

        <div className="row-component publish-repository-visibility">
          <Checkbox
            className="checkbox-component"
            checked={this.props.settings.private}
            onChange={event => this.onPrivateChange(event.target.checked)}
          >
            设为私有仓库
          </Checkbox>
        </div>

        {this.renderOrgs()}
      </Flex>
    )
  }

  private renderSanitizedName() {
    const sanitizedName = this.props.settings.name
    if (this.name === sanitizedName) {
      return null
    }

    return (
      <div className="row-component warning-helper-text publish-repository-name-warning">
        <Octicon symbol={octicons.alert} />
        将以 {sanitizedName} 为名创建仓库
      </div>
    )
  }
}
