import { Component } from '@angular/core';
import { GalleryComponent } from './gallery.component';
import { MapSwitchComponent } from './map-switch.component'

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    GalleryComponent,
    MapSwitchComponent
  ],
  templateUrl: './home.html',
  styleUrls: ['./home.css']
})
export class HomeComponent {
}
