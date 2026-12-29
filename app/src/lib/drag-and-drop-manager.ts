import { Disposable, Emitter } from 'event-kit'
import {
  DragData,
  DragType,
  DropTarget,
  DropTargetSelector,
} from '../models/drag-drop'

/**
 * The drag and drop manager is implemented to manage drag and drop events
 * that we want to track app wide without updating the enter app state.
 *
 * This was specifically implemented due to reduced performance during drag and
 * drop when updating app state variables to track drag element changes during a
 * drag event.
 */
export class DragAndDropManager {
  private _isDragInProgress: boolean = false
  private _dragData: DragData | null = null
  private _dropTarget: DropTarget | null = null

  protected readonly emitter = new Emitter()

  public get isDragInProgress(): boolean {
    return this._isDragInProgress
  }

  public emitEnterDropTarget(target: DropTarget) {
    this._dropTarget = target
    this.emitter.emit('drop-target-changed')
  }

  public emitLeaveDropTarget() {
    if (this._dropTarget !== null) {
      this._dropTarget = null
      this.emitter.emit('drop-target-changed')
    }
  }

  /** The preview can mount after the pointer has already entered a target. */
  public get dropTarget(): DropTarget | null {
    return this._dropTarget
  }

  public onDropTargetChanged(fn: () => void): Disposable {
    return this.emitter.on('drop-target-changed', fn)
  }

  public onDragStarted(fn: () => void): Disposable {
    return this.emitter.on('drag-started', fn)
  }

  public onDragEnded(
    fn: (dropTargetSelector: DropTargetSelector | undefined) => void
  ): Disposable {
    return this.emitter.on('drag-ended', fn)
  }

  public dragStarted(): void {
    this._isDragInProgress = true
    this.emitter.emit('drag-started', {})
  }

  public dragEnded(dropTargetSelector: DropTargetSelector | undefined) {
    this._isDragInProgress = false
    this._dragData = null
    this.emitLeaveDropTarget()
    this.emitter.emit('drag-ended', dropTargetSelector)
  }

  public emitEnterDragZone(dropZoneDescription: string) {
    this.emitter.emit('enter-drop-zone', dropZoneDescription)
  }

  public onEnterDragZone(
    fn: (dropZoneDescription: string) => void
  ): Disposable {
    return this.emitter.on('enter-drop-zone', fn)
  }

  public setDragData(dragData: DragData | null): void {
    this._dragData = dragData
  }

  public get dragData(): DragData | null {
    return this._dragData
  }

  public isDragOfTypeInProgress(type: DragType) {
    return this._isDragInProgress && this.isDragOfType(type)
  }

  public isDragOfType(type: DragType) {
    return this._dragData !== null && this._dragData.type === type
  }
}

export const dragAndDropManager = new DragAndDropManager()
