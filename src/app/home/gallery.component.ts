import {
  Component,
  AfterViewInit,
  ElementRef,
  ViewChildren,
  QueryList,
  ChangeDetectorRef,
  Input,
  OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardService, Card } from './card.service';

@Component({
  selector: 'app-gallery',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './gallery.component.html',
  styleUrls: ['./gallery.css']
})
export class GalleryComponent implements AfterViewInit, OnInit {
  // храним данные отдельно, чтобы сеттер мог отлавливать изменения
  private _cards: Card[] = [];

  @Input()
  set cards(value: Card[] | null) {
    this._cards = Array.isArray(value) ? value : [];
    // если данные пришли через @Input — перезапустим прогресс
    this.cdr.detectChanges();
    this.startLoaderOnActive();
  }
  get cards(): Card[] {
    return this._cards;
  }

  currentIndex = 0;
  duration = 7000;
  progressWidth = '0%';

  @ViewChildren('barRef') bars!: QueryList<ElementRef<HTMLDivElement>>;

  constructor(
    private cdr: ChangeDetectorRef,
    private cardService: CardService
  ) {}

  ngOnInit() {
    // если @Input не передан — грузим из бэка
    if (this._cards.length === 0) {
      this.cardService.getCards().subscribe(data => {
        this._cards = data ?? [];
        this.cdr.detectChanges();
        this.startLoaderOnActive();
      });
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.startLoaderOnActive(), 0);
    this.bars.changes.subscribe(() => {
      this.cdr.detectChanges();
      this.startLoaderOnActive();
    });
  }

  private startLoaderOnActive() {
    // если нет карточек — выйти
    if (!this._cards.length) return;

    setTimeout(() => {
      const barsArr = this.bars?.toArray() ?? [];
      if (!barsArr.length) return;

      for (const ref of barsArr) {
        const el = ref.nativeElement;
        el.style.transition = 'none';
        el.style.width = '0%';
      }
      for (const ref of barsArr) void ref.nativeElement.offsetWidth;
      for (const ref of barsArr) {
        ref.nativeElement.style.transition = `width ${this.duration}ms`;
      }

      const active = barsArr[this.currentIndex]?.nativeElement;
      if (!active) return;

      this.progressWidth = '0%';
      requestAnimationFrame(() => {
        this.progressWidth = '100%';
        active.style.width = '100%';
      });
    }, 0);
  }

  onLoaderEnd(event: TransitionEvent, index: number) {
    if (event.propertyName !== 'width' || index !== this.currentIndex) return;
    this.nextSlide();
    this.cdr.detectChanges();
    this.startLoaderOnActive();
  }

  nextSlide() {
    if (!this._cards.length) return;
    this.currentIndex = (this.currentIndex + 1) % this._cards.length;
  }

  prevSlide() {
    if (!this._cards.length) return;
    this.currentIndex = (this.currentIndex - 1 + this._cards.length) % this._cards.length;
    this.cdr.detectChanges();
    this.startLoaderOnActive();
  }

  goToSlide(index: number) {
    if (index < 0 || index >= this._cards.length) return;
    this.currentIndex = index;
    this.cdr.detectChanges();
    this.startLoaderOnActive();
  }
}
