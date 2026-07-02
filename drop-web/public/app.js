const api = {
  products: '/api/products',
  register: '/api/register',
  login: '/api/login',
  logout: '/api/logout',
  profile: '/api/profile',
  cart: '/api/cart',
  checkout: '/api/checkout',
  paymentSession: '/api/payment-session',
  orders: '/api/orders',
  adminCreate: '/api/admin/products'
};

const state = {
  user: null,
  products: [],
  cart: [],
  orders: []
};

const elements = {
  productGrid: document.getElementById('productGrid'),
  cartItems: document.getElementById('cartItems'),
  cartTotal: document.getElementById('cartTotal'),
  checkoutButton: document.getElementById('checkoutButton'),
  addressInput: document.getElementById('addressInput'),
  orderList: document.getElementById('orderList'),
  modal: document.getElementById('modal'),
  authForms: document.getElementById('authForms'),
  modalTitle: document.getElementById('modalTitle'),
  loginButton: document.getElementById('loginButton'),
  closeModal: document.getElementById('closeModal'),
  shopNowButton: document.getElementById('shopNowButton'),
  adminDemoButton: document.getElementById('adminDemoButton'),
  productForm: document.getElementById('productForm')
};

async function loadProducts() {
  const res = await fetch(api.products);
  state.products = await res.json();
  renderProducts();
}

function renderProducts() {
  elements.productGrid.innerHTML = state.products.map(product => `
    <article class="product-tile">
      <img src="${product.image}" alt="${product.title}" />
      <div class="product-content">
        <div>
          <h3>${product.title}</h3>
          <p>${product.description}</p>
        </div>
        <div class="product-footer">
          <strong>$${product.price.toFixed(2)}</strong>
          <button class="button button-secondary" onclick="addToCart('${product.id}')">Add to cart</button>
        </div>
      </div>
    </article>
  `).join('');
}

async function fetchProfile() {
  const res = await fetch(api.profile);
  if (!res.ok) return;
  state.user = await res.json();
  renderLoginState();
  fetchCart();
  fetchOrders();
}

function renderLoginState() {
  if (!state.user) {
    elements.loginButton.textContent = 'Login';
    elements.loginButton.onclick = openLoginModal;
  } else {
    elements.loginButton.textContent = `Hi, ${state.user.name}`;
    elements.loginButton.onclick = logout;
  }
}

function openLoginModal() {
  elements.modal.classList.remove('hidden');
  elements.modalTitle.textContent = 'Join DropWeb';
  elements.authForms.innerHTML = `
    <form id="loginForm" class="auth-form">
      <label>Email</label>
      <input id="loginEmail" type="email" required />
      <label>Password</label>
      <input id="loginPassword" type="password" required />
      <button class="button button-primary">Sign in</button>
      <p>Don't have an account? <a href="#" id="showRegister">Create one</a></p>
    </form>
  `;
  document.getElementById('loginForm').onsubmit = async e => {
    e.preventDefault();
    await login();
  };
  document.getElementById('showRegister').onclick = e => {
    e.preventDefault();
    openRegisterModal();
  };
}

function openRegisterModal() {
  elements.modal.classList.remove('hidden');
  elements.modalTitle.textContent = 'Create Your Account';
  elements.authForms.innerHTML = `
    <form id="registerForm" class="auth-form">
      <label>Name</label>
      <input id="registerName" type="text" required />
      <label>Email</label>
      <input id="registerEmail" type="email" required />
      <label>Password</label>
      <input id="registerPassword" type="password" required />
      <label>Shipping address</label>
      <textarea id="registerAddress"></textarea>
      <button class="button button-primary">Register now</button>
      <p>Already have an account? <a href="#" id="showLogin">Sign in</a></p>
    </form>
  `;
  document.getElementById('registerForm').onsubmit = async e => {
    e.preventDefault();
    await register();
  };
  document.getElementById('showLogin').onclick = e => {
    e.preventDefault();
    openLoginModal();
  };
}

async function register() {
  const name = document.getElementById('registerName').value.trim();
  const email = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;
  const address = document.getElementById('registerAddress').value.trim();
  const res = await fetch(api.register, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, address })
  });
  const payload = await res.json();
  if (!res.ok) return alert(payload.error || 'Could not register.');
  state.user = payload.user;
  renderLoginState();
  elements.modal.classList.add('hidden');
  fetchCart();
  fetchOrders();
}

async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const res = await fetch(api.login, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const payload = await res.json();
  if (!res.ok) return alert(payload.error || 'Could not sign in.');
  state.user = payload.user;
  renderLoginState();
  elements.modal.classList.add('hidden');
  fetchCart();
  fetchOrders();
}

async function logout() {
  await fetch(api.logout, { method: 'POST' });
  state.user = null;
  state.cart = [];
  state.orders = [];
  renderLoginState();
  renderCart();
  renderOrders();
}

async function addToCart(productId) {
  if (!state.user) {
    openLoginModal();
    return;
  }
  const res = await fetch(api.cart, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId, quantity: 1 })
  });
  const payload = await res.json();
  if (!res.ok) return alert(payload.error || 'Could not add item to cart.');
  fetchCart();
}

async function fetchCart() {
  if (!state.user) return;
  const res = await fetch(api.cart);
  if (!res.ok) return;
  state.cart = await res.json();
  renderCart();
}

function renderCart() {
  if (!state.user) {
    elements.cartItems.innerHTML = '<p>Please sign in to build your cart.</p>';
    elements.cartTotal.textContent = '$0.00';
    return;
  }
  if (!state.cart.length) {
    elements.cartItems.innerHTML = '<p>Your cart is empty. Add some products to continue.</p>';
    elements.cartTotal.textContent = '$0.00';
    return;
  }
  elements.cartItems.innerHTML = state.cart.map(item => `
    <div class="cart-item">
      <div>
        <strong>${item.title}</strong>
        <span>${item.quantity} × $${item.price.toFixed(2)}</span>
      </div>
      <span>$${(item.price * item.quantity).toFixed(2)}</span>
    </div>
  `).join('');
  const total = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  elements.cartTotal.textContent = `$${total.toFixed(2)}`;
}

async function finalizeCheckout(address, paymentData = {}) {
  const res = await fetch(api.checkout, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, paymentData })
  });
  const payload = await res.json();
  if (!res.ok) return alert(payload.error || 'Checkout failed.');
  alert('Order created! Thank you for shopping.');
  elements.addressInput.value = '';
  state.cart = [];
  fetchOrders();
  renderCart();
}

async function checkout() {
  if (!state.user) {
    openLoginModal();
    return;
  }
  const address = elements.addressInput.value.trim();
  if (!address) return alert('Please enter your delivery address.');

  const paymentResponse = await fetch(api.paymentSession, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address })
  });

  if (!paymentResponse.ok) {
    const payload = await paymentResponse.json();
    return alert(payload.error || 'Checkout failed.');
  }

  const session = await paymentResponse.json();
  if (session.mockPayment) {
    return finalizeCheckout(address, { mock: true });
  }

  if (!window.Razorpay) {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      const razorpay = new window.Razorpay({
        key: session.keyId,
        amount: session.amount,
        currency: session.currency,
        name: session.name,
        description: session.description,
        order_id: session.orderId,
        prefill: session.prefill,
        notes: session.notes,
        handler: async function(response) {
          await finalizeCheckout(address, response);
        },
        modal: {
          ondismiss: function() {
            alert('Payment cancelled. Your cart remains intact.');
          }
        }
      });
      razorpay.open();
    };
    document.body.appendChild(script);
    return;
  }

  const razorpay = new window.Razorpay({
    key: session.keyId,
    amount: session.amount,
    currency: session.currency,
    name: session.name,
    description: session.description,
    order_id: session.orderId,
    prefill: session.prefill,
    notes: session.notes,
    handler: async function(response) {
      await finalizeCheckout(address, response);
    },
    modal: {
      ondismiss: function() {
        alert('Payment cancelled. Your cart remains intact.');
      }
    }
  });
  razorpay.open();
}

async function fetchOrders() {
  if (!state.user) return;
  const res = await fetch(api.orders);
  if (!res.ok) return;
  state.orders = await res.json();
  renderOrders();
}

function renderOrders() {
  if (!state.user) {
    elements.orderList.innerHTML = '<p class="section-head">Login to see your orders.</p>';
    return;
  }
  if (!state.orders.length) {
    elements.orderList.innerHTML = '<p>No orders yet—your purchases appear here after checkout.</p>';
    return;
  }
  elements.orderList.innerHTML = state.orders.map(order => `
    <article class="order-card">
      <header>
        <div>
          <h3>Order #${order.id.slice(0, 8)}</h3>
          <p>${new Date(order.createdAt).toLocaleDateString()}</p>
        </div>
        <strong>${order.status}</strong>
      </header>
      <p>${order.items.length} product(s) • Total $${order.total.toFixed(2)}</p>
      <p><strong>Ship to:</strong> ${order.address}</p>
      <div>
        ${order.items.map(item => `<p>${item.quantity} × ${item.title}</p>`).join('')}
      </div>
    </article>
  `).join('');
}

async function createProduct(event) {
  event.preventDefault();
  if (!state.user || state.user.role !== 'admin') {
    alert('Admin login required to upload products.');
    return;
  }
  const title = document.getElementById('productTitle').value.trim();
  const description = document.getElementById('productDescription').value.trim();
  const category = document.getElementById('productCategory').value.trim();
  const price = document.getElementById('productPrice').value;
  const imageUrl = document.getElementById('productImage').value.trim();
  const imageFile = document.getElementById('productImageFile').files[0];

  const formData = new FormData();
  formData.append('title', title);
  formData.append('description', description);
  formData.append('category', category);
  formData.append('price', price);
  if (imageUrl) formData.append('imageUrl', imageUrl);
  if (imageFile) formData.append('imageFile', imageFile);

  const res = await fetch(api.adminCreate, {
    method: 'POST',
    body: formData
  });
  const payload = await res.json();
  if (!res.ok) return alert(payload.error || 'Product upload failed.');
  alert('Product uploaded successfully.');
  document.getElementById('productForm').reset();
  loadProducts();
}

function closeModal() {
  elements.modal.classList.add('hidden');
}

elements.closeModal.onclick = closeModal;
window.onclick = event => {
  if (event.target === elements.modal) closeModal();
};

elements.checkoutButton.onclick = checkout;
elements.shopNowButton.onclick = () => location.hash = '#products';
elements.adminDemoButton.onclick = () => window.location.href = '/admin.html';
elements.productForm.onsubmit = createProduct;

async function init() {
  await loadProducts();
  await fetchProfile();
  renderLoginState();
  renderCart();
  renderOrders();
}

init();
