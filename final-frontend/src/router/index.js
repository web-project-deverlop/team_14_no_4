import { createRouter, createWebHistory } from 'vue-router';
import { authStore } from '../stores/auth';
import LoginView from '../views/auth/LoginView.vue';
import AdminHomeView from '../views/admin/AdminHomeView.vue';
import UserHomeView from '../views/user/UserHomeView.vue';
import PlaceholderView from '../views/PlaceholderView.vue';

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
    component: PlaceholderView,
    meta: { requiresAdmin: true, title: 'Thể loại — Tìm kiếm' },
    props: {
      screenId: 'No2',
      title: '[Admin] Thể loại > Tìm kiếm',
      milestone: 'T2',
      assignee: 'Nguyễn Công Việt',
      description: 'Tìm kiếm, phân trang 10/20 và xóa thể loại sách.',
    },
  },
  {
    path: '/admin/categories/create',
    name: 'admin-categories-create',
    component: PlaceholderView,
    meta: { requiresAdmin: true, title: 'Thể loại — Đăng ký' },
    props: {
      screenId: 'No3',
      title: '[Admin] Thể loại > Đăng ký',
      milestone: 'T2',
      assignee: 'Nguyễn Công Việt',
      description: 'Đăng ký thể loại mới theo luồng 3 bước (Nhập → Xác nhận → Hoàn tất).',
    },
  },
  {
    path: '/admin/history',
    name: 'admin-history',
    component: PlaceholderView,
    meta: { requiresAdmin: true, title: 'Lịch sử mượn' },
    props: {
      screenId: 'No13',
      title: '[Admin] Lịch sử mượn',
      milestone: 'T2',
      assignee: 'Vũ Quang Anh',
      description: 'Thống kê lịch sử mượn theo sách hoặc theo bạn đọc trong 12 tháng gần nhất.',
    },
  },
  {
    path: '/admin/history/book/:bookId',
    name: 'admin-history-book-detail',
    component: PlaceholderView,
    meta: { requiresAdmin: true, title: 'Chi tiết lịch sử mượn theo sách' },
    props: (route) => ({
      screenId: 'No13 Detail (BB)',
      title: '[Admin] Chi tiết lịch sử mượn theo sách',
      milestone: 'T2',
      assignee: 'Vũ Quang Anh',
      description: `Danh sách chi tiết các phiếu mượn của đầu sách #${route.params.bookId}.`,
    }),
  },
  {
    path: '/admin/history/user/:userId',
    name: 'admin-history-user-detail',
    component: PlaceholderView,
    meta: { requiresAdmin: true, title: 'Chi tiết lịch sử mượn theo bạn đọc' },
    props: (route) => ({
      screenId: 'No13 Detail (BB)',
      title: '[Admin] Chi tiết lịch sử mượn theo bạn đọc',
      milestone: 'T2',
      assignee: 'Vũ Quang Anh',
      description: `Danh sách chi tiết các phiếu mượn của bạn đọc #${route.params.userId}.`,
    }),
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
