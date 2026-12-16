import { createRouter, createWebHistory } from 'vue-router';
import { authStore } from '../stores/auth';
import LoginView from '../views/auth/LoginView.vue';
import AdminHomeView from '../views/admin/AdminHomeView.vue';
import CategoryListView from '../views/admin/CategoryListView.vue';
import CategoryCreateView from '../views/admin/CategoryCreateView.vue';
import HistoryView from '../views/admin/HistoryView.vue';
import HistoryDetailView from '../views/admin/HistoryDetailView.vue';
import UserHomeView from '../views/user/UserHomeView.vue';

const routes = [
  {
    path: '/',
    name: 'root',
    redirect: () => {
      if (!authStore.authenticated) return '/login';
      return authStore.role === 'admin' ? '/admin' : '/user';
    },
  },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { guestOnly: true, title: 'Đăng nhập' },
  },
  {
    path: '/admin',
    name: 'admin-home',
    component: AdminHomeView,
    meta: { requiresAdmin: true, title: 'Trang chủ Quản trị viên' },
  },
  {
    path: '/user',
    name: 'user-home',
    component: UserHomeView,
    meta: { requiresUser: true, title: 'Trang chủ Bạn đọc' },
  },
  {
    path: '/admin/categories',
    name: 'admin-categories',
    component: CategoryListView,
    meta: { requiresAdmin: true, title: 'Thể loại — Tìm kiếm' },
  },
  {
    path: '/admin/categories/create',
    name: 'admin-categories-create',
    component: CategoryCreateView,
    meta: { requiresAdmin: true, title: 'Thể loại — Đăng ký' },
  },
  {
    path: '/admin/history',
    name: 'admin-history',
    component: HistoryView,
    meta: { requiresAdmin: true, title: 'Lịch sử mượn' },
  },
  {
    path: '/admin/history/book/:bookId',
    name: 'admin-history-book-detail',
    component: HistoryDetailView,
    meta: { requiresAdmin: true, title: 'Chi tiết lịch sử mượn theo sách' },
    props: { targetType: 'book' },
  },
  {
    path: '/admin/history/user/:userId',
    name: 'admin-history-user-detail',
    component: HistoryDetailView,
    meta: { requiresAdmin: true, title: 'Chi tiết lịch sử mượn theo bạn đọc' },
    props: { targetType: 'user' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to) => {
  if (!authStore.initialized) {
    await authStore.fetchMe();
  }

  if (to.path === '/') {
    if (!authStore.authenticated) return '/login';
    return authStore.role === 'admin' ? '/admin' : '/user';
  }

  if (to.meta.guestOnly && authStore.authenticated) {
    return authStore.role === 'admin' ? '/admin' : '/user';
  }

  if (to.meta.requiresAdmin) {
    if (!authStore.authenticated) return '/login';
    if (authStore.role !== 'admin') return '/user';
  }

  if (to.meta.requiresUser) {
    if (!authStore.authenticated) return '/login';
    if (authStore.role !== 'user') return '/admin';
  }

  return true;
});

router.afterEach((to) => {
  const baseTitle = 'Quản lý Thư viện';
  document.title = to.meta?.title ? `${to.meta.title} — ${baseTitle}` : baseTitle;
});

export default router;
