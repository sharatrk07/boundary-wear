import { Routes } from '@angular/router';
import { Catalogue } from './catalogue';
import { ProductPage } from './product-page';

export const routes: Routes = [
  { path: '', component: Catalogue },
  { path: 'products/:id', component: ProductPage },
  { path: '**', redirectTo: '' },
];
