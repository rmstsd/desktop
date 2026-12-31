import { Tooltip, Typography } from 'antd'

import { openExternalLink } from './open-external-link'

import * as React from 'react'
import classNames from 'classnames'

import { Repository } from '../../models/repository'
import { Tokenizer, TokenType, TokenResult } from '../../lib/text-token-parser'
import { assertNever } from '../../lib/fatal-error'
import memoizeOne from 'memoize-one'

interface IRichTextProps {
  readonly className?: string

  /**
   * The raw text to inspect for things to highlight or an array
   * of tokens already compiled by the `Tokenizer` class in
   * `text-token-parser.ts`. If a string is provided the component
   * will call upon the Tokenizer to produce a list of tokens.
   */
  readonly text: string | ReadonlyArray<TokenResult>

  /** Should URLs be rendered as clickable links. Default true. */
  readonly renderUrlsAsLinks?: boolean

  /**
   * The repository to use as the source for URLs for the rich text.
   *
   * GitHub repositories allow issue and username references to become links.
   */
  readonly repository?: Repository
}

function getElements(
  repository: Repository | undefined,
  renderUrlsAsLinks: boolean | undefined,
  text: string | ReadonlyArray<TokenResult>
) {
  const tokens =
    typeof text === 'string' ? new Tokenizer(repository).tokenize(text) : text

  return tokens.map((token, index) => {
    switch (token.kind) {
      case TokenType.Link:
        if (renderUrlsAsLinks !== false) {
          const title = token.text !== token.url ? token.url : undefined
          return (
            <Tooltip key={index} title={title} mouseEnterDelay={0.4}>
              <Typography.Link href={token.url} onClick={openExternalLink}>
                {token.text}
              </Typography.Link>
            </Tooltip>
          )
        } else {
          return <span key={index}>{token.text}</span>
        }
      case TokenType.Text:
        return <span key={index}>{token.text}</span>
      default:
        return assertNever(token, `Unknown token type: ${token}`)
    }
  })
}

interface IRichTextState {
  readonly overflowed: boolean
}

/**
 * Renders URLs, usernames and issue references as links.
 */
export class RichText extends React.Component<IRichTextProps, IRichTextState> {
  private getElements = memoizeOne(getElements)
  private getTitle = memoizeOne((text: string | ReadonlyArray<TokenResult>) =>
    typeof text === 'string' ? text : text.map(x => x.text).join('')
  )
  private container: HTMLDivElement | null = null
  private readonly resizeObserver: ResizeObserver
  private resizeDebounceId: number | null = null
  private lastKnownWidth: number | null = null

  public constructor(props: IRichTextProps) {
    super(props)
    this.state = { overflowed: false }
    this.resizeObserver = new ResizeObserver(entries => {
      const newWidth = entries[0].contentRect.width

      if (this.lastKnownWidth !== newWidth) {
        this.lastKnownWidth = newWidth

        if (this.resizeDebounceId !== null) {
          cancelAnimationFrame(this.resizeDebounceId)
          this.resizeDebounceId = null
        }
        this.resizeDebounceId = requestAnimationFrame(this.onResized)
      }
    })
  }

  private onContainerRef = (elem: HTMLDivElement | null) => {
    this.container = elem
    if (elem === null) {
      this.resizeObserver.disconnect()
      return
    }

    this.resizeObserver.observe(elem)
    this.onResized()
  }

  private onResized = () => {
    const elem = this.container
    const overflowed = !!elem && elem.scrollWidth > elem.clientWidth
    if (this.state.overflowed !== overflowed) this.setState({ overflowed })
  }

  public componentWillUnmount() {
    this.resizeObserver.disconnect()
    if (this.resizeDebounceId !== null)
      cancelAnimationFrame(this.resizeDebounceId)
  }

  public render() {
    const { repository, renderUrlsAsLinks, text } = this.props

    // If we've been given an empty string then return null so that we don't end
    // up introducing an extra empty <span>.
    if (text.length === 0) {
      return null
    }

    return (
      <Tooltip
        title={
          !this.state.overflowed ? null : (
            <div className="tooltip-content">{this.getTitle(text)}</div>
          )
        }
        mouseEnterDelay={0.4}
      >
        <div
          role="presentation"
          tabIndex={-1}
          className={classNames('rich-text-content', this.props.className)}
          ref={this.onContainerRef}
        >
          {this.getElements(repository, renderUrlsAsLinks, text)}
        </div>
      </Tooltip>
    )
  }
}
