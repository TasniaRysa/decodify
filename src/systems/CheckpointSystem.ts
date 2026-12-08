/**
 * Pure checkpoint state tracker for a level run.
 * Restarting with R clears the checkpoint; dying respawns at the last active one.
 */

export interface Point2D {
  x: number;
  y: number;
}

export class CheckpointSystem {
  private activePoint: Point2D | null = null;
  private activeId: string | null = null;

  get hasCheckpoint(): boolean {
    return this.activePoint !== null;
  }

  get currentId(): string | null {
    return this.activeId;
  }

  activate(id: string, x: number, y: number): boolean {
    if (this.activeId === id) return false;
    this.activeId = id;
    this.activePoint = { x, y };
    return true;
  }

  getRespawnPoint(fallbackStart: Point2D): Point2D {
    return this.activePoint ? { ...this.activePoint } : { ...fallbackStart };
  }

  clear(): void {
    this.activePoint = null;
    this.activeId = null;
  }
}
