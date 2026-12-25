import { Routes } from '@angular/router';
import { CartPage } from './cart';
import { Catalogue } from './catalogue';
import { Home } from './home';
import { Login } from './login';
import { ProductPage } from './product-page';
import { Teams } from './teams';

import { Checkout } from './checkout';
import { OrderPage, Orders } from './orders';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'shop', component: Catalogue },
  { path: 'teams', redirectTo: 'teams/blaze', pathMatch: 'full' },
  { path: 'teams/:code', component: Teams },
  { path: 'products/:id', component: ProductPage },
  { path: 'login', component: Login },
  { path: 'cart', component: CartPage },
  { path: 'checkout', component: Checkout },
  { path: 'orders', component: Orders },
  { path: 'orders/:id', component: OrderPage },
  { path: '**', redirectTo: '' },
];
