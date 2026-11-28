"""FastAPI Web Application for DocuDoctor with interactive multi-language web interface."""

import difflib
from dataclasses import asdict
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse, Response
from pydantic import BaseModel

from docudoctor.languages import (
    Language,
    audit_code_by_language,
    patch_code_by_language,
)
from docudoctor.reporter import generate_markdown_report
from docudoctor.complexity_estimator import analyse_complexity
from docudoctor.style_analyzer import analyze_code_style
from docudoctor.ai_engine import (
    patch_code_with_smart_ai,
    ai_deep_code_review,
    get_effective_api_key,
)

app = FastAPI(title="DocuDoctor Web", version="0.5.0")


class AuditRequest(BaseModel):
    code: str
    language: str = "python"


class FixRequest(BaseModel):
    code: str
    language: str = "python"
    style: str = "google"
    target: Optional[str] = None
    use_ai: bool = False
    api_key: Optional[str] = None


class ReportRequest(BaseModel):
    code: str
    language: str = "python"
    filename: str = "main.py"


class ComplexityRequest(BaseModel):
    code: str
    language: str = "python"


class StyleRequest(BaseModel):
    code: str
    language: str = "python"


class AIReviewRequest(BaseModel):
    code: str
    language: str = "python"
    api_key: Optional[str] = None


_LANG_EXT_MAP = {
    Language.PYTHON: "py",
    Language.C: "c",
    Language.CPP: "cpp",
    Language.JAVA: "java",
    Language.JAVASCRIPT: "js",
    Language.TYPESCRIPT: "ts",
    Language.GO: "go",
    Language.RUST: "rs",
    Language.CSHARP: "cs",
    Language.PHP: "php",
    Language.RUBY: "rb",
    Language.SWIFT: "swift",
    Language.KOTLIN: "kt",
    Language.DART: "dart",
    Language.SCALA: "scala",
    Language.R: "r",
    Language.SQL: "sql",
    Language.BASH: "sh",
    Language.POWERSHELL: "ps1",
    Language.PERL: "pl",
    Language.LUA: "lua",
    Language.HASKELL: "hs",
    Language.ELIXIR: "ex",
    Language.JULIA: "jl",
    Language.SOLIDITY: "sol",
    Language.OBJC: "m",
    Language.GROOVY: "groovy",
    Language.MATLAB: "m",
    Language.HTML: "html",
    Language.CSS: "css",
    Language.YAML: "yml",
    Language.JSON: "json",
}


def _ext_for_lang(lang: Language) -> str:
    return _LANG_EXT_MAP.get(lang, "py")


@app.post("/api/audit")
def api_audit(req: AuditRequest):
    """Audit code for documentation and typing health according to language rules."""
    try:
        lang = Language(req.language.lower())
    except ValueError:
        lang = Language.PYTHON

    try:
        result = audit_code_by_language(req.code, language=lang)
        return result.to_dict()
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/fix")
def api_fix(req: FixRequest):
    """Patch missing documentation into code using Fast AST or Super Smart AI with AST guardrails."""
    try:
        lang = Language(req.language.lower())
    except ValueError:
        lang = Language.PYTHON

    try:
        if req.use_ai:
            patched_code, patched_count, msg = patch_code_with_smart_ai(
                req.code,
                language=lang.value,
                style=req.style,
                api_key=req.api_key,
                target=req.target,
            )
        else:
            patched_code, patched_count = patch_code_by_language(
                req.code, language=lang, style=req.style, target=req.target
            )
            msg = f"Successfully injected {patched_count} docstring(s)!"

        ext = _ext_for_lang(lang)
        orig_lines = req.code.splitlines(keepends=True)
        mod_lines = patched_code.splitlines(keepends=True)
        diff = list(
            difflib.unified_diff(
                orig_lines,
                mod_lines,
                fromfile=f"a/code.{ext}",
                tofile=f"b/code.{ext}",
                lineterm="\n",
            )
        )

        return {
            "patched_code": patched_code,
            "diff": "".join(diff),
            "patched_count": patched_count,
            "message": msg,
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/complexity")
def api_complexity(req: ComplexityRequest):
    """Estimate time and space complexity (Big-O) for each function in the code."""
    try:
        result = analyse_complexity(req.code, language=req.language)
        return {
            "overall_time": result.overall_time,
            "overall_space": result.overall_space,
            "overall_risk": result.overall_risk,
            "summary": result.summary,
            "functions": [
                {
                    "name": f.name,
                    "line": f.line,
                    "time_complexity": f.time_complexity,
                    "space_complexity": f.space_complexity,
                    "time_reason": f.time_reason,
                    "space_reason": f.space_reason,
                    "risk": f.risk,
                }
                for f in result.functions
            ],
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/style")
def api_style(req: StyleRequest):
    """Analyse code style quality — naming, structure, formatting (a.k.a. linting/PEP8)."""
    try:
        result = analyze_code_style(req.code, language=req.language)
        return {
            "style_score": result.style_score,
            "style_grade": result.style_grade,
            "style_label": result.style_label,
            "breakdown": result.breakdown,
            "issues": [
                {
                    "line": i.line,
                    "code": i.code,
                    "message": i.message,
                    "severity": i.severity,
                    "category": i.category,
                }
                for i in result.issues
            ],
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/report")
def api_report(req: ReportRequest):
    """Generate and return a comprehensive GitHub-flavored Markdown audit report."""
    try:
        lang = Language(req.language.lower())
    except ValueError:
        lang = Language.PYTHON

    try:
        result = audit_code_by_language(req.code, language=lang)
        report_md = generate_markdown_report(result, filename=req.filename, language=lang.value)
        return {
            "report": report_md,
            "filename": f"DOCUDOCTOR_REPORT_{req.filename.rsplit('.', 1)[0]}.md",
            "score": result.score,
            "grade": result.grade,
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/ai-review")
def api_ai_review(req: AIReviewRequest):
    """Run semantic AI deep code review for bug risks and optimization tips."""
    try:
        res = ai_deep_code_review(req.code, language=req.language, api_key=req.api_key)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


DOCUDOCTOR_FAVICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#060913"/>
      <stop offset="50%" stop-color="#0b1329"/>
      <stop offset="100%" stop-color="#180b2b"/>
    </linearGradient>
    <linearGradient id="c" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#06b6d4"/>
    </linearGradient>
    <linearGradient id="p" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#c084fc"/>
      <stop offset="100%" stop-color="#9333ea"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#g)" stroke="#22d3ee" stroke-width="2.5" stroke-opacity="0.8"/>
  <path d="M20 22L12 32l8 10" fill="none" stroke="url(#c)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M44 22l8 10-8 10" fill="none" stroke="url(#p)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M22 32h5l3-9 4 18 3-9h5" fill="none" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="32" cy="13" r="3.5" fill="#c084fc"/>
</svg>"""


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    """Serves the official DocuDoctor SVG favicon for the browser title bar & tab."""
    return Response(content=DOCUDOCTOR_FAVICON_SVG, media_type="image/svg+xml")


@app.get("/", response_class=HTMLResponse)
def index():
    """Serves the interactive DocuDoctor single-page web app."""
    return HTML_CONTENT


# The single-page app lives in ./static (index.html + app.css + lang-data.js + app.js).
# It is assembled once at import time into one self-contained HTML document.
_STATIC_DIR = Path(__file__).parent / "static"


def _build_html() -> str:
    """Assemble the web app: index.html with its stylesheet and scripts inlined."""
    page = (_STATIC_DIR / "index.html").read_text(encoding="utf-8")
    css = (_STATIC_DIR / "app.css").read_text(encoding="utf-8")
    js = "\n".join(
        (_STATIC_DIR / name).read_text(encoding="utf-8")
        for name in ("lang-data.js", "app.js")
    )
    return page.replace("<!--INLINE_CSS-->", css).replace("<!--INLINE_JS-->", js)


HTML_CONTENT = _build_html()
