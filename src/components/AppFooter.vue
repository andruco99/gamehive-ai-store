<template>
  <footer class="footer py-5 mt-auto">
    <div class="container">
      <div class="row g-4">
        <div class="col-lg-4">
          <router-link class="navbar-brand text-white mb-3 d-inline-flex align-items-center gap-2" to="/">
            <img src="/image/logo.png" width="30" height="30" alt="Logotipo de CommerceFlow">
            <span>CommerceFlow</span>
          </router-link>
          <p class="small text-muted mt-2">
            CommerceFlow es una tienda de comercio electrónico de demostración premium creada para mostrar estéticas
            de diseño de vanguardia, almacenamiento en caché del lado del cliente y flujos de búsqueda y ordenamiento.
          </p>
          <div class="d-flex gap-3 mt-4">
            <a href="#" class="text-muted" aria-label="Facebook"><i class="fa-brands fa-facebook fa-lg"></i></a>
            <a href="#" class="text-muted" aria-label="Twitter"><i class="fa-brands fa-twitter fa-lg"></i></a>
            <a href="#" class="text-muted" aria-label="Instagram"><i class="fa-brands fa-instagram fa-lg"></i></a>
            <a href="#" class="text-muted" aria-label="LinkedIn"><i class="fa-brands fa-linkedin fa-lg"></i></a>
          </div>
        </div>
        <div class="col-sm-6 col-md-3 col-lg-2 offset-lg-1">
          <h5>Páginas de la tienda</h5>
          <ul class="list-unstyled footer-links">
            <li><router-link to="/catalog.html">Catálogo completo</router-link></li>
            <li><router-link :to="{ path: '/catalog.html', query: { category: 'Laptops' } }">Portátiles</router-link></li>
            <li><router-link :to="{ path: '/catalog.html', query: { category: 'Mobile' } }">Teléfonos</router-link></li>
            <li><router-link :to="{ path: '/catalog.html', query: { category: 'Audio' } }">Dispositivos de audio</router-link></li>
            <li><router-link :to="{ path: '/catalog.html', query: { category: 'Wearables' } }">Tecnología vestible</router-link></li>
          </ul>
        </div>
        <div class="col-sm-6 col-md-3 col-lg-2">
          <h5>Cuenta de usuario</h5>
          <ul class="list-unstyled footer-links">
            <li><router-link to="/dashboard.html">Mi panel</router-link></li>
            <li><router-link to="/dashboard.html?tab=orders">Historial de pedidos</router-link></li>
            <li><router-link to="/dashboard.html?tab=wishlist">Lista de deseos</router-link></li>
            <li><router-link to="/auth.html">Registrarse / Iniciar sesión</router-link></li>
          </ul>
        </div>
        <div class="col-md-6 col-lg-3">
          <h5>Ayuda y soporte</h5>
          <ul class="list-unstyled footer-links">
            <li><a href="#" @click.prevent>Preguntas frecuentes sobre envíos</a></li>
            <li><a href="#" @click.prevent>Política de devoluciones</a></li>
            <li><a href="#" @click.prevent>Términos y condiciones</a></li>
            <li><a href="#" @click.prevent>Política de privacidad</a></li>
          </ul>
        </div>
      </div>
      <hr class="my-4 border-slate-700">
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-center text-muted small">
        <p class="mb-0">&copy; 2024 CommerceFlow, Inc. Todos los derechos reservados.</p>
        <p class="mb-0">
          Creado por
          <a href="https://github.com/Self-Lakshh" target="_blank" rel="noopener" class="text-white text-decoration-underline">Self-Lakshh</a>
        </p>
      </div>
    </div>
  </footer>
</template>
