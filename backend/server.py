from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import io
import logging
import uuid
import bcrypt
import jwt as pyjwt
from pathlib import Path
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime, timedelta, timezone
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = os.environ.get('JWT_ALGORITHM', 'HS256')
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.environ.get('ACCESS_TOKEN_EXPIRE_MINUTES', 1440))

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Mewada Mart API")
api = APIRouter(prefix="/api")
bearer = HTTPBearer(auto_error=False)

# ---------- Utils ----------
def now_iso():
    return datetime.now(timezone.utc).isoformat()

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode('utf-8'), bcrypt.gensalt(rounds=12)).decode('utf-8')

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "iat": datetime.now(timezone.utc),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> Optional[dict]:
    try:
        return pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except Exception:
        return None

AADHAAR_RE = re.compile(r'^\d{12}$')
PAN_RE = re.compile(r'^[A-Z]{5}[0-9]{4}[A-Z]$')

# ---------- Models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    role: str = Field(pattern="^(customer|seller)$")
    # seller-only
    store_name: Optional[str] = None
    aadhaar: Optional[str] = None
    pan: Optional[str] = None

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class OTPSendIn(BaseModel):
    phone: str = Field(min_length=10, max_length=15)

class OTPVerifyIn(BaseModel):
    phone: str
    code: str
    name: Optional[str] = None  # required if new user

class RazorpayCreateIn(BaseModel):
    address: str
    phone: str

class RazorpayVerifyIn(BaseModel):
    order_id: str  # our order id
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str

class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str
    role: str
    kyc_status: Optional[str] = None
    store_name: Optional[str] = None

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class CategoryIn(BaseModel):
    name: str
    icon: Optional[str] = "grid"

class ProductIn(BaseModel):
    title: str
    description: str
    price: float
    category_id: str
    image_url: str
    stock: int = 10

class CartItemIn(BaseModel):
    product_id: str
    qty: int = 1

class CheckoutIn(BaseModel):
    address: str
    phone: str
    payment_method: str = "mock_card"

class OrderStatusIn(BaseModel):
    status: str  # placed, shipped, delivered

class ReturnIn(BaseModel):
    order_id: str
    reason: str
    item_product_ids: Optional[List[str]] = None  # if omitted, entire order

class RefundIn(BaseModel):
    note: Optional[str] = None

class KYCDecisionIn(BaseModel):
    approve: bool
    note: Optional[str] = None

# ---------- Auth dependencies ----------
async def get_current_user(cred: HTTPAuthorizationCredentials = Depends(bearer)):
    if not cred:
        raise HTTPException(status_code=401, detail="Missing token")
    payload = decode_token(cred.credentials)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = await db.users.find_one({"id": payload.get("user_id")}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def require_roles(*roles):
    async def checker(user=Depends(get_current_user)):
        if user["role"] not in roles:
            raise HTTPException(status_code=403, detail="Insufficient privileges")
        return user
    return checker

def user_to_out(u: dict) -> UserOut:
    return UserOut(
        id=u["id"], email=u["email"], name=u["name"], role=u["role"],
        kyc_status=u.get("kyc_status"), store_name=u.get("store_name"),
    )

# ---------- Auth routes ----------
@api.post("/auth/register", response_model=TokenOut)
async def register(body: RegisterIn):
    if await db.users.find_one({"email": body.email.lower()}):
        raise HTTPException(status_code=400, detail="Email already registered")

    kyc_status = None
    if body.role == "seller":
        if not body.store_name or not body.aadhaar or not body.pan:
            raise HTTPException(status_code=400, detail="Seller requires store_name, aadhaar, pan")
        if not AADHAAR_RE.match(body.aadhaar):
            raise HTTPException(status_code=400, detail="Invalid Aadhaar (12 digits)")
        if not PAN_RE.match(body.pan.upper()):
            raise HTTPException(status_code=400, detail="Invalid PAN format (e.g., ABCDE1234F)")
        kyc_status = "pending"

    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "email": body.email.lower(),
        "password_hash": hash_password(body.password),
        "name": body.name,
        "role": body.role,
        "created_at": now_iso(),
        "is_active": True,
    }
    if body.role == "seller":
        doc.update({
            "store_name": body.store_name,
            "aadhaar": body.aadhaar,
            "pan": body.pan.upper(),
            "kyc_status": kyc_status,
        })
    await db.users.insert_one(doc)
    token = create_token(uid, body.role)
    user_public = {k: v for k, v in doc.items() if k != "password_hash"}
    return TokenOut(access_token=token, user=user_to_out(user_public))

@api.post("/auth/login", response_model=TokenOut)
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account disabled")
    token = create_token(user["id"], user["role"])
    return TokenOut(access_token=token, user=user_to_out(user))

@api.get("/auth/me", response_model=UserOut)
async def me(user=Depends(get_current_user)):
    return user_to_out(user)

# ---------- OTP Login (Mock — always 123456 in this env) ----------
MOCK_OTP = "123456"

@api.post("/auth/otp/send")
async def otp_send(body: OTPSendIn):
    # Store the OTP with expiry for realism (still always 123456 for demo)
    await db.otps.update_one(
        {"phone": body.phone},
        {"$set": {"code": MOCK_OTP, "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=5)).isoformat()}},
        upsert=True,
    )
    logger.info(f"[MOCK OTP] Phone {body.phone} -> code {MOCK_OTP}")
    return {"ok": True, "mock_hint": f"Use code {MOCK_OTP} (mock mode)"}

@api.post("/auth/otp/verify", response_model=TokenOut)
async def otp_verify(body: OTPVerifyIn):
    rec = await db.otps.find_one({"phone": body.phone})
    if not rec or rec.get("code") != body.code:
        raise HTTPException(status_code=401, detail="Invalid or expired OTP")
    # Find or create customer account keyed by phone
    user = await db.users.find_one({"phone": body.phone})
    if not user:
        uid = str(uuid.uuid4())
        user = {
            "id": uid,
            "phone": body.phone,
            "email": f"{body.phone}@phone.mewadamart.in",
            "password_hash": hash_password(str(uuid.uuid4())),
            "name": body.name or f"User {body.phone[-4:]}",
            "role": "customer",
            "created_at": now_iso(),
            "is_active": True,
        }
        await db.users.insert_one(user)
    await db.otps.delete_one({"phone": body.phone})
    token = create_token(user["id"], user["role"])
    return TokenOut(access_token=token, user=user_to_out(user))

# ---------- Categories & Products (public browse) ----------
@api.get("/categories")
async def list_categories():
    cats = await db.categories.find({}, {"_id": 0}).to_list(500)
    return cats

@api.get("/products")
async def list_products(category_id: Optional[str] = None, q: Optional[str] = None, seller_id: Optional[str] = None):
    filt = {"is_active": True}
    if category_id:
        filt["category_id"] = category_id
    if seller_id:
        filt["seller_id"] = seller_id
    if q:
        filt["title"] = {"$regex": q, "$options": "i"}
    items = await db.products.find(filt, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api.get("/products/{pid}")
async def get_product(pid: str):
    p = await db.products.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Not found")
    return p

# ---------- Seller product management ----------
@api.post("/seller/products")
async def create_product(body: ProductIn, seller=Depends(require_roles("seller"))):
    if seller.get("kyc_status") != "approved":
        raise HTTPException(status_code=403, detail="KYC not approved")
    pid = str(uuid.uuid4())
    doc = {
        "id": pid,
        "seller_id": seller["id"],
        "seller_name": seller.get("store_name") or seller["name"],
        "title": body.title,
        "description": body.description,
        "price": body.price,
        "category_id": body.category_id,
        "image_url": body.image_url,
        "stock": body.stock,
        "is_active": True,
        "created_at": now_iso(),
    }
    await db.products.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.delete("/seller/products/{pid}")
async def delete_product(pid: str, seller=Depends(require_roles("seller"))):
    r = await db.products.delete_one({"id": pid, "seller_id": seller["id"]})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}

@api.get("/seller/dashboard")
async def seller_dashboard(seller=Depends(require_roles("seller"))):
    orders = await db.orders.find({"seller_ids": seller["id"]}, {"_id": 0}).to_list(500)
    total_sales = 0.0
    total_orders = len(orders)
    for o in orders:
        for it in o.get("items", []):
            if it.get("seller_id") == seller["id"]:
                total_sales += it["price"] * it["qty"]
    products_count = await db.products.count_documents({"seller_id": seller["id"]})
    return {
        "kyc_status": seller.get("kyc_status"),
        "total_sales": round(total_sales, 2),
        "total_orders": total_orders,
        "products_count": products_count,
        "recent_orders": orders[-10:][::-1],
    }

# ---------- Cart ----------
@api.get("/cart")
async def get_cart(user=Depends(require_roles("customer"))):
    cart = await db.carts.find_one({"user_id": user["id"]}, {"_id": 0}) or {"user_id": user["id"], "items": []}
    # enrich
    enriched = []
    total = 0.0
    for it in cart.get("items", []):
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if p:
            line = {**it, "product": p, "line_total": p["price"] * it["qty"]}
            total += line["line_total"]
            enriched.append(line)
    return {"items": enriched, "total": round(total, 2)}

@api.post("/cart/add")
async def add_cart(body: CartItemIn, user=Depends(require_roles("customer"))):
    p = await db.products.find_one({"id": body.product_id})
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    cart = await db.carts.find_one({"user_id": user["id"]})
    if not cart:
        await db.carts.insert_one({"user_id": user["id"], "items": [{"product_id": body.product_id, "qty": body.qty}]})
    else:
        items = cart.get("items", [])
        found = False
        for it in items:
            if it["product_id"] == body.product_id:
                it["qty"] += body.qty
                found = True
        if not found:
            items.append({"product_id": body.product_id, "qty": body.qty})
        await db.carts.update_one({"user_id": user["id"]}, {"$set": {"items": items}})
    return {"ok": True}

@api.post("/cart/remove")
async def remove_cart(body: CartItemIn, user=Depends(require_roles("customer"))):
    cart = await db.carts.find_one({"user_id": user["id"]})
    if cart:
        items = [it for it in cart.get("items", []) if it["product_id"] != body.product_id]
        await db.carts.update_one({"user_id": user["id"]}, {"$set": {"items": items}})
    return {"ok": True}

# ---------- Checkout & Orders ----------
def _gen_tracking_number() -> str:
    return f"MEW{uuid.uuid4().hex[:10].upper()}"

@api.post("/payments/razorpay/order")
async def razorpay_create_order(body: RazorpayCreateIn, user=Depends(require_roles("customer"))):
    """Mock Razorpay order creation. In production, calls Razorpay Orders API."""
    cart = await db.carts.find_one({"user_id": user["id"]})
    if not cart or not cart.get("items"):
        raise HTTPException(status_code=400, detail="Cart is empty")
    total = 0.0
    for it in cart["items"]:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if p:
            total += p["price"] * it["qty"]
    rzp_order_id = f"order_MOCK{uuid.uuid4().hex[:14]}"
    # Persist a pending intent so verify can match
    await db.payment_intents.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "razorpay_order_id": rzp_order_id,
        "amount": round(total, 2),
        "address": body.address,
        "phone": body.phone,
        "status": "created",
        "created_at": now_iso(),
    })
    return {
        "razorpay_order_id": rzp_order_id,
        "amount": int(total * 100),  # paise
        "currency": "INR",
        "key_id": "rzp_mock_key",
        "mock_mode": True,
    }

@api.post("/payments/razorpay/verify")
async def razorpay_verify(body: RazorpayVerifyIn, user=Depends(require_roles("customer"))):
    """Mock signature verification. In production, verify HMAC of order_id|payment_id with secret."""
    intent = await db.payment_intents.find_one({"razorpay_order_id": body.razorpay_order_id, "user_id": user["id"]})
    if not intent:
        raise HTTPException(status_code=404, detail="Payment intent not found")
    # In real integration: hmac.new(secret, f"{order_id}|{payment_id}".encode(), sha256).hexdigest() == signature
    if not body.razorpay_signature.startswith("mock_sig_"):
        raise HTTPException(status_code=400, detail="Invalid signature")

    # Build order from cart
    cart = await db.carts.find_one({"user_id": user["id"]})
    if not cart or not cart.get("items"):
        raise HTTPException(status_code=400, detail="Cart is empty")
    items = []; seller_ids = set(); total = 0.0
    for it in cart["items"]:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if not p: continue
        items.append({"product_id": p["id"], "title": p["title"], "price": p["price"],
                      "qty": it["qty"], "image_url": p.get("image_url"), "seller_id": p["seller_id"]})
        seller_ids.add(p["seller_id"]); total += p["price"] * it["qty"]

    oid = str(uuid.uuid4())
    order = {
        "id": oid, "user_id": user["id"], "user_name": user["name"],
        "items": items, "total": round(total, 2),
        "address": intent["address"], "phone": intent["phone"],
        "payment_method": "razorpay",
        "payment_status": "paid",
        "payment_txn": body.razorpay_payment_id,
        "razorpay_order_id": body.razorpay_order_id,
        "status": "placed",
        "seller_ids": list(seller_ids),
        "timeline": [{"status": "placed", "at": now_iso()}],
        "tracking_number": None,
        "created_at": now_iso(),
    }
    await db.orders.insert_one(order)
    await db.payment_intents.update_one({"razorpay_order_id": body.razorpay_order_id}, {"$set": {"status": "paid", "order_id": oid}})
    await db.carts.update_one({"user_id": user["id"]}, {"$set": {"items": []}})
    order.pop("_id", None)
    return order

@api.post("/checkout")
async def checkout(body: CheckoutIn, user=Depends(require_roles("customer"))):
    cart = await db.carts.find_one({"user_id": user["id"]})
    if not cart or not cart.get("items"):
        raise HTTPException(status_code=400, detail="Cart is empty")
    items = []
    seller_ids = set()
    total = 0.0
    for it in cart["items"]:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if not p:
            continue
        line = {
            "product_id": p["id"],
            "title": p["title"],
            "price": p["price"],
            "qty": it["qty"],
            "image_url": p.get("image_url"),
            "seller_id": p["seller_id"],
        }
        seller_ids.add(p["seller_id"])
        total += p["price"] * it["qty"]
        items.append(line)

    oid = str(uuid.uuid4())
    order = {
        "id": oid,
        "user_id": user["id"],
        "user_name": user["name"],
        "items": items,
        "total": round(total, 2),
        "address": body.address,
        "phone": body.phone,
        "payment_method": body.payment_method,
        "payment_status": "paid",  # mock
        "payment_txn": f"MOCK-{uuid.uuid4().hex[:10].upper()}",
        "status": "placed",
        "seller_ids": list(seller_ids),
        "timeline": [{"status": "placed", "at": now_iso()}],
        "created_at": now_iso(),
    }
    await db.orders.insert_one(order)
    await db.carts.update_one({"user_id": user["id"]}, {"$set": {"items": []}})
    order.pop("_id", None)
    return order

@api.get("/orders")
async def my_orders(user=Depends(get_current_user)):
    filt = {}
    if user["role"] == "customer":
        filt["user_id"] = user["id"]
    elif user["role"] == "seller":
        filt["seller_ids"] = user["id"]
    orders = await db.orders.find(filt, {"_id": 0}).sort("created_at", -1).to_list(500)
    return orders

@api.get("/orders/{oid}")
async def get_order(oid: str, user=Depends(get_current_user)):
    o = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not o:
        raise HTTPException(status_code=404, detail="Not found")
    if user["role"] == "customer" and o["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Forbidden")
    if user["role"] == "seller" and user["id"] not in o.get("seller_ids", []):
        raise HTTPException(status_code=403, detail="Forbidden")
    return o

@api.post("/orders/{oid}/status")
async def update_order_status(oid: str, body: OrderStatusIn, user=Depends(require_roles("seller", "admin"))):
    if body.status not in ("placed", "shipped", "delivered", "cancelled"):
        raise HTTPException(status_code=400, detail="Invalid status")
    o = await db.orders.find_one({"id": oid})
    if not o:
        raise HTTPException(status_code=404, detail="Not found")
    if user["role"] == "seller" and user["id"] not in o.get("seller_ids", []):
        raise HTTPException(status_code=403, detail="Forbidden")
    tl = o.get("timeline", [])
    tl.append({"status": body.status, "at": now_iso()})
    update: dict = {"status": body.status, "timeline": tl}
    if body.status == "shipped" and not o.get("tracking_number"):
        update["tracking_number"] = _gen_tracking_number()
    await db.orders.update_one({"id": oid}, {"$set": update})
    return {"ok": True, "status": body.status, "tracking_number": update.get("tracking_number", o.get("tracking_number"))}

# ---------- Returns & Refunds ----------
RETURN_WINDOW_DAYS = 7

async def _calc_refund_amount(order: dict, item_ids: Optional[List[str]]) -> float:
    if not item_ids:
        return float(order.get("total", 0))
    total = 0.0
    for it in order.get("items", []):
        if it["product_id"] in item_ids:
            total += float(it["price"]) * int(it["qty"])
    return round(total, 2)

@api.post("/returns")
async def create_return(body: ReturnIn, user=Depends(require_roles("customer"))):
    o = await db.orders.find_one({"id": body.order_id})
    if not o or o["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Order not found")
    if o.get("status") != "delivered":
        raise HTTPException(status_code=400, detail="Only delivered orders can be returned")
    # Prevent duplicate open return per order
    existing = await db.returns.find_one({"order_id": body.order_id, "status": {"$in": ["requested", "approved", "picked_up"]}})
    if existing:
        raise HTTPException(status_code=400, detail="A return is already in progress for this order")
    # Return window check (based on last delivered timestamp)
    delivered_at = None
    for t in o.get("timeline", []):
        if t.get("status") == "delivered":
            delivered_at = t.get("at")
    if delivered_at:
        try:
            dt = datetime.fromisoformat(delivered_at)
            if datetime.now(timezone.utc) - dt > timedelta(days=RETURN_WINDOW_DAYS):
                raise HTTPException(status_code=400, detail=f"Return window of {RETURN_WINDOW_DAYS} days has passed")
        except ValueError:
            pass
    # Validate items belong to order
    order_pids = {it["product_id"] for it in o.get("items", [])}
    item_ids = body.item_product_ids or list(order_pids)
    invalid = [p for p in item_ids if p not in order_pids]
    if invalid:
        raise HTTPException(status_code=400, detail="Some items do not belong to this order")

    refund_amount = await _calc_refund_amount(o, item_ids)
    rid = str(uuid.uuid4())
    doc = {
        "id": rid,
        "order_id": body.order_id,
        "user_id": user["id"],
        "user_name": user["name"],
        "reason": body.reason,
        "item_product_ids": item_ids,
        "refund_amount": refund_amount,
        "refund_status": "pending",
        "refund_txn": None,
        "status": "requested",
        "timeline": [{"status": "requested", "at": now_iso()}],
        "created_at": now_iso(),
    }
    await db.returns.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/returns")
async def list_returns(status_filter: Optional[str] = Query(None), user=Depends(get_current_user)):
    filt: dict = {}
    if status_filter:
        filt["status"] = status_filter
    if user["role"] == "admin":
        pass
    else:
        filt["user_id"] = user["id"]
    rs = await db.returns.find(filt, {"_id": 0}).sort("created_at", -1).to_list(500)
    return rs

@api.get("/returns/{rid}")
async def get_return(rid: str, user=Depends(get_current_user)):
    r = await db.returns.find_one({"id": rid}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="Not found")
    if user["role"] != "admin" and r["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Forbidden")
    # Enrich with order snapshot
    o = await db.orders.find_one({"id": r["order_id"]}, {"_id": 0})
    r["order"] = o
    return r

@api.post("/returns/{rid}/decision")
async def decide_return(rid: str, body: KYCDecisionIn, _=Depends(require_roles("admin"))):
    r = await db.returns.find_one({"id": rid})
    if not r:
        raise HTTPException(status_code=404, detail="Not found")
    if r.get("status") != "requested":
        raise HTTPException(status_code=400, detail=f"Cannot decide a return in status '{r.get('status')}'")
    new_status = "approved" if body.approve else "rejected"
    tl = r.get("timeline", [])
    tl.append({"status": new_status, "at": now_iso(), "note": body.note})
    update = {"status": new_status, "note": body.note, "timeline": tl}
    if not body.approve:
        update["refund_status"] = "not_applicable"
    await db.returns.update_one({"id": rid}, {"$set": update})
    return {"ok": True, "status": new_status}

@api.post("/returns/{rid}/pickup")
async def mark_pickup(rid: str, _=Depends(require_roles("admin"))):
    r = await db.returns.find_one({"id": rid})
    if not r:
        raise HTTPException(status_code=404, detail="Not found")
    if r.get("status") != "approved":
        raise HTTPException(status_code=400, detail="Return must be approved before pickup")
    tl = r.get("timeline", [])
    tl.append({"status": "picked_up", "at": now_iso()})
    await db.returns.update_one({"id": rid}, {"$set": {"status": "picked_up", "timeline": tl}})
    return {"ok": True, "status": "picked_up"}

@api.post("/returns/{rid}/refund")
async def issue_refund(rid: str, body: RefundIn, _=Depends(require_roles("admin"))):
    r = await db.returns.find_one({"id": rid})
    if not r:
        raise HTTPException(status_code=404, detail="Not found")
    if r.get("status") not in ("approved", "picked_up"):
        raise HTTPException(status_code=400, detail="Return must be approved or picked up before refund")
    if r.get("refund_status") == "refunded":
        raise HTTPException(status_code=400, detail="Refund already issued")
    refund_txn = f"REFUND-MOCK-{uuid.uuid4().hex[:10].upper()}"
    tl = r.get("timeline", [])
    tl.append({"status": "refunded", "at": now_iso(), "note": body.note, "refund_txn": refund_txn})
    await db.returns.update_one({"id": rid}, {"$set": {
        "status": "refunded",
        "refund_status": "refunded",
        "refund_txn": refund_txn,
        "refunded_at": now_iso(),
        "timeline": tl,
    }})
    return {"ok": True, "status": "refunded", "refund_txn": refund_txn, "refund_amount": r.get("refund_amount")}

# ---------- Invoice (PDF) ----------
def _build_invoice_pdf(order: dict, seller_map: dict) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18*mm, rightMargin=18*mm, topMargin=18*mm, bottomMargin=18*mm)
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle('h1', parent=styles['Heading1'], fontSize=22, textColor=colors.HexColor('#E65100'))
    small = ParagraphStyle('small', parent=styles['Normal'], fontSize=9, textColor=colors.HexColor('#666666'))
    label = ParagraphStyle('label', parent=styles['Normal'], fontSize=9, textColor=colors.HexColor('#71717A'))
    val = ParagraphStyle('val', parent=styles['Normal'], fontSize=11)
    story = []

    story.append(Paragraph("Mewada Mart", h1))
    story.append(Paragraph("Tax Invoice / Bill of Supply", small))
    story.append(Spacer(1, 8))

    meta = [
        [Paragraph("Invoice #", label), Paragraph(order["id"][:8].upper(), val),
         Paragraph("Order Date", label), Paragraph(order.get("created_at", "")[:19].replace("T", " "), val)],
        [Paragraph("Payment", label), Paragraph(f"{order.get('payment_method', 'razorpay').upper()} • {order.get('payment_status', 'paid').upper()}", val),
         Paragraph("Txn ID", label), Paragraph(str(order.get("payment_txn", "-")), val)],
    ]
    t = Table(meta, colWidths=[70, 180, 70, 180])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)]))
    story.append(t)
    story.append(Spacer(1, 12))

    story.append(Paragraph("<b>Ship To</b>", val))
    story.append(Paragraph(order.get("user_name", ""), val))
    story.append(Paragraph(order.get("address", ""), small))
    story.append(Paragraph(f"Phone: {order.get('phone', '')}", small))
    if order.get("tracking_number"):
        story.append(Paragraph(f"Tracking: {order['tracking_number']}", small))
    story.append(Spacer(1, 14))

    header = ['#', 'Item', 'Sold by', 'Qty', 'Price', 'Total']
    rows = [header]
    subtotal = 0.0
    for i, it in enumerate(order.get("items", []), start=1):
        line = float(it["price"]) * int(it["qty"])
        subtotal += line
        rows.append([
            str(i),
            Paragraph(str(it.get("title", "")), val),
            Paragraph(seller_map.get(it.get("seller_id"), "-"), small),
            str(it["qty"]),
            f"₹{it['price']}",
            f"₹{round(line, 2)}",
        ])
    tbl = Table(rows, colWidths=[18, 210, 110, 30, 60, 60])
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#F4F4F5')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#18181B')),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#FAFAFA')]),
        ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#E4E4E7')),
        ('ALIGN', (3, 1), (5, -1), 'RIGHT'),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 12))

    summary = [
        ['Subtotal', f"₹{round(subtotal, 2)}"],
        ['Shipping', 'Free'],
        ['Grand Total', f"₹{order.get('total', round(subtotal, 2))}"],
    ]
    st = Table(summary, colWidths=[380, 100])
    st.setStyle(TableStyle([
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
        ('TEXTCOLOR', (0, -1), (-1, -1), colors.HexColor('#E65100')),
        ('FONTSIZE', (0, -1), (-1, -1), 12),
        ('LINEABOVE', (0, -1), (-1, -1), 0.5, colors.HexColor('#E4E4E7')),
        ('TOPPADDING', (0, -1), (-1, -1), 6),
    ]))
    story.append(st)

    story.append(Spacer(1, 24))
    story.append(Paragraph("Thank you for shopping with Mewada Mart!", small))
    story.append(Paragraph("This is a system-generated invoice and does not require a signature.", small))

    doc.build(story)
    return buf.getvalue()

@api.get("/orders/{oid}/invoice")
async def download_invoice(oid: str, user=Depends(get_current_user)):
    o = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not o:
        raise HTTPException(status_code=404, detail="Order not found")
    if user["role"] == "customer" and o["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Forbidden")
    if user["role"] == "seller" and user["id"] not in o.get("seller_ids", []):
        raise HTTPException(status_code=403, detail="Forbidden")
    seller_ids = list({it.get("seller_id") for it in o.get("items", []) if it.get("seller_id")})
    seller_docs = await db.users.find({"id": {"$in": seller_ids}}, {"_id": 0, "id": 1, "store_name": 1, "name": 1}).to_list(100)
    seller_map = {s["id"]: (s.get("store_name") or s.get("name") or "-") for s in seller_docs}
    pdf_bytes = _build_invoice_pdf(o, seller_map)
    filename = f"mewada-invoice-{o['id'][:8]}.pdf"
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )

# ---------- Admin ----------
@api.get("/admin/dashboard")
async def admin_dashboard(_=Depends(require_roles("admin"))):
    users_count = await db.users.count_documents({})
    sellers_count = await db.users.count_documents({"role": "seller"})
    pending_kyc = await db.users.count_documents({"role": "seller", "kyc_status": "pending"})
    orders_count = await db.orders.count_documents({})
    products_count = await db.products.count_documents({})
    orders = await db.orders.find({}, {"_id": 0, "total": 1}).to_list(10000)
    revenue = round(sum(o.get("total", 0) for o in orders), 2)
    return {
        "users_count": users_count,
        "sellers_count": sellers_count,
        "pending_kyc": pending_kyc,
        "orders_count": orders_count,
        "products_count": products_count,
        "revenue": revenue,
    }

@api.get("/admin/sellers")
async def list_sellers(status_filter: Optional[str] = None, _=Depends(require_roles("admin"))):
    filt = {"role": "seller"}
    if status_filter:
        filt["kyc_status"] = status_filter
    sellers = await db.users.find(filt, {"_id": 0, "password_hash": 0}).to_list(500)
    return sellers

@api.post("/admin/sellers/{sid}/kyc")
async def decide_kyc(sid: str, body: KYCDecisionIn, _=Depends(require_roles("admin"))):
    new_status = "approved" if body.approve else "rejected"
    r = await db.users.update_one(
        {"id": sid, "role": "seller"},
        {"$set": {"kyc_status": new_status, "kyc_note": body.note}}
    )
    if r.matched_count == 0:
        raise HTTPException(status_code=404, detail="Seller not found")
    return {"ok": True, "kyc_status": new_status}

@api.get("/admin/orders")
async def admin_orders(_=Depends(require_roles("admin"))):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)

# ---------- Root ----------
@api.get("/")
async def root():
    return {"app": "Mewada Mart", "status": "ok"}

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ---------- Idempotent seeding ----------
DEMO = {
    "admin": {"email": "admin@mewadamart.com", "password": "Admin@123", "name": "Platform Admin", "role": "admin"},
    "seller": {"email": "seller@mewadamart.com", "password": "Seller@123", "name": "Ramesh Mewada", "role": "seller",
               "store_name": "Mewada Fashion Store", "aadhaar": "123456789012", "pan": "ABCDE1234F",
               "kyc_status": "approved"},
    "customer": {"email": "customer@mewadamart.com", "password": "Customer@123", "name": "Priya Sharma", "role": "customer"},
}

CATEGORIES = [
    {"id": "cat-fashion",   "name": "Fashion",     "icon": "shirt"},
    {"id": "cat-beauty",    "name": "Beauty",      "icon": "sparkles"},
    {"id": "cat-home",      "name": "Home Decor",  "icon": "home"},
    {"id": "cat-electronics","name": "Electronics","icon": "phone-portrait"},
    {"id": "cat-grocery",   "name": "Grocery",     "icon": "basket"},
]

SEED_PRODUCTS = [
    {"title": "Minimal White Dress", "price": 1499, "category_id": "cat-fashion",
     "image_url": "https://images.unsplash.com/photo-1666358060494-8b676cc94be7?w=800",
     "description": "Handcrafted minimal white dress, breathable cotton, perfect for summer."},
    {"title": "Styled Casual Outfit", "price": 2299, "category_id": "cat-fashion",
     "image_url": "https://images.unsplash.com/photo-1467043237213-65f2da53396f?w=800",
     "description": "Elegant casual outfit — versatile styling for everyday wear."},
    {"title": "Signature Perfume 50ml", "price": 1899, "category_id": "cat-beauty",
     "image_url": "https://images.pexels.com/photos/27274783/pexels-photo-27274783.jpeg?w=800",
     "description": "Long-lasting signature fragrance with warm floral notes."},
    {"title": "Wooden Decor Ornament", "price": 799, "category_id": "cat-home",
     "image_url": "https://images.pexels.com/photos/11507951/pexels-photo-11507951.jpeg?w=800",
     "description": "Handcrafted minimalist wooden ornament for your living space."},
    {"title": "Premium Cotton Kurta", "price": 1299, "category_id": "cat-fashion",
     "image_url": "https://images.unsplash.com/photo-1758522484646-c8694d1784fa?w=800",
     "description": "Traditional premium cotton kurta with modern minimal cut."},
    {"title": "Wireless Earbuds Pro", "price": 3499, "category_id": "cat-electronics",
     "image_url": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800",
     "description": "Studio-quality wireless earbuds with active noise cancellation."},
]

@app.on_event("startup")
async def seed():
    # ensure indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.products.create_index("id", unique=True)
    await db.orders.create_index("id", unique=True)
    await db.categories.create_index("id", unique=True)

    # Seed demo users idempotently
    for key, u in DEMO.items():
        existing = await db.users.find_one({"email": u["email"]})
        if existing:
            continue
        doc = {
            "id": str(uuid.uuid4()),
            "email": u["email"],
            "password_hash": hash_password(u["password"]),
            "name": u["name"],
            "role": u["role"],
            "created_at": now_iso(),
            "is_active": True,
        }
        if u["role"] == "seller":
            doc.update({
                "store_name": u["store_name"],
                "aadhaar": u["aadhaar"],
                "pan": u["pan"],
                "kyc_status": u["kyc_status"],
            })
        await db.users.insert_one(doc)
        logger.info(f"Seeded {key}: {u['email']}")

    # Seed categories
    for c in CATEGORIES:
        await db.categories.update_one({"id": c["id"]}, {"$setOnInsert": c}, upsert=True)

    # Seed products (linked to demo seller)
    seller = await db.users.find_one({"email": DEMO["seller"]["email"]})
    if seller:
        existing_titles = {p["title"] async for p in db.products.find({}, {"title": 1, "_id": 0})}
        for sp in SEED_PRODUCTS:
            if sp["title"] in existing_titles:
                continue
            doc = {
                "id": str(uuid.uuid4()),
                "seller_id": seller["id"],
                "seller_name": seller["store_name"],
                "title": sp["title"],
                "description": sp["description"],
                "price": sp["price"],
                "category_id": sp["category_id"],
                "image_url": sp["image_url"],
                "stock": 25,
                "is_active": True,
                "created_at": now_iso(),
            }
            await db.products.insert_one(doc)
        logger.info("Seed products ensured")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
