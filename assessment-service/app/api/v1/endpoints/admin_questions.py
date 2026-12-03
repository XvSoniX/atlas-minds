import hmac
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel
from typing import Dict, Any, List, Literal, Optional
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.persistence.repositories.question_repo import QuestionRepository
from app.infrastructure.persistence.models.question import QuestionModel, QuestionVersionModel
from app.infrastructure.security.jwt import (
    AuthenticatedUser,
    require_any_role,
    require_role,
    security_scheme,
    token_verifier,
)
from app.domain.enums import QuestionVersionStatus
from app.api.v1.endpoints.assessments import require_current_clinical_role

router = APIRouter(prefix="/assessments/admin/questions", tags=["Question Administration"])


class CreateQuestionRequest(BaseModel):
    code: str
    content: str
    options: List[Dict[str, Any]]
    correct_answer: str
    dimensions: Dict[str, float]
    difficulty: float
    discrimination: float
    guessing: float = 0.25
    min_age: int = 8
    max_age: int = 12
    estimated_time: int = 60


class ReviewSyncRequest(BaseModel):
    question_code: str
    decision: Literal["ACCEPTED", "REJECTED", "NEEDS_REVISION"]
    comment: Optional[str] = None
    target_version: Optional[str] = None


class AdminQuestionListItem(BaseModel):
    id: int
    code: str
    content: str
    diagram: Optional[str] = None
    options: List[Dict[str, Any]] = []
    min_age: int
    max_age: int
    status: str
    is_active: bool
    dimensions: Dict[str, float] = {}


def _list_item(question: QuestionModel) -> AdminQuestionListItem:
    version = question.get_active_version() or question.get_latest_version()
    return AdminQuestionListItem(
        id=question.id,
        code=question.code,
        content=version.content if version else "",
        diagram=getattr(version, "diagram", None) if version else None,
        options=list(version.options or []) if version else [],
        min_age=version.min_age if version else 0,
        max_age=version.max_age if version else 0,
        status=version.status if version else "MISSING",
        is_active=bool(question.is_active),
        dimensions=version.dimensions or {} if version else {},
    )


async def _authorize_sync_caller(
    x_internal_service_token: Optional[str] = Header(default=None, alias="X-Internal-Service-Token"),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
) -> None:
    if settings.INTERNAL_SERVICE_TOKEN and x_internal_service_token and hmac.compare_digest(x_internal_service_token, settings.INTERNAL_SERVICE_TOKEN):
        return
    if credentials and credentials.credentials:
        user = token_verifier.verify_token(credentials.credentials)
        if any(user.has_role(r) for r in ["ADMIN", "COUNSELOR", "CLINIC_MANAGER"]):
            await require_current_clinical_role(user, credentials)
            return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Missing required authority for review sync.",
        )
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing internal service token or authorization header.",
    )


@router.get("", response_model=List[AdminQuestionListItem])
async def list_questions(
    min_age: Optional[int] = Query(default=None, ge=8, le=18),
    max_age: Optional[int] = Query(default=None, ge=8, le=18),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    user: AuthenticatedUser = Depends(
        require_any_role(["ADMIN", "COUNSELOR", "CLINIC_MANAGER"])
    ),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> List[AdminQuestionListItem]:
    await require_current_clinical_role(user, credentials)
    repo = QuestionRepository(db)
    questions = await repo.query_questions(limit=1000, offset=0)
    results: List[AdminQuestionListItem] = []
    for question in questions:
        item = _list_item(question)
        if min_age is not None and item.min_age < min_age:
            continue
        if max_age is not None and item.max_age > max_age:
            continue
        if status_filter is not None and item.status != status_filter:
            continue
        results.append(item)
    return results


@router.post("", status_code=status.HTTP_201_CREATED, response_model=AdminQuestionListItem)
async def create_question(
    request: CreateQuestionRequest,
    user: AuthenticatedUser = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db_session),
) -> AdminQuestionListItem:
    del user
    repo = QuestionRepository(db)
    existing = await repo.get_by_code(request.code.strip())
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Question code already exists")

    option_keys = {str(option.get("key", "")) for option in request.options}
    if request.correct_answer not in option_keys:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="correct_answer must match an option key",
        )

    question = QuestionModel(
        code=request.code.strip(),
        question_type="MULTIPLE_CHOICE",
        is_active=True,
    )
    await repo.create_question(question)
    version = QuestionVersionModel(
        question_id=question.id,
        version=1,
        status=QuestionVersionStatus.PUBLISHED.value,
        content=request.content.strip(),
        question_type="MULTIPLE_CHOICE",
        options=request.options,
        correct_answer=request.correct_answer,
        difficulty=request.difficulty,
        discrimination=request.discrimination,
        guessing=request.guessing,
        min_age=request.min_age,
        max_age=request.max_age,
        estimated_time=request.estimated_time,
        dimensions=request.dimensions,
    )
    await repo.create_version(version)
    await db.commit()
    saved = await repo.get_by_id(question.id)
    return _list_item(saved)


@router.post("/review-sync", response_model=AdminQuestionListItem)
async def sync_review_decision(
    request: ReviewSyncRequest,
    _: None = Depends(_authorize_sync_caller),
    db: AsyncSession = Depends(get_db_session),
) -> AdminQuestionListItem:
    repo = QuestionRepository(db)
    question = await repo.get_by_code(request.question_code.strip())
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    version = question.get_latest_version()
    if not version:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question version not found")

    if request.target_version is not None and request.target_version not in {str(version.version), f"{version.version}.0"}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Question version does not match latest version")

    if request.decision == "ACCEPTED":
        question.is_active = True
        version.status = QuestionVersionStatus.PUBLISHED.value
    elif request.decision == "REJECTED":
        question.is_active = False
        version.status = QuestionVersionStatus.ARCHIVED.value
    else:
        question.is_active = False
        version.status = QuestionVersionStatus.DRAFT.value

    await db.commit()
    saved = await repo.get_by_id(question.id)
    return _list_item(saved)


@router.post("/{question_id}/activate", response_model=AdminQuestionListItem)
async def activate_question(
    question_id: int,
    user: AuthenticatedUser = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db_session),
) -> AdminQuestionListItem:
    del user
    repo = QuestionRepository(db)
    question = await repo.get_by_id(question_id)
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    question.is_active = True
    await db.commit()
    saved = await repo.get_by_id(question.id)
    return _list_item(saved)
