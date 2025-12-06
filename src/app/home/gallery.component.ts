import { Component, OnInit, OnDestroy } from '@angular/core';

@Component({
  selector: 'app-gallery',
  standalone: true,
  templateUrl: './gallery.component.html',
  styleUrls: ['./gallery.css'], 
})
export class GalleryComponent implements OnInit, OnDestroy {
  currentIndex = 0;
  intervalId: any;
  duration = 7000;

  cards = [
    {
      title: 'Погрузчик Manitou',
      text: 'Надёжная техника для стройки',
      image: 'assets/manitoo_pogr.jpg'
    },
    {
      title: 'Амкодор',
      text: 'Белорусская спецтехника',
      image: 'assets/amkodor_pogr_new.jpg'
    },
    {
      title: 'Гидравлика',
      text: 'Оригинальные узлы и ремонт',
      image: 'assets/hydraulic-parts.jpg'
    }
  ];

  ngOnInit(): void {
    this.startInterval();
  }

  ngOnDestroy(): void {
    clearInterval(this.intervalId);
  }

  startInterval() {
    this.intervalId = setInterval(() => {
      this.showNextCard();
    }, this.duration);
  }

  stopInterval() {
    clearInterval(this.intervalId);
  }

  showNextCard() {
    this.currentIndex = (this.currentIndex + 1) % this.cards.length;
  }
}
