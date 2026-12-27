import { showEditMenu } from '../lib/edit-menu'
import { TextField } from '../lib/antd-ui/textfield'
import { Input } from '../lib/antd-ui/input'
import { Button } from '../lib/antd-ui/button'
import { x as clearIcon } from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import * as React from 'react'

interface IDiffSearchInputProps {
  /**
   * Called when the user indicated that they either want to initiate a search
   * or want to advance to the next hit (typically done by hitting `Enter`).
   */
  readonly onSearch: (query: string, direction: 'next' | 'previous') => void

  /**
   * Called when the user indicates that they want to abort the search,
   * either by clicking outside of the component or by hitting `Escape`.
   */
  readonly onClose: () => void
}

interface IDiffSearchInputState {
  readonly value: string
}

export class DiffSearchInput extends React.Component<
  IDiffSearchInputProps,
  IDiffSearchInputState
> {
  public constructor(props: IDiffSearchInputProps) {
    super(props)
    this.state = { value: '' }
  }

  public render() {
    return (
      <div className="diff-search">
        <TextField
          className="text-box-component display-clear-button"
          onChange={this.onChange}
          autoFocus
          value={this.state.value}
        >
          <Input
            placeholder="搜索…"
            onBlur={this.onBlur}
            spellCheck={false}
            onKeyDown={this.onKeyDown}
            onContextMenu={showEditMenu}
          />
          {this.state.value && (
            <Button
              variant="ghost"
              size="sm"
              className="clear-button"
              onPress={event => {
                const input = event.target.parentElement?.querySelector('input')
                this.onChange('')
                input?.focus()
              }}
            >
              <span className="sr-only">清空</span>
              <Octicon symbol={clearIcon} />
            </Button>
          )}
        </TextField>
      </div>
    )
  }

  private onChange = (value: string) => {
    this.setState({ value })
  }

  private onBlur = () => {
    this.props.onClose()
  }

  private onKeyDown = (evt: React.KeyboardEvent<HTMLInputElement>) => {
    if (evt.key === 'Escape' && !evt.defaultPrevented) {
      evt.preventDefault()
      this.props.onClose()
    } else if (evt.key === 'Enter' && !evt.defaultPrevented) {
      evt.preventDefault()
      this.props.onSearch(this.state.value, evt.shiftKey ? 'previous' : 'next')
    }
  }
}
