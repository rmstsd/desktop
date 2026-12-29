import { Slider } from '../../lib/antd-ui/slider'
import { Label } from '../../lib/antd-ui/label'
import * as React from 'react'
import { ICommonImageDiffProperties } from './modified-image-diff'
import { ImageContainer } from './image-container'

interface IOnionSkinState {
  readonly crossfade: number
}

export class OnionSkin extends React.Component<
  ICommonImageDiffProperties,
  IOnionSkinState
> {
  public constructor(props: ICommonImageDiffProperties) {
    super(props)

    this.state = { crossfade: 1 }
  }

  public render() {
    const style: React.CSSProperties = {
      height: this.props.maxSize.height,
      width: this.props.maxSize.width,
    }

    const maxSize: React.CSSProperties = {
      maxHeight: this.props.maxSize.height,
      maxWidth: this.props.maxSize.width,
    }

    return (
      <div className="image-diff-onion-skin">
        <Slider
          style={{
            width: this.props.maxSize.width / 2,
          }}
          className="slider"
          maxValue={100}
          minValue={0}
          value={this.state.crossfade}
          step={0.1}
          onChange={this.onValueChange}
        >
          <Label className="sr-only">图像透明度</Label>
          <Slider.Track>
            <Slider.Fill />
            <Slider.Thumb />
          </Slider.Track>
        </Slider>
        <div
          className="sizing-container image-diff-viewport"
          ref={this.props.onContainerRef}
        >
          <div className="image-container image-diff-layers" style={style}>
            <div className="image-diff-previous" style={style}>
              <ImageContainer
                image={this.props.previous}
                onElementLoad={this.props.onPreviousImageLoad}
                style={maxSize}
              />
            </div>

            <div
              className="image-diff-current"
              style={{
                ...style,
                opacity: this.state.crossfade / 100.0,
              }}
            >
              <ImageContainer
                image={this.props.current}
                onElementLoad={this.props.onCurrentImageLoad}
                style={maxSize}
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  private onValueChange = (crossfade: number) => {
    this.setState({ crossfade })
  }
}
