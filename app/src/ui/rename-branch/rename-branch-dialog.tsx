import type { Branch } from '../../models/branch'
import { BranchNameForm, IBranchNameDialogProps } from '../lib/branch-name-form'

interface IRenameBranchProps extends IBranchNameDialogProps {
  readonly branch: Branch
}

/** Rename a local branch without changing its upstream. */
export function RenameBranch(props: IRenameBranchProps) {
  const { branch, dispatcher, repository, onDismissed } = props
  const rename = async (name: string) => {
    await dispatcher.renameBranch(repository, branch, name)
    onDismissed()
  }

  return (
    <BranchNameForm
      {...props}
      title={`重命名分支「${branch.name}」`}
      initialName={branch.name}
      okButtonText="重命名"
      onSubmit={rename}
    />
  )
}
