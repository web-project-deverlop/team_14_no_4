import { createRouter, createWebHistory } from 'vue-router';
import { authStore } from '../stores/auth';
import LoginView from '../views/auth/LoginView.vue';
import ForgotPasswordView from '../views/auth/ForgotPasswordView.vue';
import RegisterView from '../views/auth/RegisterView.vue';
import ActivateView from '../views/auth/ActivateView.vue';
import AdminHomeView from '../views/admin/AdminHomeView.vue';
import CategoryListView from '../views/admin/CategoryListView.vue';
import CategoryCreateView from '../views/admin/CategoryCreateView.vue';
import CategoryEditView from '../views/admin/CategoryEditView.vue';
import UserListView from '../views/admin/UserListView.vue';
import UserCreateView from '../views/admin/UserCreateView.vue';
import UserEditView from '../views/admin/UserEditView.vue';
import UserHomeView from '../views/user/UserHomeView.vue';
import ProfileView from '../views/user/ProfileView.vue';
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
    path: '/forgot-password',
    name: 'forgot-password',
    component: ForgotPasswordView,
    meta: { guestOnly: true, title: 'Quên mật khẩu' },
  },
  {
    path: '/register',
    name: 'register',
    component: RegisterView,
    meta: { userRedirectProfile: true, title: 'Đăng ký tài khoản' },
  },
  {
    path: '/activate',
    name: 'activate',
    component: ActivateView,
    meta: { title: 'Kích hoạt tài khoản' },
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
    path: '/user/profile',
    name: 'user-profile',
    component: ProfileView,
    meta: { requiresUser: true, title: 'Hồ sơ tài khoản' },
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
    path: '/admin/categories/:id/edit',
    name: 'admin-categories-edit',
    component: CategoryEditView,
    meta: { requiresAdmin: true, title: 'Thể loại — Sửa' },
  },
  {
    path: '/admin/users',
    name: 'admin-users',
    component: UserListView,
    meta: { requiresAdmin: true, title: 'Người dùng — Tìm kiếm' },
  },
  {
    path: '/admin/users/create',
    name: 'admin-users-create',
    component: UserCreateView,
    meta: { requiresAdmin: true, title: 'Người dùng — Đăng ký' },
  },
  {
    path: '/admin/users/:id/edit',
    name: 'admin-users-edit',
    component: UserEditView,
    meta: { requiresAdmin: true, title: 'Người dùng — Sửa' },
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

  if (to.meta.userRedirectProfile && authStore.authenticated && authStore.role === 'user') {
    return '/user/profile';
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
