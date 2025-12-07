import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  ChangeDetectorRef,
  HostListener
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { environment } from '../environments/environment';

declare global { interface Window { ymaps: any; } }

@Component({
  selector: 'app-map-switch',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './map-switch.component.html',
  styleUrls: ['./map-switch.component.css']
})
export class MapSwitchComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;

  private map: any = null;
  private placemarks: Record<'office' | 'workshop', { placemark: any; coords: [number, number]; address: string }> = {
    office: null as any,
    workshop: null as any
  };
  loading = true;
  error: string | null = null;
  active: 'office' | 'workshop' = 'workshop';

  private locations = {
    office: { title: 'Офис', address: 'г. Минск, ул. Сухаревская 16, оф. 4Б, пом 77' },
    workshop: { title: 'Мастерская', address: 'г. Червень, ул. Базовая 1А' }
  };

  private initialZoom = 18;

  private coords = {
    office: [53.885920, 27.438265] as [number, number],
    workshop: [53.698102, 28.433538] as [number, number]
  };

  private minZoom = 16;
  private maxZoom = 20;

  private pendingTimeout: any = null;

  // Grayscale helpers
  private tilesObserver: MutationObserver | null = null;
  private tilesFallbackInterval: any = null;

  // Custom popup state (Angular-driven)
  popupVisible = false;
  popupX = 0;
  popupY = 0;
  popupTitle = '';
  popupAddress = '';

  constructor(private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    this.loadYandexScript()
      .then(() => this.initMap())
      .catch(err => {
        console.error('Map load error:', err);
        setTimeout(() => {
          this.error = 'Не удалось загрузить карту';
          this.loading = false;
          this.cdr.detectChanges();
        }, 0);
      });
  }

  ngOnDestroy(): void {
    this.clearPending();
    this.disableGrayscaleTiles();
    try { this.map?.destroy(); this.map = null; } catch (e) {}
  }

  private clearPending() {
    try { if (this.pendingTimeout) { clearTimeout(this.pendingTimeout); this.pendingTimeout = null; } } catch {}
  }

  private loadYandexScript(): Promise<void> {
    return new Promise((resolve, reject) => {
      if ((window as any).ymaps) { resolve(); return; }
      const apiKey = environment.yandexApiKey || '';
      const src = `https://api-maps.yandex.ru/2.1/?lang=ru_RU&apikey=${apiKey}`;
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.defer = true;
      s.onload = () => (window as any).ymaps?.ready(() => resolve());
      s.onerror = () => reject(new Error('Ошибка загрузки скрипта карт'));
      document.head.appendChild(s);
    });
  }

  private async initMap() {
    const center: [number, number] = this.coords.workshop;
    const initialZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.initialZoom));

    this.map = new (window as any).ymaps.Map(this.mapContainer.nativeElement, {
      center,
      zoom: initialZoom,
      controls: ['zoomControl'],
    });

    try { this.map.geoObjects.removeAll(); } catch (e) {}

    // Добавляем метки асинхронно (чтобы дождаться выбора формата иконки)
    await this.addPlacemark('office', this.coords.office, this.locations.office);
    await this.addPlacemark('workshop', this.coords.workshop, this.locations.workshop);

    // Показываем активную (workshop)
    setTimeout(() => {
      const zoomToOpen = Math.max(this.minZoom, Math.min(this.maxZoom, initialZoom));
      this.showLocation(this.active, { zoom: zoomToOpen });
      try { this.map.container.fitToViewport(); } catch (e) {}
      setTimeout(() => {
        this.loading = false;
        this.cdr.detectChanges();
      }, 0);

      // Включаем ч/б тайлы после инициализации карты и меток
      this.enableGrayscaleTiles();
    }, 150);
  }

  /**
   * Проверка поддержки AVIF (быстрая feature-detect).
   * Возвращает true если браузер поддерживает AVIF.
   */
  private supportsAvif(): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      try {
        const img = new Image();
        img.onload = () => resolve(img.width === 1 && img.height === 1);
        img.onerror = () => resolve(false);
        // Небольшой AVIF data URI (может не работать в старых браузерах, но подходит для feature-detect)
        img.src = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAG1pZjFhdmlmAAAAAG1ldGEAAAAAAQAAABQAAABkYXRhAAAA';
      } catch {
        resolve(false);
      }
    });
  }

  /**
   * Возвращает URL иконки, выбирая avif -> webp -> png
   * baseName без расширения, например '/assets/marker'
   */
  private async getIconUrl(baseName: string): Promise<string> {
    try {
      const avif = await this.supportsAvif();
      if (avif) return `${baseName}.avif`;
    } catch {}
    // webp как второй вариант (большинство современных браузеров поддерживают webp)
    return `${baseName}.webp`;
  }

  /**
   * Добавляет placemark с кастомной иконкой (avif/webp) и навешивает click handler,
   * который показывает кастомный Angular-попап (вместо балуна).
   */
  private async addPlacemark(key: 'office' | 'workshop', coords: [number, number], meta: { title: string; address: string }) {
    // Получаем URL иконки (один и тот же файл для всех меток)
    const iconUrl = await this.getIconUrl('/assets/webp/transp_logo'); // подготовьте /assets/marker.avif и /assets/marker.webp

    const placemark = new (window as any).ymaps.Placemark(coords, {
      hintContent: meta.title
    }, {
      iconLayout: 'default#image',
      iconImageHref: iconUrl,
      iconImageSize: [48, 48],
      iconImageOffset: [-24, -48],
      // отключаем стандартный балун
      balloonCloseButton: false
    });

    this.placemarks[key] = { placemark, coords, address: meta.address };
    this.map.geoObjects.add(placemark);

    // Отключаем автопан балуна и панельный балун
    try {
      placemark.options.set('balloonPanelMaxMapArea', 0);
    } catch {}

    // При клике — центрируем карту и показываем кастомный popup
    placemark.events.add('click', () => {
      // Центрируем и применяем текущий зум (showLocation уже делает setCenter + setZoom)
      this.showLocation(key, { zoom: undefined });

      // Позиционируем Angular-попап относительно экрана карты
      try {
        const screen = this.map.converter.coordinatesToScreen(coords); // [x, y]
        // screen может быть [x, y] в пикселях относительно контейнера карты
        this.popupX = Math.round(screen[0]);
        this.popupY = Math.round(screen[1]) - 60; // смещение вверх, чтобы попап не перекрывал маркер
      } catch {
        // fallback: центр контейнера
        this.popupX = Math.round((this.mapContainer.nativeElement.clientWidth || 200) / 2);
        this.popupY = Math.round((this.mapContainer.nativeElement.clientHeight || 200) / 2) - 60;
      }

      this.popupTitle = meta.title;
      this.popupAddress = meta.address;
      this.popupVisible = true;
      this.active = key;
      this.cdr.detectChanges();
    });

    // Пометим DOM-элемент нашей метки, когда он появится (для исключения из grayscale)
    this.markOurPlacemarkDomWhenReady(meta.title);

    // Опционально: если placemark генерирует событие 'add' — пометим сразу
    try {
      if (placemark.events && typeof placemark.events.add === 'function') {
        placemark.events.add('add', () => {
          setTimeout(() => this.markOurPlacemarkDomWhenReady(meta.title), 50);
        });
      }
    } catch {}
  }

  private markOurPlacemarkDomWhenReady(title: string) {
    let attempts = 0;
    const max = 20;
    const t = setInterval(() => {
      attempts++;
      const nodes = Array.from(document.querySelectorAll<HTMLElement>('*')).filter(el => {
        try { return el.innerText && el.innerText.includes(title); } catch { return false; }
      });
      if (nodes.length) {
        nodes.forEach(n => {
          try { (n as HTMLElement).dataset['ourPlacemark'] = '1'; } catch {}
        });
        clearInterval(t);
        return;
      }
      if (attempts >= max) { clearInterval(t); }
    }, 200);
  }

  showLocation(key: 'office' | 'workshop', opts?: { zoom?: number }) {
    if (!this.map) return;

    this.clearPending();

    this.active = key;
    const item = this.placemarks[key];
    const coords = item?.coords || this.coords[key];

    let targetZoom: number;
    if (typeof opts?.zoom === 'number') {
      targetZoom = opts!.zoom;
    } else {
      try {
        const current = (typeof this.map.getZoom === 'function') ? this.map.getZoom() : this.initialZoom;
        targetZoom = (typeof current === 'number') ? current : Number(current) || this.initialZoom;
      } catch {
        targetZoom = this.initialZoom;
      }
    }
    targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, Math.round(targetZoom)));

    try {
      this.map.setCenter(coords);
    } catch {
      try { this.map.setCenter(coords, targetZoom); } catch {}
    }

    const delay = 120;
    this.pendingTimeout = setTimeout(() => {
      try {
        if (typeof this.map.setZoom === 'function') {
          this.map.setZoom(targetZoom);
        } else {
          this.map.setCenter(coords, targetZoom);
        }
      } catch {}

      // не открываем балун Яндекса — используем кастомный popup
      try { this.map.container.fitToViewport(); } catch {}
      this.cdr.detectChanges();

      this.pendingTimeout = null;
    }, delay);
  }

  // Закрыть кастомный попап (можно вызывать из шаблона)
  closePopup() {
    this.popupVisible = false;
    this.cdr.detectChanges();
  }

  @HostListener('window:resize')
  onWindowResize() {
    try { this.map?.container?.fitToViewport(); } catch (e) {}
  }

  // -----------------------
  // Grayscale tiles logic
  // -----------------------

  private enableGrayscaleTiles() {
    if (!this.mapContainer || !this.mapContainer.nativeElement) return;
    const container = this.mapContainer.nativeElement as HTMLElement;

    const isControlOrBalloon = (el: Element) => {
      const cls = (el.className || '').toString();
      if (!cls) return false;
      return /ymaps-2-1-ctrl|ymaps-2-1-balloon|ymaps-2-1-hint|ymaps-2-1-placemark|ymaps-2-1-map__controls/.test(cls);
    };

    const applyFilterToNode = (node: Element) => {
      try {
        if ((node as HTMLElement).dataset && (node as HTMLElement).dataset['ourPlacemark'] === '1') return;
        if (isControlOrBalloon(node) || node.closest?.('.ymaps-2-1-ctrl, .ymaps-2-1-balloon, .ymaps-2-1-hint')) return;

        if (node instanceof HTMLImageElement || node instanceof HTMLCanvasElement) {
          // более сильный контраст
          (node as HTMLElement).style.filter = 'grayscale(100%) contrast(0.98) brightness(0.98)';
          (node as HTMLElement).style.transition = 'filter .2s ease';
        }
      } catch (e) { /* ignore */ }
    };

    const scanAndApply = () => {
      try {
        const candidates = container.querySelectorAll('img, canvas');
        candidates.forEach(el => {
          if (el.closest?.('.ymaps-2-1-ctrl, .ymaps-2-1-balloon, .ymaps-2-1-hint')) return;
          if ((el as HTMLElement).dataset && (el as HTMLElement).dataset['ourPlacemark'] === '1') return;
          applyFilterToNode(el);
        });
      } catch (e) { /* ignore */ }
    };

    scanAndApply();

    try {
      this.tilesObserver = new MutationObserver(mutations => {
        for (const m of mutations) {
          if (m.type === 'childList' && m.addedNodes && m.addedNodes.length) {
            m.addedNodes.forEach((n: Node) => {
              if (!(n instanceof Element)) return;

              if ((n as Element).matches?.('img, canvas')) {
                applyFilterToNode(n as Element);
              }

              const imgs = (n as Element).querySelectorAll?.('img, canvas');
              if (imgs && imgs.length) {
                imgs.forEach(i => applyFilterToNode(i));
              }
            });
          }
        }
      });

      this.tilesObserver.observe(container, { childList: true, subtree: true });
    } catch (e) {
      // ignore
    }

    this.tilesFallbackInterval = setInterval(scanAndApply, 1200);
  }

  private disableGrayscaleTiles() {
    try { if (this.tilesObserver) { this.tilesObserver.disconnect(); this.tilesObserver = null; } } catch {}
    try { if (this.tilesFallbackInterval) { clearInterval(this.tilesFallbackInterval); this.tilesFallbackInterval = null; } } catch {}
  }
}
