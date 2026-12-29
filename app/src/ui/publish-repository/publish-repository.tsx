import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { ListBox } from '../lib/antd-ui/list-box'
import { Select } from '../lib/antd-ui/select'
import { Label } from '../lib/antd-ui/label'
import { Checkbox } from '../lib/antd-ui/checkbox'
import { Modal } from '../lib/antd-ui/modal'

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

  private onOrgChange = (value: string) => {
    const { settings } = this.props

    const index = parseInt(value, 10)
    let newSettings: RepositoryPublicationSettings
    if (index < 0 || isNaN(index)) {
      newSettings = { ...settings, org: null }
    } else {
      const org = this.state.orgs[index]
      newSettings = { ...settings, org }
    }

    this.props.onSettingsChanged(newSettings)
  }

  private renderOrgs(): React.JSX.Element | null {
    if (this.state.orgs.length === 0) {
      return null
    }

    const options = new Array<React.JSX.Element>()
    options.push(
      <ListBox.Item key={-1} id={String(-1)} textValue="无">
        无
        <ListBox.ItemIndicator />
      </ListBox.Item>
    )

    let selectedIndex = -1

    const selectedOrg = this.props.settings.org
    for (const [index, org] of this.state.orgs.entries()) {
      if (selectedOrg && selectedOrg.id === org.id) {
        selectedIndex = index
      }

      options.push(
        <ListBox.Item
          key={index}
          id={String(index)}
          textValue={String(org.login)}
        >
          {org.login}
          <ListBox.ItemIndicator />
        </ListBox.Item>
      )
    }

    return (
      <Select
        className="select-component"
        value={selectedIndex.toString() ?? null}
        onChange={key => {
          if (key !== null) {
            this.onOrgChange(String(key))
          }
        }}
      >
        <Label>组织</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>{options}</ListBox>
        </Select.Popover>
      </Select>
    )
  }

  public render() {
    return (
      <Modal.Body className="dialog-content">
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
          <TextField
            className="text-box-component"
            onChange={this.onNameChange}
            value={this.name}
          >
            <Label>名称</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
        </div>

        {this.renderSanitizedName()}

        <div className="row-component publish-repository-description">
          <TextField
            className="text-box-component"
            onChange={this.onDescriptionChange}
            value={this.props.settings.description}
          >
            <Label>描述</Label>
            <Input spellCheck={false} onContextMenu={showEditMenu} />
          </TextField>
        </div>

        <div className="row-component publish-repository-visibility">
          <Checkbox
            className="checkbox-component"
            isSelected={this.props.settings.private}
            onChange={this.onPrivateChange}
            onDoubleClick={event => event.stopPropagation()}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>设为私有仓库</Label>
            </Checkbox.Content>
          </Checkbox>
        </div>

        {this.renderOrgs()}
      </Modal.Body>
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
