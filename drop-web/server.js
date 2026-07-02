const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { v4: uuidv4 } = require('uuid');

const app = express();
const dataPath = path.join(__dirname, 'data');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'dropshipping-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 }
}));
app.use(express.static(path.join(__dirname, 'public')));

function readJson(fileName) {
  const file = path.join(dataPath, fileName);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify([]));
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(fileName, data) {
  fs.writeFileSync(path.join(dataPath, fileName), JSON.stringify(data, null, 2));
}

function getCurrentUser(req) {
  if (!req.session.userId) return null;
  const users = readJson('users.json');
  return users.find(user => user.id === req.session.userId) || null;
}

app.get('/api/products', (req, res) => {
  const products = readJson('products.json');
  res.json(products);
});

app.post('/api/register', async (req, res) => {
  const { name, email, password, address } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const users = readJson('users.json');
  if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ error: 'Email is already registered.' });
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = {
    id: uuidv4(),
    name,
    email,
    password: hashedPassword,
    address: address || '',
    role: 'customer',
    cart: []
  };
  users.push(user);
  writeJson('users.json', users);
  req.session.userId = user.id;
  res.json({ user: { id: user.id, name: user.name, email: user.email, address: user.address } });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const users = readJson('users.json');
  const user = users.find(u => u.email.toLowerCase() === (email || '').toLowerCase());
  if (!user) return res.status(400).json({ error: 'Invalid email or password.' });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(400).json({ error: 'Invalid email or password.' });
  req.session.userId = user.id;
  res.json({ user: { id: user.id, name: user.name, email: user.email, address: user.address, role: user.role } });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/profile', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(401).json({ error: 'Not signed in.' });
  res.json({ id: user.id, name: user.name, email: user.email, address: user.address, role: user.role, cart: user.cart || [] });
});

app.post('/api/cart', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(401).json({ error: 'Please login first.' });
  const { productId, quantity } = req.body;
  const products = readJson('products.json');
  const product = products.find(p => p.id === productId);
  if (!product) return res.status(400).json({ error: 'Product not found.' });
  const users = readJson('users.json');
  const updatedUser = users.find(u => u.id === user.id);
  updatedUser.cart = updatedUser.cart || [];
  const existing = updatedUser.cart.find(item => item.productId === productId);
  if (existing) existing.quantity += Number(quantity || 1);
  else updatedUser.cart.push({ productId, quantity: Number(quantity || 1) });
  writeJson('users.json', users);
  res.json({ cart: updatedUser.cart });
});

app.get('/api/cart', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(401).json({ error: 'Please login first.' });
  const products = readJson('products.json');
  const cart = (user.cart || []).map(item => {
    const product = products.find(p => p.id === item.productId);
    return product ? { ...product, quantity: item.quantity } : null;
  }).filter(Boolean);
  res.json(cart);
});

app.post('/api/checkout', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(401).json({ error: 'Please login first.' });
  const { address } = req.body;
  const users = readJson('users.json');
  const updatedUser = users.find(u => u.id === user.id);
  updatedUser.address = address || updatedUser.address || '';
  const products = readJson('products.json');
  const cartItems = (updatedUser.cart || []).map(item => {
    const product = products.find(p => p.id === item.productId);
    return product ? { ...product, quantity: item.quantity } : null;
  }).filter(Boolean);
  if (!cartItems.length) return res.status(400).json({ error: 'Your cart is empty.' });
  const orders = readJson('orders.json');
  const order = {
    id: uuidv4(),
    userId: updatedUser.id,
    email: updatedUser.email,
    name: updatedUser.name,
    address: updatedUser.address,
    items: cartItems,
    total: cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    status: 'Processing',
    createdAt: new Date().toISOString()
  };
  orders.unshift(order);
  updatedUser.cart = [];
  writeJson('orders.json', orders);
  writeJson('users.json', users);
  res.json({ order });
});

app.get('/api/orders', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(401).json({ error: 'Please login first.' });
  const orders = readJson('orders.json');
  if (user.role === 'admin') {
    return res.json(orders);
  }
  res.json(orders.filter(order => order.userId === user.id));
});

app.post('/api/admin/products', (req, res) => {
  const user = getCurrentUser(req);
  if (!user || user.role !== 'admin') return res.status(403).json({ error: 'Access denied.' });
  const { title, description, price, image, category } = req.body;
  if (!title || !price) return res.status(400).json({ error: 'Title and price are required.' });
  const products = readJson('products.json');
  const product = {
    id: uuidv4(),
    title,
    description: description || 'Top-quality dropshipping product.',
    category: category || 'Featured',
    price: Number(price),
    image: image || 'https://images.unsplash.com/photo-1512428559087-560fa5ceab42?auto=format&fit=crop&w=900&q=80'
  };
  products.unshift(product);
  writeJson('products.json', products);
  res.json({ product });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`Dropshipping app running at http://localhost:${port}`);
});
