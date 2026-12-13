<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>TRANG CHỦ (USER)</h3>

      <div class="menu">
        <div class="menu-group">
          <h4>Sách</h4>
          <div class="menu-links">
            <div class="menu-disabled" aria-disabled="true">
              <span>Tra cứu sách</span>
              <span class="milestone-badge future">Mốc T5</span>
            </div>
          </div>
        </div>

        <div class="menu-group">
          <h4>Mượn sách</h4>
          <div class="menu-links">
            <div class="menu-disabled" aria-disabled="true">
              <span>Sách của tôi</span>
              <span class="milestone-badge future">Mốc T5</span>
            </div>
          </div>
        </div>

        <div class="menu-group">
          <h4>Tài khoản</h4>
          <div class="menu-links">
            <div class="menu-disabled" aria-disabled="true">
              <span>Hồ sơ</span>
              <span class="milestone-badge future">Mốc T5</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup>
import AppHeader from '../../components/AppHeader.vue';
</script>
