import { Chip } from "@heroui/react/chip"
import { Branch, BranchType } from '../../models/branch'

import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'


export function renderBranchHasRemoteWarning(branch: Branch) {
  if (branch.upstream != null) {
    return (
      <div className="row-component warning-helper-text">
        <Octicon symbol={octicons.alert} />
        <p>
          此分支正在跟踪 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{branch.upstream}</Chip>
          。重命名本地分支不会更改远程分支的名称。
        </p>
      </div>
    )
  } else {
    return null
  }
}

export function renderBranchNameExistsOnRemoteWarning(
  sanitizedName: string,
  branches: ReadonlyArray<Branch>
) {
  const alreadyExistsOnRemote =
    branches.findIndex(
      b => b.nameWithoutRemote === sanitizedName && b.type === BranchType.Remote
    ) > -1

  if (alreadyExistsOnRemote === false) {
    return null
  }

  return (
    <div className="row-component warning-helper-text">
      <Octicon symbol={octicons.alert} />
      <p>
        远程仓库中已存在名为 <Chip className="ref-component" size="sm" variant="soft" render={props=><em {...props}/>}>{sanitizedName}</Chip> 的分支。
      </p>
    </div>
  )
}
