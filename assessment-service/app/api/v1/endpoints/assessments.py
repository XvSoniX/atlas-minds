from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from typing import Dict, Any, List, Optional, Literal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from uuid import UUID
import httpx

from app.config import settings
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.persistence.models.session import AssessmentSessionModel
from app.infrastructure.persistence.models.referral import AssessmentReportReferralModel
from app.infrastructure.persistence.models.payment import AssessmentPaymentModel, PaymentEventModel
from app.infrastructure.persistence.repositories.session_repo import AssessmentSessionRepository
from app.infrastructure.security.jwt import require_role, require_any_role, AuthenticatedUser, security_scheme
from fastapi.security import HTTPAuthorizationCredentials
from app.application.workflow import AssessmentWorkflowOrchestrator
from app.application.dto import (
    StartAssessmentCommand,
    StartAssessmentResultDTO,
    NextQuestionQuery,
    NextQuestionResultDTO,
    SubmitAnswerCommand,
    SubmitAnswerResultDTO,
    SessionSummaryDTO,
    AbilityHistoryResponseDTO,
    AssessmentReportDTO,
)
from app.application.exceptions import (
    ApplicationError,
    SessionNotFoundError,
    SessionAccessForbiddenError,
    SessionNotActiveError,
    SessionExpiredError,
    SessionNotCompletedError,
    ProfileNotFoundError,
    ProfileInactiveError,
    AgeIncompatibleError,
    QuestionVersionNotFoundError,
    QuestionNotOfferedError,
    DuplicateAnswerError,
    IdempotencyConflictError,
    NoEligibleQuestionsError,
    ReportNotFoundError,
    ReportPendingReviewError,
    SnapshotNotFoundError,
)
from app.engine.exceptions import (
    EngineError,
    InvalidAnswerPayloadError,
    InvalidOptionError,
    UnsupportedQuestionTypeError,
)

router = APIRouter(prefix="/assessments", tags=["Adaptive Assessments"])


# ==========================================
# Request Schemas
# ==========================================

class StartAssessmentApiRequest(BaseModel):
    """Payload to initiate a new adaptive assessment session."""
    profile_code: str = Field(
        default="TECHNICAL_TALENT_V1",
        description="Target profile code",
        json_schema_extra={"example": "TECHNICAL_TALENT_V1"}
    )
    language: Optional[str] = Field(default="fa", description="Language code")
    student_id: UUID = Field(..., description="Linked child's identifier")
    payment_id: UUID = Field(..., description="Successful payment for this attempt")


class ExplorationPreviewRequest(BaseModel):
    interests: List[Literal["game", "art", "coding", "data", "science", "security", "design"]] = Field(default_factory=list, max_length=7)
    practice_dimensions: List[Literal["logical_reasoning", "algorithmic_thinking", "problem_solving", "spatial_reasoning", "computational_thinking"]] = Field(default_factory=list, max_length=5)
    max_minutes: Optional[int] = Field(default=None, ge=1, le=180)
    available_materials: Optional[List[Literal["paper", "computer", "internet"]]] = Field(default=None, max_length=3)


async def auth_get(path: str, credentials: Optional[HTTPAuthorizationCredentials]):
    if not credentials:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(
                f"{settings.MONOLITH_BASE_URL.rstrip('/')}{path}",
                headers={"Authorization": f"Bearer {credentials.credentials}"},
            )
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="Identity service unavailable")
    if response.status_code in (401, 403, 404):
        raise HTTPException(status_code=response.status_code, detail="Access denied or resource not found")
    if response.status_code != 200:
        raise HTTPException(status_code=503, detail="Identity service request failed")
    try:
        return response.json()
    except ValueError:
        raise HTTPException(status_code=503, detail="Invalid identity service response")


async def child_context(student_id: str, credentials: Optional[HTTPAuthorizationCredentials]):
    try:
        child_id = str(UUID(student_id))
    except ValueError:
        raise HTTPException(status_code=404, detail="Child not found")
    data = await auth_get(f"/api/v1/auth/children/{child_id}/assessment-entry", credentials)
    if not isinstance(data, dict) or data.get("studentId") != child_id or not isinstance(data.get("age"), int):
        raise HTTPException(status_code=503, detail="Invalid identity service response")
    if not data.get("schoolName"):
        data["schoolName"] = "مستقل / آزاد"
    return data


async def authorized_session_student(assessment_id: str, db: AsyncSession, credentials: Optional[HTTPAuthorizationCredentials]):
    session = await AssessmentSessionRepository(db).get_by_id(assessment_id)
    if not session:
        raise HTTPException(status_code=404, detail="Assessment not found")
    await child_context(session.student_id, credentials)
    return session.student_id


async def require_current_clinical_role(user: AuthenticatedUser, credentials: Optional[HTTPAuthorizationCredentials]):
    if user.has_role("ADMIN"):
        return
    applications = await auth_get("/api/v1/auth/role-applications", credentials)
    if not isinstance(applications, list):
        raise HTTPException(status_code=503, detail="Invalid identity service response")
    if not any(isinstance(item, dict) and item.get("status") == "APPROVED"
               and item.get("role") in ("COUNSELOR", "CLINIC_MANAGER") and user.has_role(item["role"])
               for item in applications):
        raise HTTPException(status_code=403, detail="An approved clinical role is required")
    if user.has_role("COUNSELOR") and not user.has_role("CLINIC_MANAGER"):
        membership = await auth_get("/api/v1/auth/clinic-memberships/active", credentials)
        if not isinstance(membership, dict) or membership.get("active") is not True:
            raise HTTPException(status_code=403, detail="An active clinic membership is required")


async def clinical_clinic_ids(user: AuthenticatedUser, credentials: Optional[HTTPAuthorizationCredentials]):
    await require_current_clinical_role(user, credentials)
    if user.has_role("ADMIN"):
        return None
    clinic_ids = set()
    if user.has_role("CLINIC_MANAGER"):
        organizations = await auth_get("/api/v1/auth/organization-applications", credentials)
        if not isinstance(organizations, list):
            raise HTTPException(status_code=503, detail="Invalid identity service response")
        clinic_ids.update(item["id"] for item in organizations if isinstance(item, dict) and item.get("id") and item.get("kind") == "CLINIC" and item.get("status") == "APPROVED")
    if user.has_role("COUNSELOR"):
        memberships = await auth_get("/api/v1/auth/clinic-memberships", credentials)
        if not isinstance(memberships, list):
            raise HTTPException(status_code=503, detail="Invalid identity service response")
        available = await auth_get("/api/v1/auth/available-clinics", credentials)
        if not isinstance(available, list):
            raise HTTPException(status_code=503, detail="Invalid identity service response")
        approved_ids = {item.get("id") for item in available if isinstance(item, dict)}
        clinic_ids.update(item["clinicId"] for item in memberships if isinstance(item, dict) and item.get("status") == "ACTIVE" and item.get("clinicId") in approved_ids)
    return clinic_ids


async def require_report_referral(assessment_id: str, user: AuthenticatedUser, credentials: Optional[HTTPAuthorizationCredentials], db: AsyncSession):
    clinic_ids = await clinical_clinic_ids(user, credentials)
    if clinic_ids is None:
        return
    result = await db.execute(select(AssessmentReportReferralModel.id).where(
        AssessmentReportReferralModel.session_id == assessment_id,
        AssessmentReportReferralModel.clinic_id.in_(clinic_ids),
    ).limit(1))
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=404, detail="Report not found")


class SubmitAnswerApiRequest(BaseModel):
    """Payload to submit student's selected answer."""
    question_version_id: Optional[int] = Field(default=None, description="Question version primary key ID")
    question_id: Optional[int] = Field(default=None, description="Question identifier")
    question_version: Optional[int] = Field(default=None, description="Alternative version number key")
    answer: Dict[str, Any] = Field(
        ...,
        description="Student response payload",
        json_schema_extra={"example": {"selected_option": "B"}}
    )
    response_time_ms: int = Field(
        ...,
        ge=0,
        description="Time spent on the item in milliseconds",
        json_schema_extra={"example": 12500}
    )
    idempotency_key: str = Field(
        ...,
        min_length=1,
        max_length=64,
        description="Client idempotency key for safe retries",
        json_schema_extra={"example": "idemp-8f92b-001"}
    )


# ==========================================
# Exception Translator
# ==========================================

def translate_service_exception(e: Exception) -> HTTPException:
    """Translates domain/application exceptions into standard HTTP exceptions."""
    if isinstance(e, (SessionNotFoundError, ProfileNotFoundError, QuestionVersionNotFoundError, ReportNotFoundError, SnapshotNotFoundError)):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    elif isinstance(e, ReportPendingReviewError):
        return HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"detail": str(e), "code": e.code},
        )
    elif isinstance(e, SessionAccessForbiddenError):
        return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))
    elif isinstance(e, (
        ProfileInactiveError,
        AgeIncompatibleError,
        InvalidAnswerPayloadError,
        InvalidOptionError,
        UnsupportedQuestionTypeError
    )):
        return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))
    elif isinstance(e, (
        SessionNotActiveError,
        SessionExpiredError,
        SessionNotCompletedError,
        QuestionNotOfferedError,
        DuplicateAnswerError,
        IdempotencyConflictError,
        NoEligibleQuestionsError,
    )):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    elif isinstance(e, ApplicationError):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    elif isinstance(e, HTTPException):
        return e
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error")


# ==========================================
# API Endpoints (TASK-029, TASK-031, TASK-032)
# ==========================================

@router.post(
    "/start",
    status_code=status.HTTP_201_CREATED,
    response_model=StartAssessmentResultDTO,
    summary="Start Assessment Session",
    description="Initiates an adaptive testing session for the authenticated student."
)
async def start_assessment(
    request: StartAssessmentApiRequest,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> StartAssessmentResultDTO:
    orchestrator = AssessmentWorkflowOrchestrator(db)
    student_id = str(request.student_id)
    child = await child_context(student_id, credentials)
    if child.get("status") == "INACTIVE":
        raise HTTPException(status_code=409, detail="Student is inactive")
    payment = await db.scalar(select(AssessmentPaymentModel).where(
        AssessmentPaymentModel.id == str(request.payment_id)).with_for_update())
    if not payment or payment.student_id != student_id:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.status != "PAID" or payment.session_id:
        raise HTTPException(status_code=409, detail="Payment is not available for a new assessment")
    if request.profile_code != settings.PROFILE_CODE:
        raise HTTPException(status_code=422, detail="Assessment profile is not available")

    command = StartAssessmentCommand(
        student_id=student_id,
        student_age=child["age"],
        profile_code=request.profile_code,
        school_id=child.get("schoolId"),
        school_name=child.get("schoolName") or "مستقل / آزاد",
    )
    try:
        result = await orchestrator.start_assessment(command)
        payment.session_id = result.session_id
        payment.status = "STARTED"
        db.add(PaymentEventModel(payment_id=payment.id, event_type="ASSESSMENT_STARTED"))
        await db.commit()
        if settings.INTERNAL_SERVICE_TOKEN:
            try:
                async with httpx.AsyncClient(timeout=3.0) as client:
                    await client.post(f"{settings.PAYMENT_SERVICE_BASE_URL.rstrip('/')}/api/v1/payments/internal/{payment.id}/started",
                                      json={"session_id": result.session_id},
                                      headers={"X-Internal-Service-Token": settings.INTERNAL_SERVICE_TOKEN})
            except httpx.HTTPError:
                pass  # The Assessment database remains authoritative for consumed grants.
        return result
    except Exception as e:
        await db.rollback()
        raise translate_service_exception(e)


@router.get(
    "/ability-history",
    status_code=status.HTTP_200_OK,
    response_model=AbilityHistoryResponseDTO,
    summary="Get Ability History",
    description="Retrieves the chronological history of immutable ability snapshots for the authenticated student."
)
async def get_ability_history(
    student_id: UUID = Query(...),
    session_id: Optional[str] = Query(default=None, description="Optional session filter"),
    limit: int = Query(default=50, ge=1, le=100, description="Page limit"),
    offset: int = Query(default=0, ge=0, description="Page offset"),
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> AbilityHistoryResponseDTO:
    orchestrator = AssessmentWorkflowOrchestrator(db)
    await child_context(str(student_id), credentials)
    try:
        return await orchestrator.get_ability_history(
            student_id=str(student_id),
            session_id=session_id,
            limit=limit,
            offset=offset
        )
    except Exception as e:
        raise translate_service_exception(e)


@router.get("/school-status")
async def school_status(
    school_id: UUID,
    user: AuthenticatedUser = Depends(require_role("SCHOOL_MANAGER")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    students = await auth_get(f"/api/v1/auth/schools/{school_id}/students", credentials)
    if not isinstance(students, list) or any(not isinstance(item, dict) or not item.get("id") for item in students):
        raise HTTPException(status_code=503, detail="Invalid identity service response")
    ids = [item["id"] for item in students]
    result = await db.execute(select(AssessmentSessionModel).where(AssessmentSessionModel.student_id.in_(ids)).order_by(AssessmentSessionModel.started_at.desc()))
    latest = {}
    for session in result.scalars():
        latest.setdefault(session.student_id, session.status)
    return [{"student_id": student_id, "status": latest.get(student_id, "NOT_STARTED") if latest.get(student_id) in ("IN_PROGRESS", "COMPLETED") else "NOT_STARTED"} for student_id in ids]


@router.get("/children/{student_id}")
async def child_assessments(
    student_id: UUID,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    await child_context(str(student_id), credentials)
    sessions = await AssessmentSessionRepository(db).get_by_student_id(str(student_id))
    return [{"session_id": session.id, "status": session.status, "started_at": session.started_at,
             "school_id": (session.context_metadata or {}).get("school_id"),
             "school_name": (session.context_metadata or {}).get("school_name")} for session in sessions]


@router.get("/clinical/reports")
async def clinical_reports(
    user: AuthenticatedUser = Depends(require_any_role(["ADMIN", "COUNSELOR", "CLINIC_MANAGER"])),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    clinic_ids = await clinical_clinic_ids(user, credentials)
    query = select(AssessmentSessionModel).where(AssessmentSessionModel.status == "COMPLETED")
    if clinic_ids is not None:
        referred_sessions = select(AssessmentReportReferralModel.session_id).where(AssessmentReportReferralModel.clinic_id.in_(clinic_ids))
        query = query.where(AssessmentSessionModel.id.in_(referred_sessions))
    result = await db.execute(query.order_by(AssessmentSessionModel.completed_at.desc()))
    return [{"session_id": session.id, "student_id": session.student_id,
             "completed_at": session.completed_at,
             "school_id": (session.context_metadata or {}).get("school_id"),
             "school_name": (session.context_metadata or {}).get("school_name")} for session in result.scalars()]


@router.get("/clinical/reports/grouped")
async def grouped_clinical_reports(
    user: AuthenticatedUser = Depends(require_any_role(["ADMIN", "COUNSELOR", "CLINIC_MANAGER"])),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    reports = await clinical_reports(user, credentials, db)
    groups = {}
    for report in reports:
        key = (report["school_id"] or "INDEPENDENT", report["school_name"] or "مستقل / آزاد")
        group = groups.setdefault(key, {"school_id": report["school_id"], "school_name": key[1], "reports": []})
        group["reports"].append(report)
    return list(groups.values())


@router.get(
    "/{assessment_id}",
    status_code=status.HTTP_200_OK,
    response_model=SessionSummaryDTO,
    summary="Get Assessment Session Status",
    description="Retrieves the current status, progress, and cognitive estimation summary."
)
async def get_assessment_status(
    assessment_id: str,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> SessionSummaryDTO:
    orchestrator = AssessmentWorkflowOrchestrator(db)
    student_id = await authorized_session_student(assessment_id, db, credentials)
    try:
        return await orchestrator.get_session_summary(
            session_id=assessment_id,
            student_id=student_id
        )
    except Exception as e:
        raise translate_service_exception(e)


@router.get(
    "/{assessment_id}/next-question",
    status_code=status.HTTP_200_OK,
    response_model=NextQuestionResultDTO,
    summary="Get Next Adaptive Question",
    description="Retrieves the next adaptive question or signals test completion."
)
async def get_next_question(
    assessment_id: str,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> NextQuestionResultDTO:
    orchestrator = AssessmentWorkflowOrchestrator(db)
    student_id = await authorized_session_student(assessment_id, db, credentials)
    query = NextQuestionQuery(
        session_id=assessment_id,
        student_id=student_id,
    )
    try:
        return await orchestrator.get_next_question(query)
    except Exception as e:
        raise translate_service_exception(e)


@router.post(
    "/{assessment_id}/answers",
    status_code=status.HTTP_200_OK,
    response_model=SubmitAnswerResultDTO,
    summary="Submit Question Answer",
    description="Evaluates student response, updates multidimensional ability, and persists answer."
)
async def submit_answer(
    assessment_id: str,
    request: SubmitAnswerApiRequest,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> SubmitAnswerResultDTO:
    orchestrator = AssessmentWorkflowOrchestrator(db)
    student_id = await authorized_session_student(assessment_id, db, credentials)

    q_ver_id = request.question_version_id or request.question_version
    if not q_ver_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Either 'question_version_id' or 'question_version' must be provided."
        )

    command = SubmitAnswerCommand(
        session_id=assessment_id,
        student_id=student_id,
        question_version_id=q_ver_id,
        answer=request.answer,
        response_time_ms=min(max(0, request.response_time_ms), 3_600_000),
        idempotency_key=request.idempotency_key,
    )
    try:
        return await orchestrator.submit_answer(command)
    except Exception as e:
        from app.infrastructure.logging.logger import logger
        logger.error(f"Error in submit_answer endpoint: {e}", exc_info=True)
        raise translate_service_exception(e)


@router.get(
    "/{assessment_id}/report",
    status_code=status.HTTP_200_OK,
    response_model=AssessmentReportDTO,
    summary="Get Assessment Report (TASK-031)",
    description="Generates or retrieves final diagnostic report anchored to the final snapshot."
)
async def get_assessment_report(
    assessment_id: str,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> AssessmentReportDTO:
    orchestrator = AssessmentWorkflowOrchestrator(db)
    student_id = await authorized_session_student(assessment_id, db, credentials)
    try:
        return await orchestrator.get_assessment_report(
            session_id=assessment_id,
            student_id=student_id
        )
    except Exception as e:
        from app.infrastructure.logging.logger import logger
        logger.error(f"Error in get_assessment_report: {e}", exc_info=True)
        raise translate_service_exception(e)


class ReportReferralRequest(BaseModel):
    clinic_id: UUID


@router.get("/{assessment_id}/referrals")
async def report_referrals(
    assessment_id: str,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    await authorized_session_student(assessment_id, db, credentials)
    result = await db.execute(select(AssessmentReportReferralModel.clinic_id).where(AssessmentReportReferralModel.session_id == assessment_id))
    return {"clinic_ids": list(result.scalars())}


@router.post("/{assessment_id}/referrals", status_code=status.HTTP_200_OK)
async def refer_report(
    assessment_id: str,
    request: ReportReferralRequest,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    student_id = await authorized_session_student(assessment_id, db, credentials)
    try:
        await AssessmentWorkflowOrchestrator(db).get_assessment_report(assessment_id, student_id)
    except Exception as error:
        raise translate_service_exception(error)
    clinics = await auth_get("/api/v1/auth/available-clinics", credentials)
    if not isinstance(clinics, list):
        raise HTTPException(status_code=503, detail="Invalid identity service response")
    clinic_id = str(request.clinic_id)
    if not any(isinstance(clinic, dict) and clinic.get("id") == clinic_id for clinic in clinics):
        raise HTTPException(status_code=404, detail="Clinic not found")
    existing = await db.execute(select(AssessmentReportReferralModel.id).where(
        AssessmentReportReferralModel.session_id == assessment_id, AssessmentReportReferralModel.clinic_id == clinic_id,
    ))
    if existing.scalar_one_or_none() is None:
        try:
            async with db.begin_nested():
                db.add(AssessmentReportReferralModel(session_id=assessment_id, clinic_id=clinic_id, shared_by=user.user_id))
                await db.flush()
        except IntegrityError:
            pass
    return {"clinic_id": clinic_id, "status": "SENT"}


@router.post("/{assessment_id}/exploration-preview")
async def preview_exploration(
    assessment_id: str,
    request: ExplorationPreviewRequest,
    user: AuthenticatedUser = Depends(require_role("PARENT")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    from app.application.services.exploration_bundle import build_exploration_bundle

    student_id = await authorized_session_student(assessment_id, db, credentials)
    try:
        report = await AssessmentWorkflowOrchestrator(db).get_assessment_report(assessment_id, student_id)
    except Exception as error:
        raise translate_service_exception(error)
    return build_exploration_bundle(
        report.ability_overview, report.quality_status, report.student_age_at_assessment,
        interests=request.interests, practice_dimensions=request.practice_dimensions,
        max_minutes=request.max_minutes,
        available_materials=set(request.available_materials) if request.available_materials is not None else None,
    )


CLINICAL_REPORT_ROLES = [
    "ADMIN",
    "COUNSELOR",
    "CLINIC_MANAGER",
]


class ApproveReportApiRequest(BaseModel):
    """Optional clinician review payload when approving a report for parents."""
    clinician_notes: Optional[str] = Field(default=None, max_length=2000)


@router.post(
    "/{assessment_id}/clinical-report/approve",
    status_code=status.HTTP_200_OK,
    response_model=AssessmentReportDTO,
    summary="Approve report for parent release",
    description="Marks the rule-based report as approved by a clinical reviewer so parents can view it.",
)
async def approve_clinical_assessment_report(
    assessment_id: str,
    body: Optional[ApproveReportApiRequest] = None,
    user: AuthenticatedUser = Depends(require_any_role(CLINICAL_REPORT_ROLES)),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> AssessmentReportDTO:
    await require_report_referral(assessment_id, user, credentials, db)
    orchestrator = AssessmentWorkflowOrchestrator(db)
    try:
        return await orchestrator.approve_clinical_report(
            session_id=assessment_id,
            reviewer_id=user.user_id,
            clinician_notes=body.clinician_notes if body else None,
        )
    except Exception as e:
        from app.infrastructure.logging.logger import logger
        logger.error(f"Error in approve_clinical_assessment_report: {e}", exc_info=True)
        raise translate_service_exception(e)


@router.get(
    "/{assessment_id}/clinical-report",
    status_code=status.HTTP_200_OK,
    response_model=AssessmentReportDTO,
    summary="Clinical read of the rule-based report",
    description="Same RULE_BASED_ANALYTICAL report for reviewers. Item keys and IRT parameters are not part of this contract.",
)
async def get_clinical_assessment_report(
    assessment_id: str,
    user: AuthenticatedUser = Depends(require_any_role(CLINICAL_REPORT_ROLES)),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
) -> AssessmentReportDTO:
    await require_report_referral(assessment_id, user, credentials, db)
    orchestrator = AssessmentWorkflowOrchestrator(db)
    try:
        return await orchestrator.get_clinical_assessment_report(assessment_id)
    except Exception as e:
        from app.infrastructure.logging.logger import logger
        logger.error(f"Error in get_clinical_assessment_report: {e}", exc_info=True)
        raise translate_service_exception(e)
