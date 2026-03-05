"""
Gamification Router
Handles points economy, badge system, and Rewards Shop.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from pydantic import BaseModel
import datetime

from backend.database import get_db
from backend.models import (
    User, UserTokenLedger, UserBadge, ShopPurchase, ShopItem,
    QuizAttempt, Enrollment
)
from backend.deps import get_current_user, require_role

router = APIRouter(prefix="/gamification", tags=["gamification"])

STAFF_ROLES = ["ADMIN", "HR", "CEO"]

# ── Badge Definitions ────────────────────────────────────────────────────────

BADGE_DEFINITIONS = {

    "steady_learner": {
        "id": "steady_learner",
        "name": "Steady Learner",
        "emoji": "⚖️",
        "description": "Consistent progress with high accuracy.",
        "flavor": "Complete 30 lessons without failing a single exam or quiz.",
        "field": "clean_lesson_streak",
        "threshold": 30,
    },
    "sharp_eye": {
        "id": "sharp_eye",
        "name": "Sharp Eye",
        "emoji": "🔬",
        "description": "Mastering the material on the first attempt.",
        "flavor": "Pass 10 exams on the very first attempt.",
        "field": "first_try_exam_passes",
        "threshold": 10,
    },
}

# ── Default Shop Seed Data ───────────────────────────────────────────────────

DEFAULT_SHOP_ITEMS = [
    # — Tech & Comfort —
    dict(name="Free Coffee", tagline="Redeemable at the company cafeteria. Fuel the mission.", cost=100, item_type="consumable", emoji="☕", color="from-amber-600 to-yellow-500"),
    dict(name="Branded Mug", tagline="Farovon ceramic mug. Keeps your coffee warm, your code clean.", cost=200, item_type="consumable", emoji="🍵", color="from-orange-500 to-amber-600"),
    dict(name="Sticker Pack", tagline="Farovon-themed stickers for your laptop.", cost=150, item_type="consumable", emoji="🏷️", color="from-violet-500 to-purple-600"),
    dict(name="Branded T-Shirt", tagline="100% cotton. Farovon logo on both sides.", cost=800, item_type="consumable", emoji="👕", color="from-indigo-600 to-blue-500"),
    dict(name="Branded Hoodie", tagline="Premium heavyweight hoodie with embroidered logo.", cost=1500, item_type="consumable", emoji="🧥", color="from-gray-800 to-gray-950"),
    dict(name="Notebook + Pen Set", tagline="Hardcover A5 notebook with Farovon branding.", cost=300, item_type="consumable", emoji="📓", color="from-green-600 to-emerald-500"),
    # — Perks —
    dict(name="Amazon Gift Card ($10)", tagline="Digital gift card sent to your registered email.", cost=1000, item_type="consumable", emoji="🎁", color="from-orange-400 to-red-500"),
    dict(name="Context Burst", tagline="Unlock AI-assisted full-course summary + personalized study plan.", cost=500, item_type="consumable", emoji="⚡", color="from-violet-500 to-indigo-600"),
    dict(name="Deep Dark Theme", tagline="Ultra-minimal dark mode for focus.", cost=400, item_type="permanent", emoji="🌑", color="from-gray-800 to-gray-950"),
    dict(name="Cloud Credit Voucher", tagline="$10 cloud credit delivered to your email. One per month.", cost=2000, item_type="monthly", emoji="☁️", color="from-sky-500 to-cyan-500", monthly_limit=1),
    # — Recognition —
    dict(name="Public Shoutout", tagline="Get a shoutout on the company Slack/Teams from HR.", cost=500, item_type="consumable", emoji="📢", color="from-pink-500 to-rose-500"),
    dict(name="Half-Day Off Voucher", tagline="One extra half-day off. Subject to manager approval.", cost=3000, item_type="consumable", emoji="🏖️", color="from-teal-500 to-cyan-600"),
]

def seed_shop_items(db: Session):
    """Called on startup to ensure default items exist if no items yet."""
    count = db.query(ShopItem).count()
    if count == 0:
        for item_data in DEFAULT_SHOP_ITEMS:
            db.add(ShopItem(**item_data))
        db.commit()

# ── Helpers ──────────────────────────────────────────────────────────────────

def get_balance(user_id: str, db: Session) -> int:
    result = db.query(func.sum(UserTokenLedger.delta)).filter(
        UserTokenLedger.user_id == user_id
    ).scalar()
    return result or 0

def award_tokens(user_id: str, delta: int, reason: str, db: Session, meta: dict = None):
    """Award (positive) or deduct (negative) points. Called internally."""
    entry = UserTokenLedger(
        user_id=user_id,
        delta=delta,
        reason=reason,
        metadata_json=meta or {},
    )
    db.add(entry)

def compute_user_stats(user_id: str, db: Session) -> dict:
    """Compute badge progress metrics for a user."""


    enrollments = db.query(Enrollment).filter(Enrollment.user_id == user_id).all()
    all_completed = []
    for e in enrollments:
        all_completed.extend(e.completed_lessons or [])
    total_completed = len(set(all_completed))

    all_attempts = db.query(QuizAttempt).filter(
        QuizAttempt.user_id == user_id
    ).order_by(QuizAttempt.created_at).all()

    seen_lessons = set()
    first_try_passes = 0
    for a in all_attempts:
        if a.lesson_id not in seen_lessons:
            seen_lessons.add(a.lesson_id)
            if a.passed:
                first_try_passes = first_try_passes + 1

    failed_lesson_ids = {a.lesson_id for a in all_attempts if not a.passed}
    clean_lessons = len([lid for lid in set(all_completed) if lid not in failed_lesson_ids])

    return {
        "clean_lesson_streak": clean_lessons,
        "first_try_exam_passes": first_try_passes,
        "total_completed": total_completed,
    }

def check_and_award_badges(user_id: str, db: Session) -> list:
    """Check badge thresholds and create records for newly unlocked badges."""
    stats = compute_user_stats(user_id, db)
    existing = {b.badge_id for b in db.query(UserBadge).filter(UserBadge.user_id == user_id).all()}
    new_badges = []
    for badge_id, defn in BADGE_DEFINITIONS.items():
        if badge_id in existing:
            continue
        if stats.get(defn["field"], 0) >= defn["threshold"]:
            db.add(UserBadge(user_id=user_id, badge_id=badge_id))
            award_tokens(user_id, 200, f"badge_unlock:{badge_id}", db)
            new_badges.append(badge_id)
    return new_badges

# ── Schemas ──────────────────────────────────────────────────────────────────



class ShopItemCreate(BaseModel):
    name: str
    tagline: str
    cost: int
    item_type: str = "consumable"
    emoji: str = "🎁"
    color: str = "from-gray-500 to-gray-700"
    monthly_limit: Optional[int] = None
    stock: Optional[int] = None  # None = unlimited
    is_active: bool = True
    requires_approval: bool = True

class ShopItemUpdate(BaseModel):
    name: Optional[str] = None
    tagline: Optional[str] = None
    cost: Optional[int] = None
    item_type: Optional[str] = None
    emoji: Optional[str] = None
    color: Optional[str] = None
    monthly_limit: Optional[int] = None
    stock: Optional[int] = None
    is_active: Optional[bool] = None
    requires_approval: Optional[bool] = None

# ── Endpoints — Public / Student ─────────────────────────────────────────────

@router.get("/me")
def get_my_gamification(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    balance = get_balance(current_user.id, db)
    stats = compute_user_stats(current_user.id, db)

    owned_badges = {b.badge_id: b.unlocked_at for b in db.query(UserBadge).filter(
        UserBadge.user_id == current_user.id
    ).all()}

    badges_out = []
    for badge_id, defn in BADGE_DEFINITIONS.items():
        progress_value = stats.get(defn["field"], 0)
        badges_out.append({
            **defn,
            "unlocked": badge_id in owned_badges,
            "unlocked_at": owned_badges.get(badge_id),
            "progress": progress_value,
        })



    recent = db.query(UserTokenLedger).filter(
        UserTokenLedger.user_id == current_user.id
    ).order_by(UserTokenLedger.created_at.desc()).limit(10).all()

    return {
        "balance": balance,
        "stats": stats,
        "badges": badges_out,
        "recent_ledger": [
            {"delta": r.delta, "reason": r.reason, "created_at": r.created_at}
            for r in recent
        ],
    }


@router.post("/award")
def award_tokens_endpoint(
    delta: int,
    reason: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if delta <= 0:
        raise HTTPException(status_code=400, detail="delta must be positive")
    award_tokens(current_user.id, delta, reason, db)
    new_badges = check_and_award_badges(current_user.id, db)
    db.commit()
    return {"balance": get_balance(current_user.id, db), "new_badges": new_badges}


@router.get("/badges")
def get_badges(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stats = compute_user_stats(current_user.id, db)
    owned = {b.badge_id for b in db.query(UserBadge).filter(UserBadge.user_id == current_user.id).all()}
    return [
        {
            **defn,
            "unlocked": bid in owned,
            "progress": stats.get(defn["field"], 0),
        }
        for bid, defn in BADGE_DEFINITIONS.items()
    ]


@router.get("/shop")
def get_shop(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Shop catalog with purchase eligibility."""
    balance = get_balance(current_user.id, db)
    now = datetime.datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    items = db.query(ShopItem).filter(ShopItem.is_active.is_(True)).order_by(ShopItem.cost).all()
    result = []
    for item in items:
        monthly_count = 0
        if item.monthly_limit:
            monthly_count = db.query(ShopPurchase).filter(
                ShopPurchase.user_id == current_user.id,
                ShopPurchase.item_id == str(item.id),
                ShopPurchase.created_at >= month_start,
            ).count()

        already_owned = False
        if item.item_type == "permanent":
            already_owned = db.query(ShopPurchase).filter(
                ShopPurchase.user_id == current_user.id,
                ShopPurchase.item_id == str(item.id),
            ).first() is not None

        # Stock availability: stock − count of all PENDING purchases for this item
        pending_count = 0
        available_stock = None
        out_of_stock = False
        if item.stock is not None:
            pending_count = db.query(ShopPurchase).filter(
                ShopPurchase.item_id == str(item.id),
                ShopPurchase.status == "PENDING",
            ).count()
            available_stock = max(0, item.stock - pending_count)
            out_of_stock = available_stock == 0

        result.append({
            "id": item.id,
            "name": item.name,
            "tagline": item.tagline,
            "cost": item.cost,
            "type": item.item_type,
            "emoji": item.emoji,
            "color": item.color,
            "monthly_limit": item.monthly_limit,
            "requires_approval": item.requires_approval,
            "stock": item.stock,
            "available_stock": available_stock,
            "out_of_stock": out_of_stock,
            "can_afford": balance >= item.cost,
            "already_owned": already_owned,
            "monthly_purchases_this_month": monthly_count,
            "monthly_limit_reached": item.monthly_limit is not None and monthly_count >= item.monthly_limit,
        })

    return {"balance": balance, "items": result}


@router.post("/shop/purchase/{item_id}")
def purchase_item(item_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(ShopItem).filter(ShopItem.id == item_id, ShopItem.is_active.is_(True)).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    balance = get_balance(current_user.id, db)
    if balance < item.cost:
        raise HTTPException(status_code=400, detail=f"Insufficient points. Balance: {balance}, Cost: {item.cost}")

    now = datetime.datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    if item.item_type == "permanent":
        already = db.query(ShopPurchase).filter(
            ShopPurchase.user_id == current_user.id,
            ShopPurchase.item_id == str(item_id),
        ).first()
        if already:
            raise HTTPException(status_code=400, detail="You already own this item.")

    if item.monthly_limit:
        count = db.query(ShopPurchase).filter(
            ShopPurchase.user_id == current_user.id,
            ShopPurchase.item_id == str(item_id),
            ShopPurchase.created_at >= month_start,
        ).count()
        if count >= item.monthly_limit:
            raise HTTPException(status_code=400, detail="Monthly limit reached.")

    # Stock check: count all PENDING purchases to compute available stock
    if item.stock is not None:
        pending_count = db.query(ShopPurchase).filter(
            ShopPurchase.item_id == str(item_id),
            ShopPurchase.status == "PENDING",
        ).count()
        available_stock = item.stock - pending_count
        if available_stock <= 0:
            raise HTTPException(status_code=400, detail="This item is out of stock.")

    award_tokens(current_user.id, -item.cost, f"shop_purchase:{item.name}", db, {"item_id": item_id})
    status = "PENDING" if item.requires_approval else "APPROVED"
    # For items without approval requirement, decrement stock immediately on purchase
    if status == "APPROVED" and item.stock is not None:
        item.stock = max(0, item.stock - 1)
    purchase = ShopPurchase(user_id=current_user.id, item_id=str(item_id), cost=item.cost, status=status)
    db.add(purchase)
    db.commit()
    return {"success": True, "item_name": item.name, "status": status, "new_balance": get_balance(current_user.id, db)}

@router.get("/shop/my-requests")
def get_my_shop_requests(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """User's purchase history and request statuses."""
    purchases = db.query(ShopPurchase).filter(
        ShopPurchase.user_id == current_user.id
    ).order_by(ShopPurchase.created_at.desc()).all()

    item_ids = {int(p.item_id) for p in purchases if p.item_id.isdigit()}
    items = {i.id: i for i in db.query(ShopItem).filter(ShopItem.id.in_(item_ids)).all()}

    res = []
    for p in purchases:
        item = items.get(int(p.item_id)) if p.item_id.isdigit() else None
        res.append({
            "id": p.id,
            "item_name": item.name if item else "Unknown Item",
            "emoji": item.emoji if item else "❓",
            "color": item.color if item else "from-gray-500 to-gray-700",
            "cost": p.cost,
            "status": p.status,
            "review_note": p.review_note,
            "created_at": p.created_at
        })
    return res





# ── Endpoints — HR/CEO Shop Management ──────────────────────────────────────

@router.get("/admin/shop")
def admin_get_shop(
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    """All shop items (including inactive) for HR/CEO management."""
    items = db.query(ShopItem).order_by(ShopItem.cost).all()
    result = []
    for item in items:
        pending_count = 0
        available_stock = None
        if item.stock is not None:
            pending_count = db.query(ShopPurchase).filter(
                ShopPurchase.item_id == str(item.id),
                ShopPurchase.status == "PENDING",
            ).count()
            available_stock = max(0, item.stock - pending_count)
        result.append({
            "id": item.id,
            "name": item.name,
            "tagline": item.tagline,
            "cost": item.cost,
            "item_type": item.item_type,
            "emoji": item.emoji,
            "color": item.color,
            "monthly_limit": item.monthly_limit,
            "stock": item.stock,
            "available_stock": available_stock,
            "is_active": item.is_active,
            "requires_approval": item.requires_approval,
            "created_at": item.created_at,
        })
    return result


@router.post("/admin/shop")
def admin_create_shop_item(
    item_in: ShopItemCreate,
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    """HR/CEO: create a new shop item."""
    item = ShopItem(**item_in.model_dump(), created_by=current_user.id)
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "name": item.name}


@router.put("/admin/shop/{item_id}")
def admin_update_shop_item(
    item_id: int,
    updates: ShopItemUpdate,
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    """HR/CEO: update a shop item."""
    item = db.query(ShopItem).filter(ShopItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    for field, value in updates.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    db.commit()
    return {"success": True}


@router.delete("/admin/shop/{item_id}")
def admin_delete_shop_item(
    item_id: int,
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    """HR/CEO: permanently remove a shop item."""
    item = db.query(ShopItem).filter(ShopItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    return {"success": True}

@router.get("/admin/requests")
def admin_get_shop_requests(
    status: Optional[str] = None,
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    """List shop requests for HR/CEO approval."""
    q = db.query(ShopPurchase)
    if status is not None:
        q = q.filter(ShopPurchase.status == status)
    
    purchases = q.order_by(ShopPurchase.created_at.desc()).all()
    
    user_ids = {p.user_id for p in purchases}
    users = {u.id: u for u in db.query(User).filter(User.id.in_(user_ids)).all()}
    
    item_ids = {int(p.item_id) for p in purchases if p.item_id.isdigit()}
    items = {i.id: i for i in db.query(ShopItem).filter(ShopItem.id.in_(item_ids)).all()}

    res = []
    for p in purchases:
        u = users.get(p.user_id)
        i = items.get(int(p.item_id)) if p.item_id.isdigit() else None
        res.append({
            "id": p.id,
            "user": {"id": u.id, "name": u.name, "email": u.email} if u else None,
            "item": {"id": i.id, "name": i.name, "emoji": i.emoji} if i else None,
            "cost": p.cost,
            "status": p.status,
            "reviewed_by": p.reviewed_by,
            "reviewed_at": p.reviewed_at,
            "review_note": p.review_note,
            "created_at": p.created_at
        })
    return res

class RequestActionInput(BaseModel):
    review_note: Optional[str] = None

@router.post("/admin/requests/{purchase_id}/approve")
def admin_approve_request(
    purchase_id: int,
    action: RequestActionInput,
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    purchase = db.query(ShopPurchase).filter(ShopPurchase.id == purchase_id).first()
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    if purchase.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Cannot approve {purchase.status} request")

    purchase.status = "APPROVED"
    purchase.reviewed_by = current_user.id
    purchase.reviewed_at = datetime.datetime.utcnow()
    purchase.review_note = action.review_note

    # Permanently decrement stock now that the item is confirmed fulfilled
    if purchase.item_id.isdigit():
        item = db.query(ShopItem).filter(ShopItem.id == int(purchase.item_id)).first()
        if item and item.stock is not None:
            item.stock = max(0, item.stock - 1)

    db.commit()
    return {"success": True}

@router.post("/admin/requests/{purchase_id}/reject")
def admin_reject_request(
    purchase_id: int,
    action: RequestActionInput,
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    purchase = db.query(ShopPurchase).filter(ShopPurchase.id == purchase_id).first()
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    if purchase.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Cannot reject {purchase.status} request")

    purchase.status = "REJECTED"
    purchase.reviewed_by = current_user.id
    purchase.reviewed_at = datetime.datetime.utcnow()
    purchase.review_note = action.review_note
    
    # Refund the points
    award_tokens(purchase.user_id, purchase.cost, f"refund:{purchase_id}", db)
    
    db.commit()
    return {"success": True}

@router.get("/admin/shop-analytics")
def admin_get_shop_analytics(
    current_user: User = Depends(require_role(STAFF_ROLES)),
    db: Session = Depends(get_db)
):
    approved_count = db.query(ShopPurchase).filter(ShopPurchase.status == "APPROVED").count()
    rejected_count = db.query(ShopPurchase).filter(ShopPurchase.status == "REJECTED").count()
    pending_count = db.query(ShopPurchase).filter(ShopPurchase.status == "PENDING").count()
    
    # Calculate total spent safely
    total_spent_raw = db.query(func.sum(ShopPurchase.cost)).filter(ShopPurchase.status == "APPROVED").scalar()
    total_spent = int(total_spent_raw) if total_spent_raw is not None else 0
    
    # Get top purchased items (approved)
    # Join with ShopItem to get names directly in query if possible, but item_id is String in Purchase
    item_stats = db.query(
        ShopPurchase.item_id,
        func.count(ShopPurchase.id).label("count"),
        func.sum(ShopPurchase.cost).label("revenue")
    ).filter(ShopPurchase.status == "APPROVED").group_by(ShopPurchase.item_id).order_by(func.count(ShopPurchase.id).desc()).limit(5).all()

    top_items = []
    for row in item_stats:
        item_id_str, count, revenue = row
        item = None
        if item_id_str and item_id_str.isdigit():
            item = db.query(ShopItem).filter(ShopItem.id == int(item_id_str)).first()
        
        top_items.append({
            "name": item.name if item else f"Item #{item_id_str}",
            "count": count,
            "revenue": int(revenue) if revenue is not None else 0
        })

    # Recent Purchase History
    recent_purchases = db.query(ShopPurchase).order_by(ShopPurchase.created_at.desc()).limit(15).all()
    history = []
    for p in recent_purchases:
        u = db.query(User).filter(User.id == p.user_id).first()
        item = None
        if p.item_id and p.item_id.isdigit():
            item = db.query(ShopItem).filter(ShopItem.id == int(p.item_id)).first()
            
        history.append({
            "id": p.id,
            "user_name": u.name if u else "Unknown User",
            "item_name": item.name if item else f"Item #{p.item_id}",
            "cost": p.cost,
            "status": p.status,
            "created_at": p.created_at.isoformat()
        })

    return {
        "total_approved": approved_count,
        "total_rejected": rejected_count,
        "total_pending": pending_count,
        "total_points_spent": total_spent,
        "top_items": top_items,
        "history": history
    }
