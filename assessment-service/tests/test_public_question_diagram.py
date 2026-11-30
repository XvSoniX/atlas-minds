"""Public question and report contracts stay free of answer keys and IRT item parameters."""
from app.application.dto import AssessmentReportDTO, PublicQuestionDTO, PublicQuestionOptionDTO


def test_public_question_carries_diagram_and_hides_the_key():
    question = PublicQuestionDTO(
        question_id=1,
        question_version_id=2,
        question_type="MULTIPLE_CHOICE",
        content="کدام کارت؟",
        options=[PublicQuestionOptionDTO(key="A", text="خانه")],
        estimated_time=45,
        sequence_number=1,
        diagram="خانه ← گل ← توپ",
    )
    payload = question.model_dump()
    assert payload["diagram"] == "خانه ← گل ← توپ"
    assert "correct_answer" not in payload
    assert "difficulty" not in payload
    assert "discrimination" not in payload
    assert "guessing" not in payload


def test_rule_based_report_has_no_item_key_or_irt_parameters():
    fields = set(AssessmentReportDTO.model_fields)
    assert "report_mode" in fields
    assert "correct_answer" not in fields
    assert "difficulty" not in fields
    assert "discrimination" not in fields
    assert "guessing" not in fields
