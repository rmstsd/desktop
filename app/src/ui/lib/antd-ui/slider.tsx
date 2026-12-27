import * as React from 'react'
import { Slider as AntSlider } from 'antd'
import type { ReactNode } from 'react'

export function SliderTrack({ children }: { children?: ReactNode; [key: string]: any }) {
  return <>{children}</>
}

export function SliderFill(props: Record<string, any>) {
  return null
}

export function SliderThumb(props: Record<string, any>) {
  return null
}

export function Slider(props: Record<string, any>) {
  const { maxValue, minValue, value, step, onChange, children, ...rest } = props
  return (
    <AntSlider
      {...rest}
      min={minValue}
      max={maxValue}
      value={value}
      step={step}
      onChange={onChange}
      tooltip={{ open: false }}
    />
  )
}

Slider.Track = SliderTrack
Slider.Fill = SliderFill
Slider.Thumb = SliderThumb
