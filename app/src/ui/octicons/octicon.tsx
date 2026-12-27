import * as React from 'react'
import { OcticonSymbol, OcticonSymbolVariant } from '.'
import classNames from 'classnames'
import { createObservableRef } from '../lib/observable-ref'
import { Tooltip } from '../lib/antd-ui/tooltip'

interface IOcticonProps {
  /**
   * An instance of an object conforming to the OcticonSymbol type. Supports
   * custom paths as well as those provided through the static properties of
   * the OcticonSymbol class.
   */
  readonly symbol: OcticonSymbol

  /**
   * An optional classname that will be appended to the default
   * class name 'octicon'
   */
  readonly className?: string

  /**
   * An optional string to use as a tooltip and aria-label for the icon
   */
  readonly title?: string

  readonly tooltipDirection?: 'top' | 'bottom' | 'left' | 'right'

  readonly height?: number
}

function isSingleVariant(
  symbol: OcticonSymbol
): symbol is OcticonSymbolVariant {
  return Array.isArray(symbol.p)
}

/** Choose the largest natural size up to the requested height, or the smallest available. */
function getIconVariant(
  symbol: OcticonSymbol,
  height = 16
): OcticonSymbolVariant | undefined {
  if (isSingleVariant(symbol)) {
    return symbol
  }

  const sizes = Object.keys(symbol).map(Number)
  const naturalHeight = sizes.reduce(
    (closest, size) => (size <= height ? size : closest),
    sizes[0]
  )
  const variant = symbol[naturalHeight]
  if (variant === undefined || height === naturalHeight) {
    return variant
  }

  return { p: variant.p, h: height, w: height * (variant.w / naturalHeight) }
}

/**
 * A React component for displaying octicon symbols in SVG format.
 *
 * Note that the aspect ratios of the octicons will always be preserved
 * which is why the width and height properties specify the maximum and
 * not the minimum size.
 *
 * Usage: `<Octicon symbol={octicons.markGithub} />`
 */
export class Octicon extends React.Component<IOcticonProps, {}> {
  private svgRef = createObservableRef<SVGSVGElement>()

  public render() {
    const icon = getIconVariant(this.props.symbol, this.props.height)
    if (icon === undefined) {
      return null
    }

    const { p: paths, h: height, w: width } = icon
    const { title, tooltipDirection } = this.props
    const viewBox = `0 0 ${width} ${height}`
    const className = classNames('octicon', this.props.className)

    // Hide the octicon from screen readers when it's only being used
    // as a visual without any attached meaning applicable to users
    // consuming the app through an accessibility interface.
    const ariaHidden = title === undefined ? 'true' : undefined

    // Octicons are typically very small so having an explicit direction makes
    // more sense
    const direction = tooltipDirection ?? 'top'

    const svg = (
      <svg
        aria-hidden={ariaHidden}
        aria-label={title}
        className={className}
        version="1.1"
        viewBox={viewBox}
        ref={this.svgRef}
        tabIndex={-1}
        height={height}
        width={width}
      >
        {paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </svg>
    )
    return title === undefined ? (
      svg
    ) : (
      <Tooltip delay={400}>
        <Tooltip.Trigger
          role="presentation"
          tabIndex={-1}
          className="icon-tooltip"
        >
          {svg}
        </Tooltip.Trigger>
        <Tooltip.Content placement={direction}>{title}</Tooltip.Content>
      </Tooltip>
    )
  }
}

/**
 * Create an Octicon element for the DOM, wrapped in a div element.
 *
 * @param symbol    OcticonSymbol to render in the element.
 * @param className Optional class to add to the wrapper element.
 * @param id        Optional identifier to set to the wrapper element.
 */
export function createOcticonElement(
  symbol: OcticonSymbol,
  className?: string,
  id?: string
) {
  const wrapper = document.createElement('div')
  wrapper.id = id ?? ''
  if (className !== undefined) {
    wrapper.classList.add(className)
  }
  const icon = getIconVariant(symbol)
  if (icon === undefined) {
    return wrapper
  }

  // Callers need a complete, detached element without a live React root.
  const namespace = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(namespace, 'svg')
  svg.classList.add('octicon')
  svg.setAttribute('version', '1.1')
  svg.setAttribute('viewBox', `0 0 ${icon.w} ${icon.h}`)
  svg.setAttribute('width', String(icon.w))
  svg.setAttribute('height', String(icon.h))
  svg.tabIndex = -1
  for (const d of icon.p) {
    const path = document.createElementNS(namespace, 'path')
    path.setAttribute('d', d)
    svg.appendChild(path)
  }
  wrapper.appendChild(svg)
  return wrapper
}
