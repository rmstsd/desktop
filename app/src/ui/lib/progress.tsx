import { ProgressBar } from '@heroui/react/progress-bar'

/** Git reports a fraction from zero to one, or no value while preparing. */
interface IProgressProps {
  readonly value?: number
  readonly className?: string
}

export function Progress({ value, className }: IProgressProps) {
  return (
    <ProgressBar className={className} value={value} maxValue={1} isIndeterminate={value == null}>
      <ProgressBar.Track>
        <ProgressBar.Fill />
      </ProgressBar.Track>
    </ProgressBar>
  )
}
