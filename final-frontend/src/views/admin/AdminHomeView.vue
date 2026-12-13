<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>TRANG CHỦ (ADMIN)</h3>

      <div class="menu">
        <div class="menu-group">
          <h4>Thể loại</h4>
          <div class="menu-links">
            <router-link to="/admin/categories">
              <span>Tìm kiếm</span>
              <span class="milestone-badge t2">T2</span>
            </router-link>
            <router-link to="/admin/categories/create">
              <span>Thêm mới</span>
              <span class="milestone-badge t2">T2</span>
            </router-link>
          </div>
        </div>

        <div class="menu-group">
          <h4>Sách</h4>
          <div class="menu-links">
            <div class="menu-disabled" aria-disabled="true">
              <span>Tìm kiếm</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
            <div class="menu-disabled" aria-disabled="true">
              <span>Thêm mới</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
          </div>
        </div>

        <div class="menu-group">
          <h4>Người dùng</h4>
          <div class="menu-links">
            <div class="menu-disabled" aria-disabled="true">
              <span>Tìm kiếm</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
            <div class="menu-disabled" aria-disabled="true">
              <span>Thêm mới</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
          </div>
        </div>

        <div class="menu-group">
          <h4>Mượn / trả</h4>
          <div class="menu-links">
            <div class="menu-disabled" aria-disabled="true">
              <span>Mượn sách</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
            <div class="menu-disabled" aria-disabled="true">
              <span>Sổ cái</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
          </div>
        </div>

        <div class="menu-group">
          <h4>Lịch sử mượn</h4>
          <div class="menu-links">
            <router-link to="/admin/history">
              <span>Xem lịch sử</span>
              <span class="milestone-badge t2">T2</span>
            </router-link>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup>
import AppHeader from '../../components/AppHeader.vue';
</script>
