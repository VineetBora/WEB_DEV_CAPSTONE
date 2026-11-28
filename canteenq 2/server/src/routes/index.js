import { Router } from 'express';
import { login, logout, me, refresh, register } from '../controllers/auth.controller.js';
import { createItem, listMenu, removeItem, updateItem } from '../controllers/menu.controller.js';
import {
  getOrder,
  listOrders,
  myOrders,
  placeOrder,
  updateStatus,
} from '../controllers/order.controller.js';
import { dailySales, summary as salesSummary, topItems } from '../controllers/report.controller.js';
import { availability, summary as slotSummary } from '../controllers/slot.controller.js';
import { listUsers, setRole } from '../controllers/user.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Who can use which route is easy to read from these two lines
const staffOnly = [authenticate, requireRole('staff', 'admin')];
const adminOnly = [authenticate, requireRole('admin')];

// Auth (public)
router.post('/auth/register', register);
router.post('/auth/login', login);
router.post('/auth/refresh', refresh);
router.post('/auth/logout', logout);
router.get('/auth/me', authenticate, me);

// Menu: everyone logged in can read, staff can change
router.get('/menu', authenticate, listMenu);
router.post('/menu', ...staffOnly, createItem);
router.patch('/menu/:id', ...staffOnly, updateItem);
router.delete('/menu/:id', ...staffOnly, removeItem);

// Pick-up slots
router.get('/slots', authenticate, availability);
router.get('/slots/summary', ...staffOnly, slotSummary);

// Orders (the fixed paths must come before /orders/:id)
router.post('/orders', authenticate, placeOrder);
router.get('/orders/mine', authenticate, myOrders);
router.get('/orders', ...staffOnly, listOrders);
router.get('/orders/:id', authenticate, getOrder);
router.patch('/orders/:id/status', ...staffOnly, updateStatus);

// Reports (aggregation)
router.get('/reports/summary', ...staffOnly, salesSummary);
router.get('/reports/daily-sales', ...staffOnly, dailySales);
router.get('/reports/top-items', ...staffOnly, topItems);

// Users (admin)
router.get('/users', ...adminOnly, listUsers);
router.patch('/users/:id/role', ...adminOnly, setRole);

export default router;
