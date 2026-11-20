from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from backend.app.core.database import get_db
from backend.app.models.models import Item, User
from backend.app.schemas.schemas import ItemCreate, ItemResponse
from backend.app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/items", tags=["E-Waste Items"])

@router.post("/", response_model=ItemResponse, status_code=status.HTTP_201_CREATED)
def submit_item(
    item_in: ItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    new_item = Item(
        customer_id=current_user.id,
        item_category=item_in.item_category,
        item_name=item_in.item_name,
        brand=item_in.brand,
        model=item_in.model,
        description=item_in.description,
        weight=item_in.weight,
        quantity=item_in.quantity,
        status="submitted"
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item

@router.get("/", response_model=List[ItemResponse])
def list_items(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role in ["admin", "collector"]:
        items = db.query(Item).all()
    else:
        items = db.query(Item).filter(Item.customer_id == current_user.id).all()
    return items

@router.get("/{item_id}", response_model=ItemResponse)
def get_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if current_user.role not in ["admin", "collector"] and item.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return item
