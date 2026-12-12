# API endpoint for reports

import json
import logging
import os
import hashlib
import hmac

from datetime import timezone

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
)

from pydantic import BaseModel, Field, ConfigDict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, Report

from app.security import (
    get_current_user,
    require_same_origin,
)

from app.services.repository import (
    RepositoryError,
    parse_repository_url,
)

from app.services.inference import InferenceError

from app.tools.onboarding import (
    generate_onboarding_report,
)


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["reports"])

MAX_REPORT_BYTES = 256 * 1024

# GenerateReportRequest and SaveReportRequest are pydantic models defining what the frontend is allowed to submit
class GenerateReportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    repository_url: str = Field(
        min_length=1,
        max_length=500
    )


class SaveReportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    report: dict
    signature: str = Field(
        min_length=64,
        max_length=64,
        pattern=r"^[0-9a-f]{64}$"
    )

# the same number as a float and as an int were being serialized differently causing mismatch and failing verification.
# this helper normalizes so that issues doesnt happen more.
def normalize_json_numbers(value):
    if isinstance(value, float) and value.is_integer():
        return int(value)

    if isinstance(value, dict):
        return {
            key: normalize_json_numbers(item)
            for key, item in value.items()
        }

    if isinstance(value, list):
        return [
            normalize_json_numbers(item)
            for item in value
        ]

    return value

# serialize reports consistently
def serialize_report(report: dict) -> str:
    try:
        content = json.dumps(
            normalize_json_numbers(report),
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False,
            allow_nan=False,
        )

    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=400,
            detail="Invalid report content."
        ) from exc

    if len(content.encode("utf-8")) > MAX_REPORT_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Report exceeds the supported size limit."
        )

    return content

# generate signature using HMAC to prevent user modifying json content
# modifying report invalidates the signature
def sign_report(content: str, user_id: int) -> str:
    secret = os.getenv("REPORT_SIGNING_KEY", "")

    if not secret:
        logger.error("REPORT_SIGNING_KEY is not configured.")

        raise HTTPException(
            status_code=503,
            detail="Report service is not configured."
        )

    message = f"{user_id}:{content}".encode("utf-8")

    return hmac.new(
        secret.encode("utf-8"),
        message,
        hashlib.sha256
    ).hexdigest()

# endpoint for generating onboarding reports
@router.post("/tools/onboarding/generate")
def generate_report(
    payload: GenerateReportRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_same_origin(request)

    user_id = user.id

    try:
        parse_repository_url(payload.repository_url)

    except RepositoryError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        ) from exc

    # Release the authentication transaction before
    # performing potentially slow network operations.
    db.rollback()

    try:
        report = generate_onboarding_report(
            payload.repository_url
        )

    except RepositoryError as exc:
        raise HTTPException(
            status_code=502,
            detail=str(exc)
        ) from exc

    except InferenceError as exc:
        logger.warning("Report inference failed: %s", exc)

        raise HTTPException(
            status_code=502,
            detail="Unable to generate the AI overview."
        ) from exc

    # Verify that the session is still valid after inference.
    current_user = get_current_user(request, db)

    if current_user.id != user_id:
        raise HTTPException(
            status_code=401,
            detail="Session is no longer valid."
        )

    content = serialize_report(report)

    signature = sign_report(
        content,
        user_id
    )

    return {
        "report": report,
        "signature": signature,
    }

# generating a report does not save it
# here is the endpoint for saving reports
@router.post("/reports", status_code=201)
def save_report(
    payload: SaveReportRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_same_origin(request)

    content = serialize_report(payload.report)

    expected_signature = sign_report(
        content,
        user.id
    )

    if not hmac.compare_digest(
        payload.signature,
        expected_signature
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid or modified report."
        )

    repository_url = payload.report["repository"]["url"]

    report = Report(
        user_id=user.id,
        repository_url=repository_url,
        content=content,
    )

    db.add(report)
    db.commit()
    db.refresh(report)

    return {
        "id": report.id,
        "repository_url": report.repository_url,
        "created_at": report.created_at.replace(
            tzinfo=timezone.utc
        ).isoformat(),
    }

# list reports for an authenticated user
@router.get("/reports")
def list_reports(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reports = db.scalars(
        select(Report)
        .where(Report.user_id == user.id)
        .order_by(
            Report.created_at.desc(),
            Report.id.desc()
        )
        .limit(100)
    ).all()

    return [
        {
            "id": report.id,
            "repository_url": report.repository_url,
            "created_at": report.created_at.replace(
                tzinfo=timezone.utc
            ).isoformat(),
        }
        for report in reports
    ]

# retrieve an individual report by report_id
## helper funct to retrieve a report owned by a specific user
def get_owned_report(
    report_id: int,
    user_id: int,
    db: Session
) -> Report:

    report = db.scalar(
        select(Report).where(
            Report.id == report_id,
            Report.user_id == user_id
        )
    )

    # if the report is owned by another user, it should not be known to exist, so return a 404 instead of a permission error
    if report is None:
        raise HTTPException(
            status_code=404,
            detail="Report not found."
        )

    return report

## endpoint for specific report retrieval
@router.get("/reports/{report_id}")
def retrieve_report(
    report_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = get_owned_report(
        report_id,
        user.id,
        db
    )

    return {
        "id": report.id,
        "repository_url": report.repository_url,
        "created_at": report.created_at.replace(
            tzinfo=timezone.utc
        ).isoformat(),
        "report": json.loads(report.content),
    }

# endpoint to delete a report by id
@router.delete("/reports/{report_id}")
def delete_report(
    report_id: int,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_same_origin(request)

    report = get_owned_report(
        report_id,
        user.id,
        db
    )

    db.delete(report)
    db.commit()

    return {
        "message": "Report deleted."
    }