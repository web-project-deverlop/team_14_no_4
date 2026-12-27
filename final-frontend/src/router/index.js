import { createRouter, createWebHistory } from 'vue-router';
import { authStore } from '../stores/auth';
import { DENIED_ROUTE } from './denied';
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
import HistoryView from '../views/admin/HistoryView.vue';
import HistoryDetailView from '../views/admin/HistoryDetailView.vue';
import BookListView from '../views/admin/BookListView.vue';
import BookCreateView from '../views/admin/BookCreateView.vue';
import BookEditView from '../views/admin/BookEditView.vue';
import LoanCreateView from '../views/admin/LoanCreateView.vue';
import LedgerView from '../views/admin/LedgerView.vue';
import UserHomeView from '../views/user/UserHomeView.vue';
import ProfileView from '../views/user/ProfileView.vue';
import OpacListView from '../views/user/OpacListView.vue';
import OpacDetailView from '../views/user/OpacDetailView.vue';
import MyBooksView from '../views/user/MyBooksView.vue';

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
  // Routes T4 — TV2 (Vu Quang Anh): Sach (No5-No7) & Luu thong (No11-No12)
  {
    path: '/admin/books',
    name: 'admin-books',
    component: BookListView,
    meta: { requiresAdmin: true, title: 'Sách — Tìm kiếm' },
  },
  {
    path: '/admin/books/create',
    name: 'admin-books-create',
    component: BookCreateView,
    meta: { requiresAdmin: true, title: 'Sách — Đăng ký' },
  },
  {
    path: '/admin/books/:id/edit',
    name: 'admin-books-edit',
    component: BookEditView,
    meta: { requiresAdmin: true, title: 'Sách — Sửa' },
  },
  {
    path: '/admin/loans/create',
    name: 'admin-loans-create',
    component: LoanCreateView,
    meta: { requiresAdmin: true, title: 'Mượn sách' },
  },
  {
    path: '/admin/ledger',
    name: 'admin-ledger',
    component: LedgerView,
    meta: { requiresAdmin: true, title: 'Sổ cái mượn – trả' },
  },
  // Routes T5 — TV2 (Vu Quang Anh): OPAC cong khai (No17) & Sach cua toi (No18)
  {
    path: '/books',
    name: 'opac-books',
    component: OpacListView,
    meta: { title: 'Tra cứu sách' },
  },
  {
    path: '/books/:id',
    name: 'opac-book-detail',
    component: OpacDetailView,
    meta: { title: 'Chi tiết sách' },
  },
  {
    path: '/user/my-books',
    name: 'user-my-books',
    component: MyBooksView,
    meta: { requiresUser: true, title: 'Sách của tôi' },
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

  // Sai quyền: vẫn hiện màn hình đăng nhập dù đang đăng nhập, để đổi sang tài khoản phù hợp.
  if (to.path === '/login' && to.query.denied === '1') {
    await authStore.fetchMe(true); // phiên có thể đã đổi ở thẻ trình duyệt khác
    return true;
  }

  if (to.meta.guestOnly && authStore.authenticated) {
    return authStore.role === 'admin' ? '/admin' : '/user';
  }

  if (to.meta.userRedirectProfile && authStore.authenticated && authStore.role === 'user') {
    return '/user/profile';
  }

  if (to.meta.requiresAdmin) {
    if (!authStore.authenticated) return '/login';
    if (authStore.role !== 'admin') return DENIED_ROUTE;
  }

  if (to.meta.requiresUser) {
    if (!authStore.authenticated) return '/login';
    if (authStore.role !== 'user') return DENIED_ROUTE;
  }

  return true;
});

router.afterEach((to) => {
  const baseTitle = 'Quản lý Thư viện';
  document.title = to.meta?.title ? `${to.meta.title} — ${baseTitle}` : baseTitle;
});

export default router;
