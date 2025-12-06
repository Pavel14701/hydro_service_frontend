import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';   // <-- импортируем
import { ServicesService, Service } from '../services/services.service';

@Component({
  selector: 'app-services',
  standalone: true,
  imports: [CommonModule, RouterModule],   // <-- добавляем сюда
  templateUrl: './services.component.html',
  styleUrls: ['./services.component.css']
})
export class ServicesComponent implements OnInit {
  services: Service[] = [];
  loading = true;
  error: string | null = null;

  constructor(private servicesService: ServicesService) {}

  ngOnInit(): void {
    this.servicesService.getServices().subscribe({
      next: (data) => {
        console.log('Пришли данные:', data);
        this.services = data;
        this.loading = false;
      },
      error: (err) => {
        console.error('Ошибка запроса:', err);
        this.error = 'Ошибка загрузки';
        this.loading = false;
      }
    });
  }
}
