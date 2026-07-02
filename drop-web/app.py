import base64
import json
import os
import re
import uuid
import urllib.request
from datetime import timedelta
from pathlib import Path

from bcrypt import checkpw, gensalt, hashpw
from flask import Flask, jsonify, request, send_from_directory, session
from flask_session import Session
from flask_talisman import Talisman
from werkzeug.utils import secure_filename

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / 'data'
UPLOAD_DIR = BASE_DIR / 'public' / 'uploads'
SESSION_DIR = BASE_DIR / '.flask_session'
ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(SESSION_DIR, exist_ok=True)

app = Flask(__name__, static_folder='public', static_url_path='')
app.config.update({
    'SECRET_KEY': os.environ.get('SECRET_KEY', 'ILOVEANMOLTHEMOSTSHEISMYLIFELINE'),
    'SESSION_TYPE': 'filesystem',
    'SESSION_FILE_DIR': str(SESSION_DIR),
    'SESSION_PERMANENT': True,
    'PERMANENT_SESSION_LIFETIME': timedelta(days=7),
    'SESSION_COOKIE_HTTPONLY': True,
    'SESSION_COOKIE_SAMESITE': 'Lax',
    'SESSION_COOKIE_SECURE': os.environ.get('SESSION_COOKIE_SECURE', 'False') == 'True',
})

csp = {
    'default-src': ["'self'"],
    'script-src': ["'self'", 'https://checkout.razorpay.com'],
    'style-src': ["'self'", "'unsafe-inline'", 'https:'],
    'img-src': ["'self'", 'data:', 'https:'],
    'font-src': ["'self'", 'https:'],
}

Talisman(app, content_security_policy=csp, force_https=os.environ.get('FORCE_HTTPS', 'False') == 'True')
Session(app)

RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '')


def read_json(filename):
    file_path = DATA_DIR / filename
    if not file_path.exists():
        file_path.write_text('[]', encoding='utf-8')
    with file_path.open('r', encoding='utf-8') as file:
        return json.load(file)


def write_json(filename, data):
    file_path = DATA_DIR / filename
    with file_path.open('w', encoding='utf-8') as file:
        json.dump(data, file, indent=2)


def normalize_email(value):
    return (value or '').strip().lower()


def get_current_user():
    user_id = session.get('user_id')
    if not user_id:
        return None
    users = read_json('users.json')
    return next((user for user in users if user['id'] == user_id), None)


def hash_password(password):
    return hashpw(password.encode('utf-8'), gensalt()).decode('utf-8')


def check_password(password, hashed):
    return checkpw(password.encode('utf-8'), hashed.encode('utf-8'))


def allowed_image(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_IMAGE_EXTENSIONS


def create_razorpay_order(amount, receipt, notes):
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        return {'id': str(uuid.uuid4()), 'amount': amount, 'currency': 'INR', 'mock': True}

    payload = json.dumps({'amount': amount, 'currency': 'INR', 'receipt': receipt, 'notes': notes}).encode('utf-8')
    auth = base64.b64encode(f'{RAZORPAY_KEY_ID}:{RAZORPAY_KEY_SECRET}'.encode('utf-8')).decode('utf-8')
    request_obj = urllib.request.Request(
        'https://api.razorpay.com/v1/orders',
        data=payload,
        headers={'Content-Type': 'application/json', 'Authorization': f'Basic {auth}'},
        method='POST'
    )
    try:
        with urllib.request.urlopen(request_obj, timeout=10) as response:
            data = json.loads(response.read().decode('utf-8'))
            return {'id': data.get('id'), 'amount': data.get('amount'), 'currency': data.get('currency'), 'mock': False}
    except Exception:
        return {'id': str(uuid.uuid4()), 'amount': amount, 'currency': 'INR', 'mock': True}


@app.route('/api/products', methods=['GET'])
def get_products():
    return jsonify(read_json('products.json'))


@app.route('/api/register', methods=['POST'])
def register():
    payload = request.get_json() or {}
    name = payload.get('name', '').strip()
    email = normalize_email(payload.get('email'))
    password = payload.get('password', '')
    address = payload.get('address', '').strip()

    if len(name) < 2 or len(password) < 6 or not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
        return jsonify({'error': 'Enter a valid name, email, and password (min 6 characters).'}), 400

    users = read_json('users.json')
    if any(user['email'] == email for user in users):
        return jsonify({'error': 'This email is already registered.'}), 400

    user = {
        'id': str(uuid.uuid4()),
        'name': name,
        'email': email,
        'password': hash_password(password),
        'address': address,
        'role': 'customer',
        'cart': []
    }
    users.append(user)
    write_json('users.json', users)
    session['user_id'] = user['id']
    return jsonify({'user': {'id': user['id'], 'name': user['name'], 'email': user['email'], 'address': user['address'], 'role': user['role']}})


@app.route('/api/login', methods=['POST'])
def login():
    payload = request.get_json() or {}
    email = normalize_email(payload.get('email'))
    password = payload.get('password', '')
    users = read_json('users.json')
    user = next((u for u in users if u['email'] == email), None)
    if not user or not check_password(password, user['password']):
        return jsonify({'error': 'Invalid email or password.'}), 400

    session['user_id'] = user['id']
    return jsonify({'user': {'id': user['id'], 'name': user['name'], 'email': user['email'], 'address': user['address'], 'role': user['role']}})


@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'ok': True})


@app.route('/api/profile', methods=['GET'])
def profile():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Not signed in.'}), 401
    return jsonify({
        'id': user['id'],
        'name': user['name'],
        'email': user['email'],
        'address': user.get('address', ''),
        'role': user.get('role', 'customer'),
        'cart': user.get('cart', [])
    })


@app.route('/api/cart', methods=['POST'])
def add_cart_item():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Please login first.'}), 401

    payload = request.get_json() or {}
    product_id = payload.get('productId')
    quantity = int(payload.get('quantity', 1))
    if quantity < 1:
        quantity = 1

    products = read_json('products.json')
    product = next((p for p in products if p['id'] == product_id), None)
    if not product:
        return jsonify({'error': 'Product not found.'}), 400

    users = read_json('users.json')
    stored_user = next((u for u in users if u['id'] == user['id']), None)
    stored_user['cart'] = stored_user.get('cart', [])
    cart_item = next((item for item in stored_user['cart'] if item['productId'] == product_id), None)
    if cart_item:
        cart_item['quantity'] += quantity
    else:
        stored_user['cart'].append({'productId': product_id, 'quantity': quantity})
    write_json('users.json', users)
    return jsonify({'cart': stored_user['cart']})


@app.route('/api/cart', methods=['GET'])
def get_cart():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Please login first.'}), 401
    products = read_json('products.json')
    cart_items = []
    for item in user.get('cart', []):
        product = next((p for p in products if p['id'] == item['productId']), None)
        if product:
            cart_items.append({**product, 'quantity': item['quantity']})
    return jsonify(cart_items)


@app.route('/api/checkout', methods=['POST'])
def checkout():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Please login first.'}), 401

    payload = request.get_json() or {}
    address = payload.get('address', '').strip()

    if len(address) < 10:
        return jsonify({'error': 'Enter a valid shipping address.'}), 400

    products = read_json('products.json')
    cart_items = []
    for item in user.get('cart', []):
        product = next((p for p in products if p['id'] == item['productId']), None)
        if product:
            cart_items.append({**product, 'quantity': item['quantity']})

    if not cart_items:
        return jsonify({'error': 'Your cart is empty.'}), 400

    users = read_json('users.json')
    stored_user = next((u for u in users if u['id'] == user['id']), None)
    stored_user['address'] = address
    stored_user['cart'] = []

    orders = read_json('orders.json')
    order = {
        'id': str(uuid.uuid4()),
        'userId': stored_user['id'],
        'email': stored_user['email'],
        'name': stored_user['name'],
        'address': address,
        'items': cart_items,
        'total': sum(item['price'] * item['quantity'] for item in cart_items),
        'status': 'Paid',
        'createdAt': str(uuid.uuid1())
    }
    orders.insert(0, order)
    write_json('orders.json', orders)
    write_json('users.json', users)
    return jsonify({'order': order})


@app.route('/api/payment-session', methods=['POST'])
def create_payment_session():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Please login first.'}), 401

    payload = request.get_json() or {}
    address = payload.get('address', '').strip()
    if len(address) < 10:
        return jsonify({'error': 'Enter a valid shipping address.'}), 400

    products = read_json('products.json')
    cart_items = []
    for item in user.get('cart', []):
        product = next((p for p in products if p['id'] == item['productId']), None)
        if product:
            cart_items.append({**product, 'quantity': item['quantity']})

    if not cart_items:
        return jsonify({'error': 'Your cart is empty.'}), 400

    total = int(sum(item['price'] * item['quantity'] for item in cart_items) * 100)
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        return jsonify({'keyId': '', 'amount': total, 'currency': 'INR', 'orderId': str(uuid.uuid4()), 'name': 'DropWeb', 'description': 'Dropshipping checkout', 'prefill': {'email': user['email'], 'contact': ''}, 'notes': {'address': address, 'userId': user['id']}, 'mockPayment': True})

    order_data = create_razorpay_order(total, f'dropweb-{uuid.uuid4().hex[:8]}', {'address': address, 'userId': user['id']})
    return jsonify({'keyId': RAZORPAY_KEY_ID, 'amount': total, 'currency': 'INR', 'orderId': order_data['id'], 'name': 'DropWeb', 'description': 'Dropshipping checkout', 'prefill': {'email': user['email'], 'contact': ''}, 'notes': {'address': address, 'userId': user['id']}, 'mockPayment': order_data.get('mock', False)})


@app.route('/api/orders', methods=['GET'])
def orders():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Please login first.'}), 401
    orders = read_json('orders.json')
    if user.get('role') == 'admin':
        return jsonify(orders)
    own_orders = [order for order in orders if order['userId'] == user['id']]
    return jsonify(own_orders)


@app.route('/api/admin/products', methods=['POST'])
def admin_products():
    user = get_current_user()
    if not user or user.get('role') != 'admin':
        return jsonify({'error': 'Access denied.'}), 403

    image_url = ''
    image_file = request.files.get('imageFile')
    if image_file and image_file.filename:
        filename = secure_filename(image_file.filename)
        if not allowed_image(filename):
            return jsonify({'error': 'Image file type not allowed.'}), 400
        filename = f"{uuid.uuid4().hex}_{filename}"
        save_path = UPLOAD_DIR / filename
        image_file.save(save_path)
        image_url = f'/uploads/{filename}'
    else:
        image_url = request.form.get('imageUrl') or request.json.get('imageUrl', '')

    payload = request.form if request.form else request.get_json() or {}
    title = payload.get('title', '').strip()
    description = payload.get('description', '').strip()
    category = payload.get('category', '').strip() or 'Featured'
    price = payload.get('price')

    if not title or not price:
        return jsonify({'error': 'Title and price are required.'}), 400

    try:
        price = float(price)
    except ValueError:
        return jsonify({'error': 'Price must be a number.'}), 400

    if not image_url:
        image_url = 'https://images.unsplash.com/photo-1512428559087-560fa5ceab42?auto=format&fit=crop&w=900&q=80'

    products = read_json('products.json')
    product = {
        'id': str(uuid.uuid4()),
        'title': title,
        'description': description or 'Top-quality dropshipping product.',
        'category': category,
        'price': price,
        'image': image_url
    }
    products.insert(0, product)
    write_json('products.json', products)
    return jsonify({'product': product})


@app.route('/uploads/<path:filename>')
def serve_uploads(filename):
    return send_from_directory(str(UPLOAD_DIR), filename)


@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_app(path):
    if path and (BASE_DIR / 'public' / path).exists():
        return send_from_directory('public', path)
    return send_from_directory('public', 'index.html')


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)
