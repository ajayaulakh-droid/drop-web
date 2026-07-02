# Dropshipping Website

A complete dropshipping website built with Python, Flask, and a modern storefront.

## Features

- Landing page with featured products
- Customer registration and login
- Shopping cart and checkout
- Address capture and order creation
- Admin product uploads and order dashboard
- Stripe payment integration support
- Secure session and CSP headers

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
   - `STRIPE_SECRET_KEY`
   - `STRIPE_PUBLISHABLE_KEY`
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
   - `STRIPE_SECRET_KEY`
   - `STRIPE_PUBLISHABLE_KEY`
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

## Admin access

- Email: `admin@dropweb.local`
- Password: `admin123`

## Notes

- Data is stored in `data/*.json`
- Uploaded product images are stored in `public/uploads`
- For production, always keep keys in environment variables and enable HTTPS
