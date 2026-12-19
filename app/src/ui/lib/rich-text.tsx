import * as React from 'react'

import { LinkButton } from './link-button'
import { Repository } from '../../models/repository'
import { Tokenizer, TokenType, TokenResult } from '../../lib/text-token-parser'
import { assertNever } from '../../lib/fatal-error'
import memoizeOne from 'memoize-one'
import { createObservableRef } from './observable-ref'
import { Tooltip } from './tooltip'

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
            <LinkButton key={index} uri={token.url} title={title}>
              {token.text}
            </LinkButton>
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
  private containerRef = createObservableRef<HTMLDivElement>()
  private readonly resizeObserver: ResizeObserver
  private resizeDebounceId: number | null = null
  private lastKnownWidth: number | null = null

  public constructor(props: IRichTextProps) {
    super(props)
    this.state = { overflowed: false }
    this.containerRef.subscribe(this.onContainerRef)
    this.resizeObserver = new ResizeObserver(entries => {
      const newWidth = entries[0].contentRect.width

      if (this.lastKnownWidth !== newWidth) {
        this.lastKnownWidth = newWidth

        if (this.resizeDebounceId !== null) {
          cancelAnimationFrame(this.resizeDebounceId)
          this.resizeDebounceId = null
        }
        this.resizeDebounceId = requestAnimationFrame(_ => this.onResized())
      }
    })
  }

  private onContainerRef = (elem: HTMLDivElement | null) => {
    if (elem === null) {
      this.resizeObserver.disconnect()
      return
    }

    this.resizeObserver.observe(elem)
    this.onResized(elem)
  }

  private onResized = (elem?: HTMLDivElement) => {
    elem = elem ?? this.containerRef.current ?? undefined
    if (elem && elem.scrollWidth > elem.clientWidth) {
      this.setState({ overflowed: true })
    } else {
      this.setState({ overflowed: false })
    }
  }

  public render() {
    const { repository, renderUrlsAsLinks, text } = this.props

    // If we've been given an empty string then return null so that we don't end
    // up introducing an extra empty <span>.
    if (text.length === 0) {
      return null
    }

    return (
      <div ref={this.containerRef} className={this.props.className}>
        {this.state.overflowed && (
          <Tooltip target={this.containerRef}>{this.getTitle(text)}</Tooltip>
        )}
        {this.getElements(repository, renderUrlsAsLinks, text)}
      </div>
    )
  }
}
