"""What a lab may name without a source, and how the judge reads text."""

from __future__ import annotations

from app.modules.learn.ai_schemas import ToolDraft
from app.modules.learn.pieces import Report, Source, _check_tools, judge_text

SOURCES = [Source(1, "Blog", "https://blog.example/post", "Try the new Acme evals API.")]


def test_everyday_tools_need_no_source_but_products_do() -> None:
    tools = [
        ToolDraft(tool="Python", cost="free"),
        ToolDraft(tool="A text editor", cost="free"),
        ToolDraft(tool="Your AI assistant", cost="free_tier"),
        ToolDraft(tool="Acme evals API", cost="free_tier"),
        ToolDraft(tool="Zeta Studio", cost="paid"),
    ]
    report = Report(removed=[])
    kept = _check_tools(tools, SOURCES, report)
    assert [t.tool for t in kept] == [
        "Python",
        "A text editor",
        "Your AI assistant",
        "Acme evals API",
    ]
    assert report.removed == ["Zeta Studio: isn't in the sources"]


def test_the_judge_reads_one_kind_of_hyphen_and_space() -> None:
    assert judge_text("Qwen3.5\u20110.8B \u2013 a\u00a0model") == "Qwen3.5-0.8B - a model"


def test_everyday_tools_are_known_however_they_are_written() -> None:
    from app.modules.learn.pieces import is_everyday

    for name in [
        "Python 3.x",
        "A spreadsheet application",
        "An AI assistant (e.g., Claude, ChatGPT)",
        "A text editor (e.g., VS Code)",
        "Your web browser",
        "Python 3.8+",
        "A terminal or command line",
    ]:
        assert is_everyday(name), name
    assert not is_everyday("Python library Zeta")
    assert not is_everyday("FFmpeg")


def test_citations_are_not_placeholders_but_blanks_are() -> None:
    from app.modules.learn.checks import problem

    source = "Use the Acme evals API."
    assert problem("Open the API page, as shown in [1] and [2, 3].", source, []) is None
    assert problem("Write about [your topic] here.", source, []) == "had an unfilled placeholder"


def test_numbers_in_code_are_instructions_but_numbers_in_prose_are_claims() -> None:
    from app.modules.learn.checks import problem

    source = "Use the Acme evals API."
    assert problem("Run `ffmpeg -crf 23 -pix_fmt yuv420p out.mp4`.", source, []) is None
    assert problem("python -m http.server 8000", source, [], prose=False) is None
    assert problem("It costs RM 500 a month.", source, []) is not None
    assert problem("pip install acme==1.2.3", source, [], prose=False) is not None


def test_an_uncited_step_is_checked_against_every_source() -> None:
    from app.modules.learn.ai_schemas import StepDraft
    from app.modules.learn.pieces import _check_steps

    steps = [
        StepDraft(title="Try the Acme evals API", detail="Open it in your browser."),
        StepDraft(title="Pay RM 500", detail="Buy the pro plan."),
    ]
    report = Report(removed=[])
    kept = _check_steps(steps, SOURCES, report)
    assert [s.title for s in kept] == ["Try the Acme evals API"]
    assert report.removed == ["Pay RM 500: used a number not in the sources (500)"]


def test_step_titles_lose_the_numbers_the_page_already_shows() -> None:
    from app.modules.learn.pieces import step_title

    assert step_title("1. Define the task") == "Define the task"
    assert step_title("Step 2: Run it") == "Run it"
    assert step_title("(Optional) Test the verifier") == "(Optional) Test the verifier"
    assert step_title("3D-print the part") == "3D-print the part"
