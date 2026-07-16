"""
Mewada Mart backend E2E tests.
Covers: auth (login/register/me), catalog, cart, checkout, orders,
returns, admin KYC, seller product mgmt, RBAC, and validation.
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_BACKEND_URL") or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
if not BASE_URL:
    # fallback to reading frontend/.env
    from pathlib import Path
    envp = Path("/app/frontend/.env")
    if envp.exists():
        for line in envp.read_text().splitlines():
            if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().strip('"')
                break
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@mewadamart.com", "password": "Admin@123"}
SELLER = {"email": "seller@mewadamart.com", "password": "Seller@123"}
CUSTOMER = {"email": "customer@mewadamart.com", "password": "Customer@123"}


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def s():
    ses = requests.Session()
    ses.headers.update({"Content-Type": "application/json"})
    return ses


def _login(s, creds):
    r = s.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"login failed {creds['email']} => {r.status_code} {r.text}"
    j = r.json()
    return j["access_token"], j["user"]


@pytest.fixture(scope="session")
def admin_token(s):
    t, _ = _login(s, ADMIN)
    return t


@pytest.fixture(scope="session")
def seller_token(s):
    t, u = _login(s, SELLER)
    return t, u


@pytest.fixture(scope="session")
def customer_token(s):
    t, u = _login(s, CUSTOMER)
    return t, u


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


# ---------- Health / Auth ----------
def test_root_ok(s):
    r = s.get(f"{API}/", timeout=15)
    assert r.status_code == 200
    assert r.json().get("app") == "Mewada Mart"


def test_login_admin(s):
    r = s.post(f"{API}/auth/login", json=ADMIN)
    assert r.status_code == 200
    d = r.json()
    assert d["token_type"] == "bearer"
    assert d["user"]["role"] == "admin"
    assert "access_token" in d


def test_login_seller(s):
    r = s.post(f"{API}/auth/login", json=SELLER)
    assert r.status_code == 200
    assert r.json()["user"]["role"] == "seller"
    assert r.json()["user"]["kyc_status"] == "approved"


def test_login_customer(s):
    r = s.post(f"{API}/auth/login", json=CUSTOMER)
    assert r.status_code == 200
    assert r.json()["user"]["role"] == "customer"


def test_login_invalid(s):
    r = s.post(f"{API}/auth/login", json={"email": "admin@mewadamart.com", "password": "wrong"})
    assert r.status_code == 401


def test_me_requires_token(s):
    r = s.get(f"{API}/auth/me")
    assert r.status_code == 401


def test_me_with_token(s, customer_token):
    tok, _ = customer_token
    r = s.get(f"{API}/auth/me", headers=H(tok))
    assert r.status_code == 200
    assert r.json()["email"] == CUSTOMER["email"]


# ---------- Registration & validation ----------
def test_register_customer(s):
    email = f"TEST_cust_{uuid.uuid4().hex[:8]}@ex.com"
    r = s.post(f"{API}/auth/register", json={
        "email": email, "password": "Pass@123", "name": "Test Cust", "role": "customer"
    })
    assert r.status_code == 200
    j = r.json()
    assert j["user"]["role"] == "customer"
    assert j["user"].get("kyc_status") in (None,)


def test_register_seller_bad_aadhaar(s):
    r = s.post(f"{API}/auth/register", json={
        "email": f"TEST_s_{uuid.uuid4().hex[:6]}@ex.com",
        "password": "Pass@123", "name": "Seller X", "role": "seller",
        "store_name": "S", "aadhaar": "12345", "pan": "ABCDE1234F",
    })
    assert r.status_code == 400
    assert "Aadhaar" in r.text


def test_register_seller_bad_pan(s):
    r = s.post(f"{API}/auth/register", json={
        "email": f"TEST_s_{uuid.uuid4().hex[:6]}@ex.com",
        "password": "Pass@123", "name": "Seller Y", "role": "seller",
        "store_name": "S", "aadhaar": "123456789012", "pan": "BADPAN",
    })
    assert r.status_code == 400
    assert "PAN" in r.text


def test_register_seller_ok_pending(s):
    email = f"TEST_seller_{uuid.uuid4().hex[:8]}@ex.com"
    r = s.post(f"{API}/auth/register", json={
        "email": email, "password": "Pass@123", "name": "Pending Seller",
        "role": "seller", "store_name": "PS Store",
        "aadhaar": "999988887777", "pan": "ZYXWV9876A",
    })
    assert r.status_code == 200
    j = r.json()
    assert j["user"]["role"] == "seller"
    assert j["user"]["kyc_status"] == "pending"
    # stash for kyc test
    pytest._pending_seller_email = email
    pytest._pending_seller_id = j["user"]["id"]


def test_register_duplicate(s):
    r = s.post(f"{API}/auth/register", json={
        "email": ADMIN["email"], "password": "Pass@123", "name": "X", "role": "customer"
    })
    assert r.status_code == 400


# ---------- Public catalog ----------
def test_categories(s):
    r = s.get(f"{API}/categories")
    assert r.status_code == 200
    cats = r.json()
    assert len(cats) >= 5
    assert any(c["id"] == "cat-fashion" for c in cats)


def test_products_public(s):
    r = s.get(f"{API}/products")
    assert r.status_code == 200
    items = r.json()
    assert isinstance(items, list) and len(items) > 0
    pytest._some_product = items[0]


# ---------- Cart & checkout ----------
def test_cart_flow(s, customer_token):
    tok, _ = customer_token
    prod = pytest._some_product
    # add
    r = s.post(f"{API}/cart/add", headers=H(tok), json={"product_id": prod["id"], "qty": 2})
    assert r.status_code == 200
    # get
    r = s.get(f"{API}/cart", headers=H(tok))
    assert r.status_code == 200
    c = r.json()
    assert c["total"] > 0
    assert any(i["product_id"] == prod["id"] for i in c["items"])
    # remove
    r = s.post(f"{API}/cart/remove", headers=H(tok), json={"product_id": prod["id"], "qty": 2})
    assert r.status_code == 200
    r = s.get(f"{API}/cart", headers=H(tok))
    assert r.json()["total"] == 0


def test_checkout_creates_order(s, customer_token):
    tok, _ = customer_token
    prod = pytest._some_product
    s.post(f"{API}/cart/add", headers=H(tok), json={"product_id": prod["id"], "qty": 1})
    r = s.post(f"{API}/checkout", headers=H(tok),
               json={"address": "Test 123", "phone": "9999999999", "payment_method": "mock_card"})
    assert r.status_code == 200, r.text
    o = r.json()
    assert o["payment_status"] == "paid"
    assert o["payment_txn"].startswith("MOCK-")
    assert o["status"] == "placed"
    pytest._order_id = o["id"]
    # cart cleared
    c = s.get(f"{API}/cart", headers=H(tok)).json()
    assert c["total"] == 0


def test_checkout_empty_cart(s, customer_token):
    tok, _ = customer_token
    r = s.post(f"{API}/checkout", headers=H(tok),
               json={"address": "x", "phone": "9", "payment_method": "mock_card"})
    assert r.status_code == 400


def test_orders_customer_own(s, customer_token):
    tok, _ = customer_token
    r = s.get(f"{API}/orders", headers=H(tok))
    assert r.status_code == 200
    orders = r.json()
    assert any(o["id"] == pytest._order_id for o in orders)


def test_orders_seller_scope(s, seller_token):
    tok, u = seller_token
    r = s.get(f"{API}/orders", headers=H(tok))
    assert r.status_code == 200
    for o in r.json():
        assert u["id"] in o.get("seller_ids", [])


def test_order_status_seller(s, seller_token):
    tok, _ = seller_token
    r = s.post(f"{API}/orders/{pytest._order_id}/status",
               headers=H(tok), json={"status": "shipped"})
    assert r.status_code == 200
    assert r.json()["status"] == "shipped"


# ---------- Returns ----------
def test_returns_flow(s, customer_token):
    tok, _ = customer_token
    r = s.post(f"{API}/returns", headers=H(tok),
               json={"order_id": pytest._order_id, "reason": "damaged"})
    assert r.status_code == 200
    assert r.json()["status"] == "requested"
    r2 = s.get(f"{API}/returns", headers=H(tok))
    assert r2.status_code == 200
    assert any(x["order_id"] == pytest._order_id for x in r2.json())


# ---------- Admin ----------
def test_admin_dashboard(s, admin_token):
    r = s.get(f"{API}/admin/dashboard", headers=H(admin_token))
    assert r.status_code == 200
    d = r.json()
    for k in ("users_count", "sellers_count", "pending_kyc", "orders_count", "products_count", "revenue"):
        assert k in d


def test_admin_list_pending_sellers(s, admin_token):
    r = s.get(f"{API}/admin/sellers?status_filter=pending", headers=H(admin_token))
    assert r.status_code == 200
    sellers = r.json()
    ids = [x["id"] for x in sellers]
    assert getattr(pytest, "_pending_seller_id", None) in ids


def test_admin_kyc_approve(s, admin_token):
    sid = pytest._pending_seller_id
    r = s.post(f"{API}/admin/sellers/{sid}/kyc", headers=H(admin_token),
               json={"approve": True, "note": "ok"})
    assert r.status_code == 200
    assert r.json()["kyc_status"] == "approved"


# ---------- Seller product mgmt ----------
def test_seller_dashboard(s, seller_token):
    tok, _ = seller_token
    r = s.get(f"{API}/seller/dashboard", headers=H(tok))
    assert r.status_code == 200
    d = r.json()
    assert d["kyc_status"] == "approved"
    assert "products_count" in d


def test_seller_create_delete_product(s, seller_token):
    tok, _ = seller_token
    r = s.post(f"{API}/seller/products", headers=H(tok), json={
        "title": "TEST_ProductAAA", "description": "d", "price": 199.0,
        "category_id": "cat-fashion",
        "image_url": "https://example.com/x.jpg", "stock": 5,
    })
    assert r.status_code == 200, r.text
    pid = r.json()["id"]
    # verify via public GET
    g = s.get(f"{API}/products/{pid}")
    assert g.status_code == 200
    # delete
    d = s.delete(f"{API}/seller/products/{pid}", headers=H(tok))
    assert d.status_code == 200
    g2 = s.get(f"{API}/products/{pid}")
    assert g2.status_code == 404


# ---------- RBAC ----------
def test_rbac_customer_cannot_admin(s, customer_token):
    tok, _ = customer_token
    r = s.get(f"{API}/admin/dashboard", headers=H(tok))
    assert r.status_code == 403


def test_rbac_customer_cannot_seller(s, customer_token):
    tok, _ = customer_token
    r = s.get(f"{API}/seller/dashboard", headers=H(tok))
    assert r.status_code == 403


def test_rbac_seller_cannot_admin(s, seller_token):
    tok, _ = seller_token
    r = s.get(f"{API}/admin/dashboard", headers=H(tok))
    assert r.status_code == 403


def test_rbac_unauth_protected(s):
    for path in ["/cart", "/orders", "/admin/dashboard", "/seller/dashboard"]:
        r = s.get(f"{API}{path}")
        assert r.status_code == 401, f"{path} => {r.status_code}"


def test_seller_no_kyc_cannot_add_product(s):
    # register a fresh pending seller
    email = f"TEST_ns_{uuid.uuid4().hex[:8]}@ex.com"
    reg = s.post(f"{API}/auth/register", json={
        "email": email, "password": "Pass@123", "name": "NoKyc",
        "role": "seller", "store_name": "NK",
        "aadhaar": "111122223333", "pan": "AAAAA1111A",
    }).json()
    tok = reg["access_token"]
    r = s.post(f"{API}/seller/products", headers=H(tok), json={
        "title": "TEST_bad", "description": "d", "price": 10, "category_id": "cat-fashion",
        "image_url": "x", "stock": 1,
    })
    assert r.status_code == 403
