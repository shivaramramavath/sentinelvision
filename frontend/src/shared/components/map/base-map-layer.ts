import type { Map as MapLibreMap } from 'maplibre-gl';

export interface IMapLayer {
  render(map: MapLibreMap): void;
  dispose(): void;
  setVisible(visible: boolean): void;
}

export abstract class BaseMapLayer implements IMapLayer {
  protected map: MapLibreMap | null = null;
  protected visible = true;

  attach(map: MapLibreMap): void {
    this.map = map;
    this.render(map);
  }

  detach(): void {
    this.dispose();
    this.map = null;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (this.map) {
      this.onVisibilityChange(this.map, visible);
    }
  }

  protected onVisibilityChange(_map: MapLibreMap, _visible: boolean): void {
    // Subclasses toggle MapLibre layer visibility or marker DOM visibility.
  }

  abstract render(map: MapLibreMap): void;
  abstract dispose(): void;
}
