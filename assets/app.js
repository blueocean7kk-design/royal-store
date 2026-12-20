    /* =========================================================
       ÍCONES INLINE
    ========================================================= */
    const ICONS = {
      search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
      cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h2l2.6 12.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6L22 6H5.1"/>',
      home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22v-7h6v7"/>',
      headphones: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="14" width="4" height="7" rx="2"/><rect x="17" y="14" width="4" height="7" rx="2"/>',
      x: '<path d="M18 6 6 18M6 6l12 12"/>',
      flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
      tag: '<path d="M20.6 13.6 12 22l-9-9V4h9l8.6 8.6a2 2 0 0 1 0 3z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
      star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21l1.2-6.9-5-4.9 6.9-1z"/>',
      arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
      'chevron-left': '<path d="m15 18-6-6 6-6"/>',
      'chevron-right': '<path d="m9 18 6-6-6-6"/>',
      'chevron-down': '<path d="m6 9 6 6 6-6"/>',
      badge: '<path d="M12 2 9.5 4.5 6 4l-.5 3.5L3 9l2.5 1.5L6 14l3.5-.5L12 16l2.5-2.5L18 14l.5-3.5L21 9l-2.5-1.5L18 4l-3.5.5z"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      minus: '<path d="M5 12h14"/>',
      'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
      steam: '<path d="M12 2a10 10 0 0 0-9.85 8.28l5.3 2.2a2.8 2.8 0 0 1 1.7-.56h.16l2.36-3.42a3.76 3.76 0 1 1 3.76 3.76h-.08l-3.37 2.4a2.82 2.82 0 0 1-5.58.58l-3.79-1.57A10 10 0 1 0 12 2Zm3.43 4.57a1.88 1.88 0 1 1-1.88 1.88 1.88 1.88 0 0 1 1.88-1.88ZM9.15 13.33a1.41 1.41 0 1 1-1.3 1.96l1.12.46a1.04 1.04 0 1 0 .8-1.92l-1.14-.47z"/>'
    };

    function renderIcons(root = document) {
      root.querySelectorAll('i[data-icon]').forEach(el => {
        const key = el.dataset.icon;
        if (!ICONS[key]) return;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', el.dataset.fill === 'currentColor' ? 'currentColor' : 'none');
        svg.setAttribute('stroke', el.dataset.fill === 'currentColor' ? 'none' : 'currentColor');
        svg.setAttribute('stroke-width', '1.8');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = ICONS[key];
        el.replaceWith(svg);
      });
    }
    renderIcons();

    /* =========================================================
       DADOS — SOMENTE JOGOS STEAM
    ========================================================= */
    /* Capas oficiais da Steam (biblioteca 600x900) */
    const cover = app => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${app}/library_600x900_2x.jpg`;

    const catalog = [
      { name: 'Counter-Strike 2 - Prime Status', app: 730, price: 79.90, old: 109.90 },
      { name: 'Elden Ring - Steam Key', app: 1245620, price: 129.90, old: 199.90 },
      { name: 'Cyberpunk 2077 Ultimate Edition', app: 1091500, price: 149.90, old: 249.90 },
      { name: "Baldur's Gate 3 - Edição Completa", app: 1086940, price: 159.90, old: 199.90 },
      { name: 'Grand Theft Auto V Premium', app: 271590, price: 69.90, old: 119.90 },
      { name: 'Hogwarts Legacy - Deluxe', app: 990080, price: 119.90, old: 179.90 },
      { name: 'Red Dead Redemption 2 Ultimate', app: 1174180, price: 99.90, old: 149.90 },
      { name: 'Black Myth: Wukong', app: 2358720, price: 179.90, old: 229.90 },
      { name: 'Stardew Valley', app: 413150, price: 19.90, old: 34.90 },
      { name: 'Palworld - Early Access', app: 1623730, price: 79.90, old: 99.90 }
    ];

    const tagged = (i, tag) => ({ ...catalog[i], tag });
    const featured = catalog.slice(0, 5);
    const games = [
      tagged(0, 'Mais vendido'), catalog[1], tagged(2, 'Oferta'), catalog[3], catalog[4],
      catalog[5], catalog[6], tagged(7, 'Novo'), catalog[8], catalog[9]
    ];
    const bestSellers = [tagged(0, 'Top 1'), tagged(1, 'Top 2'), catalog[4], catalog[2], catalog[3]];
    const promotions = [tagged(8, '-43%'), tagged(9, '-20%'), tagged(6, '-33%'), tagged(5, '-33%'), tagged(4, '-42%')];

    const money = v => 'R$ ' + v.toFixed(2).replace('.', ',');

    const featuredGrid = document.getElementById('featured-grid');
    featured.forEach((p, i) => {
      featuredGrid.insertAdjacentHTML('beforeend', `
        <div class="featured-item"><span class="featured-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <a class="featured-card" href="#jogos-steam">
            <div class="featured-image"><img src="${cover(p.app)}" alt="Capa de ${p.name}" loading="lazy"></div>
            <div class="featured-info"><h3>${p.name}</h3><span>Ver produto <span aria-hidden="true">→</span></span></div>
          </a>
        </div>`);
    });

    const storeData = [
      { id: 'jogos-steam', name: 'JOGOS STEAM', icon: 'steam', count: '64+', products: games },
      { id: 'mais-vendidos', name: 'MAIS VENDIDOS', icon: 'flame', count: '32+', products: bestSellers },
      { id: 'promocoes', name: 'PROMOÇÕES', icon: 'tag', count: '18+', products: promotions }
    ];

    const storeRoot = document.getElementById('store-categories');
    storeData.forEach(cat => {
      const products = cat.products.map(p => `
        <div class="product-card">
          <div class="product-image"><img src="${cover(p.app)}" alt="Capa de ${p.name}" loading="lazy">${p.tag ? `<span class="product-tag">${p.tag}</span>` : ''}</div>
          <div class="product-info">
            <h4 class="product-name">${p.name}</h4>
            <span class="product-price">${money(p.price)}</span>
            <span class="product-old">${money(p.old)}</span>
            <button type="button" class="buy-btn" data-buy="${p.name}" data-price="${p.price}" data-cover="${cover(p.app)}">Comprar</button>
          </div>
        </div>`).join('');
      storeRoot.insertAdjacentHTML('beforeend', `
        <div class="store-category" id="${cat.id}">
          <div class="store-category-head"><h3><i data-icon="${cat.icon}" data-fill="currentColor"></i> ${cat.name}</h3></div>
          <div class="product-grid">${products}</div>
          <div class="ver-mais"><a href="#jogos-steam">Ver mais <span>${cat.count}</span></a></div>
        </div>`);
    });
    renderIcons(storeRoot);

    /* =========================================================
       PESQUISA
    ========================================================= */
    const allProducts = games.map(p => ({ ...p, category: 'Jogos Steam' }));
    const desktopSearch = document.getElementById('desktop-search');
    const mobileSearch = document.getElementById('mobile-search');

    function openSearch(which) {
      closeCategories();
      const panel = which === 'mobile' ? mobileSearch : desktopSearch;
      const other = which === 'mobile' ? desktopSearch : mobileSearch;
      other.classList.remove('active');
      panel.classList.toggle('active');
      if (panel.classList.contains('active')) requestAnimationFrame(() => panel.querySelector('.search-input').focus());
    }
    function closeSearch() { desktopSearch.classList.remove('active'); mobileSearch.classList.remove('active'); }

    document.querySelectorAll('[data-search-open]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); openSearch(btn.closest('.mobile-nav') ? 'mobile' : 'desktop'); });
    });

    function doSearch(term, resultEl) {
      const q = term.trim().toLowerCase();
      if (!q) { resultEl.className = 'search-results'; resultEl.innerHTML = ''; return; }
      const matches = allProducts.filter(p => p.name.toLowerCase().includes(q)).slice(0, 6);
      resultEl.className = 'search-results show';
      resultEl.innerHTML = matches.length
        ? matches.map(p => `<div class="search-result"><span class="thumb"><img src="${cover(p.app)}" alt=""></span><div><strong>${p.name}</strong><small>Jogos Steam · ${money(p.price)}</small></div></div>`).join('')
        : '<div class="search-result"><div><strong>Nenhum jogo encontrado</strong><small>Tente outro termo</small></div></div>';
    }
    document.getElementById('desktop-search-input').addEventListener('input', e => doSearch(e.target.value, document.getElementById('desktop-results')));
    document.getElementById('mobile-search-input').addEventListener('input', e => doSearch(e.target.value, document.getElementById('mobile-results')));

    /* =========================================================
       MOBILE
    ========================================================= */
    const categoryMenu = document.getElementById('category-menu');
    const categoryTrigger = document.getElementById('category-trigger');
    const categoryClose = document.getElementById('category-close');
    function closeCategories() { categoryMenu.classList.remove('active'); categoryTrigger.classList.remove('open'); }
    categoryTrigger.addEventListener('click', e => {
      e.stopPropagation();
      closeSearch();
      categoryMenu.classList.toggle('active');
      categoryTrigger.classList.toggle('open');
    });
    categoryClose.addEventListener('click', closeCategories);
    document.querySelectorAll('.category-option').forEach(a => a.addEventListener('click', closeCategories));

    document.addEventListener('click', e => {
      if (desktopSearch.classList.contains('active') && !desktopSearch.contains(e.target) && !e.target.closest('[data-search-open]')) closeSearch();
      if (mobileSearch.classList.contains('active') && !mobileSearch.contains(e.target) && !e.target.closest('[data-search-open]')) closeSearch();
      if (categoryMenu.classList.contains('active') && !categoryMenu.contains(e.target) && !categoryTrigger.contains(e.target)) closeCategories();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSearch(); closeCategories(); closeCart(); } });

    /* =========================================================
       NAVBAR / HERO / LOADER
    ========================================================= */
    const navbar = document.getElementById('navbar');
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { navbar.classList.toggle('scrolled', window.scrollY > 12); ticking = false; });
    }, { passive: true });
    navbar.classList.toggle('scrolled', window.scrollY > 12);

    function hideLoader() {
      const l = document.getElementById('loader');
      if (!l) return;
      l.classList.add('hidden');
      setTimeout(() => l.remove(), 450);
    }
    window.addEventListener('load', () => setTimeout(hideLoader, 1000));
    setTimeout(hideLoader, 2500);

    const slides = [...document.querySelectorAll('.hero-slide')];
    const dots = [...document.querySelectorAll('.hero-dot')];
    let current = 0;
    let timer;
    function goToSlide(i) {
      current = (i + slides.length) % slides.length;
      slides.forEach((s, n) => s.classList.toggle('active', n === current));
      dots.forEach((d, n) => { d.classList.remove('active'); void d.offsetWidth; d.classList.toggle('active', n === current); });
      restartTimer();
    }
    function restartTimer() { clearInterval(timer); timer = setInterval(() => goToSlide(current + 1), 5000); }
    document.getElementById('hero-next').addEventListener('click', () => goToSlide(current + 1));
    document.getElementById('hero-prev').addEventListener('click', () => goToSlide(current - 1));
    dots.forEach((d, i) => d.addEventListener('click', () => goToSlide(i)));
    restartTimer();

    /* =========================================================
       CARRINHO
    ========================================================= */
    const cart = [];
    const drawer = document.getElementById('drawer');
    const backdrop = document.getElementById('drawer-backdrop');
    const drawerItems = document.getElementById('drawer-items');
    const badge = document.getElementById('cart-badge');

    function openCart() { drawer.classList.add('active'); backdrop.classList.add('active'); }
    function closeCart() { drawer.classList.remove('active'); backdrop.classList.remove('active'); }
    document.getElementById('cart-open').addEventListener('click', openCart);
    document.getElementById('cart-close').addEventListener('click', closeCart);
    document.querySelector('[data-checkout]').addEventListener('click', () => showToast('Checkout em breve — loja demonstrativa'));
    backdrop.addEventListener('click', closeCart);

    function renderCart() {
      const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
      const count = cart.reduce((s, i) => s + i.qty, 0);
      badge.textContent = count;
      badge.classList.toggle('show', count > 0);
      document.getElementById('cart-total').textContent = money(total);
      if (!cart.length) {
        drawerItems.innerHTML = '<div class="empty-cart"><i data-icon="cart"></i><strong>Seu carrinho está vazio.</strong><p>Assim que você escolher um jogo, ele aparecerá aqui!</p></div>';
      } else {
        drawerItems.innerHTML = cart.map((i, idx) => `
          <div class="cart-item">
            <div class="cart-item-info">
              <span class="cart-item-thumb"><img src="${i.cover}" alt=""></span>
              <div><div class="cart-item-name">${i.name}</div><div class="cart-item-price">${money(i.price * i.qty)}</div></div>
            </div>
            <div class="qty">
              <button type="button" data-qty="dec" data-idx="${idx}" aria-label="Diminuir"><i data-icon="minus"></i></button>
              <input value="${i.qty}" readonly>
              <button type="button" data-qty="inc" data-idx="${idx}" aria-label="Aumentar"><i data-icon="plus"></i></button>
              <button type="button" data-qty="del" data-idx="${idx}" aria-label="Remover"><i data-icon="x"></i></button>
            </div>
          </div>`).join('');
      }
      renderIcons(drawerItems);
      drawerItems.querySelectorAll('[data-qty]').forEach(b => {
        b.addEventListener('click', () => {
          const i = +b.dataset.idx;
          if (b.dataset.qty === 'inc') cart[i].qty++;
          else if (b.dataset.qty === 'dec') { if (--cart[i].qty <= 0) cart.splice(i, 1); }
          else cart.splice(i, 1);
          renderCart();
        });
      });
    }

    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-buy]');
      if (!btn) return;
      const { buy, price, cover: imgCover } = btn.dataset;
      const existing = cart.find(i => i.name === buy);
      if (existing) existing.qty++;
      else cart.push({ name: buy, price: +price, cover: imgCover, qty: 1 });
      renderCart();
      showToast('Jogo adicionado ao carrinho!');
    });
    renderCart();

    /* =========================================================
       TOAST
    ========================================================= */
    let toastTimer;
    function showToast(msg) {
      const t = document.getElementById('toast');
      document.getElementById('toast-text').textContent = msg;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
    }
    window.showToast = showToast;
