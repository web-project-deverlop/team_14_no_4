<template>
  <header class="app-header">
    <router-link :to="homePath" class="app-brand">
      <span class="app-brand-badge" aria-hidden="true">TV</span>
      <span>Quản lý Thư viện</span>
    </router-link>

    <div
      v-if="authStore.authenticated && authStore.account"
      ref="accRef"
      class="acc"
      :class="{ open: menuOpen }"
    >
      <span class="av" aria-hidden="true">
        <img
          v-if="userAvatarSrc && !avatarBroken"
          :src="userAvatarSrc"
          :alt="displayName"
          @error="avatarBroken = true"
        />
        <svg v-else viewBox="0 0 40 40" aria-hidden="true">
          <rect width="40" height="40" fill="#C9CED6" />
          <circle cx="20" cy="15.5" r="7.5" fill="#fff" fill-opacity="0.85" />
          <path
            d="M5 40c1.2-9 7.6-13.5 15-13.5S33.8 31 35 40z"
            fill="#fff"
            fill-opacity="0.85"
          />
        </svg>
      </span>

      <button
        type="button"
        class="nm"
        :aria-expanded="menuOpen ? 'true' : 'false'"
        aria-haspopup="menu"
        @click="toggleMenu"
      >
        {{ displayName }}
      </button>

      <div v-if="menuOpen" class="dd" role="menu">
        <div class="dd-t">
          Đăng nhập lúc: {{ authStore.account.login_at || '—' }}
        </div>
        <router-link
          v-if="authStore.role === 'user'"
          to="/user/profile"
          class="dd-item"
          role="menuitem"
          @click="closeMenu"
        >
          My Profile
        </router-link>
        <button
          type="button"
          class="dd-item"
          role="menuitem"
          :disabled="loggingOut"
          @click="handleLogout"
        >
          {{ loggingOut ? 'Đang đăng xuất...' : 'Logout' }}
        </button>
        <div v-if="logoutError" class="dd-t" role="alert">
          <span class="field-error">{{ logoutError }}</span>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { API_ORIGIN } from '../services/api';
import { authStore } from '../stores/auth';

const router = useRouter();
const accRef = ref(null);
const menuOpen = ref(false);
const avatarBroken = ref(false);
const loggingOut = ref(false);
const logoutError = ref('');

const homePath = computed(() => {
  if (!authStore.authenticated) return '/login';
  return authStore.role === 'admin' ? '/admin' : '/user';
});

const displayName = computed(() => {
  const acc = authStore.account;
  if (!acc) return '';
  if (authStore.role === 'admin') {
    return acc.login_id || 'Admin';
  }
  return acc.name || acc.email || 'Bạn đọc';
});

const userAvatarSrc = computed(() => {
  if (authStore.role !== 'user') {
    return '';
  }
  const raw = String(authStore.account?.avatar || '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|data:)/i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${API_ORIGIN}${raw}`;
  return `${API_ORIGIN}/web/avatar/${raw}`;
});

watch(userAvatarSrc, () => {
  avatarBroken.value = false;
});

function toggleMenu() {
  logoutError.value = '';
  menuOpen.value = !menuOpen.value;
}

function closeMenu() {
  menuOpen.value = false;
}

function handleDocumentClick(event) {
  if (!menuOpen.value) return;
  if (accRef.value && !accRef.value.contains(event.target)) {
    closeMenu();
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape' && menuOpen.value) {
    closeMenu();
  }
}

async function handleLogout() {
  if (loggingOut.value) return;
  loggingOut.value = true;
  logoutError.value = '';
  closeMenu();
  try {
    try {
      await authStore.logout();
    } catch {
      logoutError.value = 'Không thể đăng xuất. Vui lòng thử lại.';
      menuOpen.value = true;
      return;
    }
    await router.push('/login');
  } finally {
    loggingOut.value = false;
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleKeydown);
});
</script>
