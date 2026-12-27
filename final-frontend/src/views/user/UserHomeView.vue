<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>TRANG CHỦ (USER)</h3>

      <div class="menu">
        <div>
          <h4>Sách</h4>
          <router-link to="/books">Tra cứu sách</router-link>
        </div>

        <div>
          <h4>Mượn sách</h4>
          <router-link to="/user/my-books">Sách của tôi</router-link>
        </div>

        <div>
          <h4>Tài khoản</h4>
          <router-link to="/user/profile">Hồ sơ</router-link>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup>
import AppHeader from '../../components/AppHeader.vue';
</script>
