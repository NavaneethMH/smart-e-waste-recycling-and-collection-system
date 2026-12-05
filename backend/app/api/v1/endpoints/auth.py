from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from backend.app.core.database import get_db
from backend.app.core.security import verify_password, get_password_hash, create_access_token, decode_access_token
from backend.app.models.models import User
from backend.app.schemas.schemas import UserCreate, UserLogin, UserResponse, TokenResponse, RegisterResponse
from backend.app.services.turnstile_service import require_turnstile

router = APIRouter(prefix="/auth", tags=["Authentication"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

# Pre-computed dummy hash to prevent user enumeration via timing discrepancies
DUMMY_PASSWORD_HASH = "$2b$12$ds0fuwmX4hQmDw6SitQDyO14PLfA2YsTOmeBIqAUS8EODcoi3u7Zu"

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Inactive user",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_roles(allowed_roles: list[str]):
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Requires one of roles {allowed_roles}"
            )
        return current_user
    return role_checker


require_admin = require_roles(["admin"])
require_collector = require_roles(["collector", "admin"])
require_org_admin = require_roles(["org_admin"])
require_org_member = require_roles(["org_admin", "collector"])


def get_current_org_principal(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Extracts and validates organization tenant context for authenticated principal.
    Enforces that:
    1. User has an active organization membership.
    2. The organization exists, is active, and is verified (or pending for profile inspection).
    Returns (user, organization, employee_record).
    """
    from backend.app.models.models import OrganizationEmployee, Organization

    employee = db.query(OrganizationEmployee).filter(
        OrganizationEmployee.user_id == current_user.id,
        OrganizationEmployee.is_active == True
    ).first()

    if not employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User is not affiliated with any active organization"
        )

    organization = db.query(Organization).filter(
        Organization.id == employee.organization_id
    ).first()

    if not organization or not organization.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organization is inactive or does not exist"
        )

    if organization.verification_status == "suspended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organization has been suspended"
        )

    return current_user, organization, employee



@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_turnstile("signup"))],
)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == user_in.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists"
        )
    
    new_user = User(
        full_name=user_in.full_name,
        email=user_in.email,
        phone=user_in.phone,
        password_hash=get_password_hash(user_in.password),
        role="customer"
    )
    db.add(new_user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists"
        )
    db.refresh(new_user)
    response = UserResponse.model_validate(new_user).model_dump()
    response["access_token"] = create_access_token(data={"sub": new_user.id, "role": new_user.role})
    return response


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(require_turnstile("login"))])
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == login_data.email).first()
    
    # Always perform password verification to avoid timing-based enumeration
    target_hash = user.password_hash if user else DUMMY_PASSWORD_HASH
    is_valid_pw = verify_password(login_data.password, target_hash)

    # Reject if user does not exist, password invalid, or user is inactive
    if not user or not is_valid_pw or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(data={"sub": user.id, "role": user.role})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user
