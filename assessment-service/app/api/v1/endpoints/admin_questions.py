from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.persistence.repositories.question_repo import QuestionRepository
from app.infrastructure.persistence.models.question import QuestionModel, QuestionVersionModel
from app.infrastructure.security.jwt import require_role, AuthenticatedUser
from app.domain.enums import QuestionVersionStatus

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
    min_age: int = 10
    max_age: int = 18
    estimated_time: int = 60


class AdminQuestionListItem(BaseModel):
    id: int
    code: str
    content: str
    min_age: int
    max_age: int
    status: str
    is_active: bool


def _list_item(question: QuestionModel) -> AdminQuestionListItem:
    version = question.get_active_version() or question.get_latest_version()
    return AdminQuestionListItem(
        id=question.id,
        code=question.code,
        content=version.content if version else "",
        min_age=version.min_age if version else 0,
        max_age=version.max_age if version else 0,
        status=version.status if version else "MISSING",
        is_active=bool(question.is_active),
    )


@router.get("", response_model=List[AdminQuestionListItem])
async def list_questions(
    user: AuthenticatedUser = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db_session),
) -> List[AdminQuestionListItem]:
    del user
    repo = QuestionRepository(db)
    questions = await repo.query_questions(limit=500, offset=0)
    return [_list_item(question) for question in questions]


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
