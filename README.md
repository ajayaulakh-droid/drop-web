# Astarr Life

A premium mystery drop and exclusive unboxing experience platform built with Python, Flask, and modern web technologies.

## Features

- 🎁 Mystery drop storefront with curated products
- 🔐 Secure customer authentication and login
- 🛒 Smart cart and checkout system
- 💳 Razorpay integration for Indian customers
- 📦 Order tracking and management
- 🔑 Separate admin portal (protected login)
- 📱 Fully responsive mobile experience
- 🎨 Premium dark theme with mystery box aesthetic

## Run locally with Python

1. Install Python 3.11+ or later
2. Run `python -m venv venv`
3. Activate the virtual environment:
   - PowerShell: `venv\\Scripts\\Activate.ps1`
   - CMD: `venv\\Scripts\\activate`
4. Install dependencies:
   - `py -m pip install -r requirements.txt`
5. Set environment variables:
   - `SECRET_KEY`
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `FORCE_HTTPS=True` (for production)
6. Start the app:
   - `py .\\app.py`
7. Visit `http://localhost:5000`

## Run with Docker

1. Build the image:
   - `docker build -t dropweb .`
2. Run the container:
   - `docker run -p 5000:5000 dropweb`
3. Visit `http://localhost:5000`

## Deployment

### Recommended platform: Render / Railway / Fly

1. Push this repo to GitHub.
2. Create a new Python web service.
3. Set your environment variables:
   - `SECRET_KEY`
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `FORCE_HTTPS=True`
4. Set the start command:
   - `py app.py`
5. Deploy the app.
6. Add your custom domain in the platform dashboard.

### Use your own domain

- If your host provides a domain setup flow, follow it.
- Add your domain via the host dashboard.
- Configure DNS:
  - `A` record to your server IP, or
  - `CNAME` to the provider’s assigned hostname.

## Admin Portal

A separate, login-protected admin panel at `/admin`:
- Upload new mystery drops
- Manage product listings  
- View all customer orders
- Track order status

**Access**: Email: `ajayaulakhajay@gmail.com` | Password: `Ajay#8900`

## Notes

- Data is stored in `data/*.json`
- Uploaded product images are stored in `public/uploads`
- For production, always keep keys in environment variables and enable HTTPS
