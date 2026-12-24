import { Routes } from '@angular/router';
import { CartPage } from './cart';
import { Catalogue } from './catalogue';
import { Login } from './login';
import { ProductPage } from './product-page';

import { Checkout } from './checkout';
import { OrderPage, Orders } from './orders';

export const routes: Routes = [
  { path: '', component: Catalogue },
  { path: 'products/:id', component: ProductPage },
  { path: 'login', component: Login },
  { path: 'cart', component: CartPage },
  { path: 'checkout', component: Checkout },
  { path: 'orders', component: Orders },
  { path: 'orders/:id', component: OrderPage },
  { path: '**', redirectTo: '' },
];
