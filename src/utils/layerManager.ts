import { Group } from '@/types/webgl';

export class LayerManager {
  private activeLayers: Set<number> = new Set();
  private nextLayerId: number = 0;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.activeLayers.clear();
    this.nextLayerId = 0;
  }

  public initializeLayers(layerCount: number): void {
    this.activeLayers.clear();
    for (let i = 0; i < layerCount; i++) {
      this.activeLayers.add(i);
    }
    this.nextLayerId = layerCount;
  }

  public getActiveLayersCount(): number {
    return this.activeLayers.size;
  }

  public getTotalActiveGroups(groups: Group[]): number {
    return groups.length;
  }
}
