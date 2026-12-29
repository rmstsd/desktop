import { mergeRefs } from '../lib/merge-utils'
import { Tooltip } from '../lib/antd-ui/tooltip'
import { whenClipped } from '../lib/when-clipped'
import * as React from 'react'
import { IAutocompletionProvider } from './index'
import { IssuesStore, IIssueHit } from '../../lib/stores/issues-store'
import { Dispatcher } from '../dispatcher'
import { GitHubRepository } from '../../models/github-repository'
import { Repository } from '../../models/repository'
import { ThrottledScheduler } from '../lib/throttled-scheduler'

/** The interval we should use to throttle the issues update. */
const UpdateIssuesThrottleInterval = 1000 * 60

/** The autocompletion provider for issues in a GitHub repository. */
export class IssuesAutocompletionProvider
  implements IAutocompletionProvider<IIssueHit>
{
  public readonly kind = 'issue'

  private readonly issuesStore: IssuesStore
  private readonly repository: GitHubRepository
  private readonly dispatcher: Dispatcher

  /**
   * The scheduler used to throttle calls to update the issues for
   * autocompletion.
   */
  private readonly updateIssuesScheduler = new ThrottledScheduler(
    UpdateIssuesThrottleInterval
  )

  public constructor(
    issuesStore: IssuesStore,
    repository: GitHubRepository,
    dispatcher: Dispatcher,
    private readonly localRepository: Repository
  ) {
    this.issuesStore = issuesStore
    this.repository = repository
    this.dispatcher = dispatcher
  }

  public getRegExp(): RegExp {
    return /(?:^|\n| )(?:#)([a-z\d\\+-][a-z\d_]*)?/g
  }

  public getAutocompletionItems(
    text: string
  ): Promise<ReadonlyArray<IIssueHit>> {
    this.updateIssuesScheduler.queue(() => {
      this.dispatcher.refreshIssues(this.localRepository)
    })

    return this.issuesStore.getIssuesMatching(this.repository, text)
  }

  public renderItem(item: IIssueHit, selected: boolean): React.JSX.Element {
    // Keyboard users never focus the list itself, they move the selection with
    // the arrow keys while focus stays in the input, so the selected item is
    // what stands in for focus here. There's no pointer to anchor to in that
    // case, hence positioning the tooltip relative to the title instead.
    return <IssueSuggestion key={item.number} item={item} selected={selected} />
  }

  public getItemAriaLabel(item: IIssueHit): string {
    return `#${item.number} ${item.title}`
  }

  public getCompletionText(item: IIssueHit): string {
    return `#${item.number}`
  }
}

function IssueSuggestion({
  item,
  selected,
}: {
  item: IIssueHit
  selected: boolean
}) {
  const [hovered, setHovered] = React.useState(false)
  const title = React.useRef<HTMLDivElement>(null)
  const [isTitleClipped, setTitleClipped] = React.useState(false)
  React.useLayoutEffect(() => {
    const el = title.current
    setTitleClipped(!!el && el.scrollWidth > el.clientWidth)
  }, [item.title, selected])
  return (
    <div className="issue" key={item.number}>
      <span className="number">#{item.number}</span>&nbsp;
      <Tooltip
        delay={400}
        isDisabled={!item.title}
        isOpen={selected ? isTitleClipped : hovered}
        onOpenChange={setHovered}
      >
        <Tooltip.Trigger
          role="presentation"
          tabIndex={-1}
          render={props => (
            <div
              {...props}
              className="title issue-suggestion-title"
              ref={mergeRefs(props.ref, title)}
              onMouseEnter={whenClipped(props.onMouseEnter)}
              onPointerEnter={whenClipped(props.onPointerEnter)}
              onFocus={whenClipped(props.onFocus)}
            />
          )}
        >
          {item.title}
        </Tooltip.Trigger>
        <Tooltip.Content>
          <div className="tooltip-content">{item.title}</div>
        </Tooltip.Content>
      </Tooltip>
    </div>
  )
}
