import json
import re
import tomllib

from pathlib import PurePosixPath

from app.services.repository import (
    get_repository_context,
    get_file_content,
    RepositoryError,
    MAX_FILE_SIZE,
)

# configuration constants (will be expnaded in the future, this is enough for an MVP)
MAX_IMPORTANT_FILES = 10
MAX_DEPENDENCY_FILES = 4
MAX_SETUP_LENGTH = 3000

IGNORED_DIRECTORIES = {
    ".git",
    ".venv",
    "venv",
    "__pycache__",
    "node_modules",
    "site-packages",
    "vendor",
    "vendored",
    "third_party",
    "third-party",
    "external",
    "dist",
    "build",
    ".next",
    ".nuxt",
    ".cache",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
    ".ipynb_checkpoints",
    "coverage",
    "htmlcov",
}

DEPENDENCY_FILES = {
    "requirements.txt",
    "pyproject.toml",
    "package.json",
}

TECHNOLOGY_INDICATORS = {
    "requirements.txt": "Python",
    "pyproject.toml": "Python",
    "package.json": "Node.js",
    "tsconfig.json": "TypeScript",
    "Dockerfile": "Docker",
    "docker-compose.yml": "Docker Compose",
    "docker-compose.yaml": "Docker Compose",
    "compose.yaml": "Docker Compose",
    "compose.yml": "Docker Compose",
    "Cargo.toml": "Rust",
    "go.mod": "Go",
    "pom.xml": "Maven",
    "build.gradle": "Gradle",
    "Gemfile": "Ruby",
    "composer.json": "PHP",
}

FRAMEWORK_INDICATORS = {
    {
    # Data science and machine learning
    "numpy": "NumPy",
    "pandas": "Pandas",
    "scikit-learn": "scikit-learn",
    "scipy": "SciPy",
    "matplotlib": "Matplotlib",
    "seaborn": "Seaborn",
    "torch": "PyTorch",
    "tensorflow": "TensorFlow",
    "keras": "Keras",
    "transformers": "Hugging Face Transformers",
    "opencv-python": "OpenCV",
    "xgboost": "XGBoost",

    # Notebook environments
    "jupyter": "Jupyter",
    "jupyterlab": "Jupyter",
    "notebook": "Jupyter",
    "ipykernel": "Jupyter",

    # Python web frameworks and libraries
    "fastapi": "FastAPI",
    "flask": "Flask",
    "django": "Django",
    "starlette": "Starlette",
    "pydantic": "Pydantic",
    "streamlit": "Streamlit",
    "gradio": "Gradio",
    "httpx": "HTTPX",
    "requests": "Requests",

    # Database tooling
    "sqlalchemy": "SQLAlchemy",
    "psycopg": "PostgreSQL",
    "psycopg2": "PostgreSQL",
    "psycopg2-binary": "PostgreSQL",
    "pymongo": "MongoDB",
    "redis": "Redis",
    "alembic": "Alembic",

    # Frontend and JavaScript
    "react": "React",
    "next": "Next.js",
    "vue": "Vue",
    "svelte": "Svelte",
    "@angular/core": "Angular",
    "express": "Express",
    "vite": "Vite",
    "tailwindcss": "Tailwind CSS",
    "typescript": "TypeScript",
    "axios": "Axios",
    "react-router-dom": "React Router",
    "zod": "Zod",

    # Testing
    "pytest": "pytest",
    "vitest": "Vitest",
    "jest": "Jest",
    "@playwright/test": "Playwright",

    # AI tooling
    "openai": "OpenAI SDK",
    "langchain": "LangChain",
    "vllm": "vLLM",
}
}

# filter repo files
def is_ignored_path(path: str) -> bool:
    parts = PurePosixPath(path).parts

    return any(
        part.lower() in IGNORED_DIRECTORIES
        for part in parts
    )


def get_regular_files(tree: list[dict]) -> list[dict]:
    return [
        item
        for item in tree
        if item["type"] == "blob"
        and item["mode"] in {"100644", "100755"}
        and not is_ignored_path(item["path"])
    ]

# calculate repo statistics
def calculate_statistics(tree: list[dict]) -> dict:
    files = get_regular_files(tree)

    directories = [
        item
        for item in tree
        if item["type"] == "tree"
        and not is_ignored_path(item["path"])
    ]

    total_bytes = sum(
        item.get("size", 0)
        for item in files
    )

    return {
        "file_count": len(files),
        "directory_count": len(directories),
        "total_file_bytes": total_bytes,
        "total_file_size_kb": round(
            total_bytes / 1024, 2
        ),
        "total_tree_entries": len(tree),
    }

# calculate language percentages from byte count
def calculate_language_percentages(
    languages: dict[str, int],
) -> dict[str, float]:

    total = sum(languages.values())

    if total <= 0:
        return {}

    return {
        language: (size / total) * 100
        for language, size in sorted(
            languages.items(),
            key=lambda item: item[1],
            reverse=True,
        )
        if size > 0
    }

# detect dependencies
# for MVP we only support 3 formats: Plain text, TOML, and JSON

# normalize deps
def normalize_dependency(requirement: str) -> str | None:
    requirement = requirement.strip()

    if not requirement or requirement.startswith(
        ("#", "-", "git+", "http:", "https:")
    ):
        return None

    match = re.match(
        r"^[A-Za-z0-9][A-Za-z0-9_.-]*",
        requirement
    )

    if not match:
        return None

    return match.group(0).lower()

# parse dep files
def parse_dependencies(
    filename: str,
    content: str
) -> list[str]:

    dependencies = set()

    if filename == "requirements.txt":
        for line in content.splitlines():
            name = normalize_dependency(line)

            if name:
                dependencies.add(name)

    elif filename == "pyproject.toml":
        data = tomllib.loads(content)

        requirements = data.get(
            "project", {}
        ).get("dependencies", [])

        for requirement in requirements:
            name = normalize_dependency(requirement)

            if name:
                dependencies.add(name)

    elif filename == "package.json":
        data = json.loads(content)

        for section in (
            "dependencies",
            "devDependencies",
            "peerDependencies",
        ):
            packages = data.get(section, {})
            dependencies.update(packages.keys())

    return sorted(dependencies)


def extract_dependencies(context: dict) -> dict:
    metadata = context["metadata"]
    files = get_regular_files(context["tree"])

    candidates = [
        item
        for item in files
        if PurePosixPath(item["path"]).name
        in DEPENDENCY_FILES
        and item.get("size", 0) <= MAX_FILE_SIZE
    ]

    candidates.sort(
        key=lambda item: (
            item["path"].count("/"),
            item["path"]
        )
    )

    dependencies = {}
    warnings = []

    for item in candidates[:MAX_DEPENDENCY_FILES]:
        path = item["path"]
        filename = PurePosixPath(path).name

        try:
            content = get_file_content(
                metadata["owner"],
                metadata["name"],
                path,
                context["commit_sha"]
            )

            dependencies[path] = parse_dependencies(
                filename,
                content
            )

        except (RepositoryError, ValueError, TypeError,
                AttributeError) as exc:
            warnings.append(
                f"Could not process {path}: {exc}"
            )

    # limit num of files to limit processing time and GH api usage
    if len(candidates) > MAX_DEPENDENCY_FILES:
        warnings.append(
            "Additional dependency files were omitted."
        )

    return {
        "files": dependencies,
        "packages": sorted({
            package
            for packages in dependencies.values()
            for package in packages
        }),
        "warnings": warnings,
    }

def detect_technologies(
    tree: list[dict],
    packages: list[str]
) -> list[str]:

    technologies = set()

    for item in get_regular_files(tree):
        filename = PurePosixPath(item["path"]).name

        if filename in TECHNOLOGY_INDICATORS:
            technologies.add(
                TECHNOLOGY_INDICATORS[filename]
            )

    for package in packages:
        normalized = package.lower()

        if normalized in FRAMEWORK_INDICATORS:
            technologies.add(
                FRAMEWORK_INDICATORS[normalized]
            )

    for item in get_regular_files(tree):
        path = PurePosixPath(item["path"])
        name = path.name.lower()

        if path.suffix.lower() == ".ipynb":
            technologies.add("Jupyter")

        if name.startswith("dockerfile"):
            technologies.add("Docker")

        if name in {
            "compose.yaml",
            "compose.yml",
            "docker-compose.yaml",
            "docker-compose.yml",
        }:
            technologies.add("Docker Compose")

        if name.startswith("vite.config."):
            technologies.add("Vite")

        if name.startswith("tailwind.config."):
            technologies.add("Tailwind CSS")

        if name.startswith("next.config."):
            technologies.add("Next.js")

        if name == "tsconfig.json":
            technologies.add("TypeScript")

        if name == "pytest.ini":
            technologies.add("pytest")

    return sorted(technologies)

# identify important files

# score files
def score_file(path: str) -> tuple[int, str]:
    if is_ignored_path(path):
        return 0, ""

    file = PurePosixPath(path)

    name = file.name.lower()
    stem = file.stem.lower()
    suffix = file.suffix.lower()

    directories = [
        part.lower()
        for part in file.parts[:-1]
    ]

    depth = len(directories)

    is_test = (
        any(
            part in {"test", "tests", "__tests__"}
            for part in directories
        )
        or name.startswith("test_")
        or name.endswith("_test.py")
        or ".test." in name
        or ".spec." in name
    )

    is_example = any(
        part in {
            "examples",
            "example",
            "samples",
            "sample",
            "tutorial",
            "tutorials",
            "docs_src",
        }
        for part in directories
    )

    is_docs = any(
        part in {"docs", "documentation"}
        for part in directories
    )

    is_source = any(
        part in {
            "src",
            "app",
            "lib",
            "backend",
            "frontend",
            "core",
            "api",
            "services",
            "server",
            "client",
        }
        for part in directories
    )

    # Project documentation
    if stem == "readme" or name == "readme":
        score = 100 if depth == 0 else 65
        reason = "Project documentation"

    elif stem == "contributing":
        score = 90 if depth <= 1 else 65
        reason = "Contribution guidelines"

    # Dependencies and configuration
    elif name in {
        "requirements.txt",
        "pyproject.toml",
        "package.json",
        "cargo.toml",
        "go.mod",
        "pom.xml",
        "build.gradle",
        "gemfile",
        "composer.json",
    }:
        score = 85
        reason = "Project dependencies and configuration"

    # Application deployment
    elif (
        name.startswith("dockerfile")
        or name in {
            "compose.yaml",
            "compose.yml",
            "docker-compose.yml",
            "docker-compose.yaml",
        }
    ):
        score = 80
        reason = "Application deployment configuration"

    # Jupyter notebooks
    elif suffix == ".ipynb":
        score = 85
        reason = "Jupyter notebook containing executable analysis"

    # Application entry points
    elif name in {
        "main.py",
        "app.py",
        "server.py",
        "manage.py",
        "__main__.py",
        "main.ts",
        "main.tsx",
        "main.js",
        "main.jsx",
        "app.tsx",
        "app.jsx",
        "index.ts",
        "index.js",
        "main.go",
        "main.rs",
    }:
        score = 85
        reason = "Potential application entry point"

    # Core modules
    elif stem.strip("_") in {
        "application",
        "applications",
        "api",
        "routing",
        "routes",
        "router",
        "client",
        "server",
        "models",
        "database",
        "config",
        "settings",
        "security",
        "auth",
        "dependencies",
    } and suffix in {
        ".py", ".js", ".jsx", ".ts", ".tsx",
        ".go", ".rs", ".java",
    }:
        score = 75
        reason = "Potential core application component"

    # Package interfaces
    elif name == "__init__.py":
        score = 60
        reason = "Python package interface"

    # Other source files
    elif suffix in {
        ".py", ".js", ".jsx", ".ts", ".tsx",
        ".go", ".rs", ".java", ".c", ".cpp",
        ".cs", ".rb", ".php", ".vue", ".svelte",
    }:
        score = 55 if is_source else 45
        reason = "Application source file"

    else:
        return 0, ""

    # Context-sensitive penalties
    if is_test:
        score = min(score, 30)
        reason = "Automated tests"

    elif is_example:
        score -= 30
        reason = "Example or tutorial code"

    elif is_docs and suffix not in {".md", ".rst"}:
        score -= 20

    # Prefer shallow, easily discoverable files.
    score -= depth * 3

    return max(score, 0), reason

# recommended reading order
def identify_important_files(
    tree: list[dict],
    limit: int = MAX_IMPORTANT_FILES,
) -> list[dict]:

    candidates = []

    for item in get_regular_files(tree):
        score, reason = score_file(item["path"])

        if score <= 0:
            continue

        candidates.append({
            "path": item["path"],
            "reason": reason,
            "score": score,
        })

    candidates.sort(
        key=lambda item: (
            -item["score"],
            item["path"],
        )
    )

    selected = []
    test_count = 0
    example_count = 0

    for item in candidates:
        if item["reason"] == "Automated tests":
            if test_count >= 2:
                continue

            test_count += 1

        if item["reason"] == "Example or tutorial code":
            if example_count >= 1:
                continue

            example_count += 1

        selected.append(item)

        if len(selected) >= limit:
            break

    return selected

# extract setup instructions
SETUP_HEADINGS = {
    "installation",
    "install",
    "getting started",
    "quickstart",
    "quick start",
    "setup",
    "set up",
    "usage",
    "requirements",
    "prerequisites",
    "running locally",
    "local development",
}


def extract_setup_instructions(readme: str) -> str:
    sections = []
    active = False
    active_level = 0
    current = []
    fence = None

    for line in readme.splitlines():
        stripped = line.strip()

        fence_match = re.match(r"^(`{3,}|~{3,})", stripped)

        if fence_match:
            marker = fence_match.group(1)[0]

            if fence is None:
                fence = marker
            elif fence == marker:
                fence = None

            if active:
                current.append(line)

            continue

        heading = None

        if fence is None:
            heading = re.match(
                r"^(#{1,6})\s+(.+)$",
                stripped
            )

        if heading:
            level = len(heading.group(1))
            title = heading.group(2).strip(
                "# "
            ).lower()

            if active and level <= active_level:
                sections.append("\n".join(current))
                current = []
                active = False

            if not active and title in SETUP_HEADINGS:
                active = True
                active_level = level

        if active:
            current.append(line)

    if current:
        sections.append("\n".join(current))

    result = "\n\n".join(sections).strip()

    if len(result) > MAX_SETUP_LENGTH:
        result = (
            result[:MAX_SETUP_LENGTH]
            + "\n\n[Setup instructions truncated.]"
        )

    return result

def get_directory_overview(
    tree: list[dict],
    max_depth: int = 20,
    max_entries: int = 2000,
) -> dict:

    entries = [
        {
            "path": item["path"],
            "type": item["type"],
        }
        for item in tree
        if item["type"] in {"tree", "blob"}
        and not is_ignored_path(item["path"])
        and item["mode"] != "120000"
    ]

    # Prioritize shallow entries so large directories
    # cannot consume the entire entry allowance.
    entries.sort(
        key=lambda item: (
            item["path"].count("/"),
            item["path"].lower(),
        )
    )

    eligible = [
        item for item in entries
        if item["path"].count("/") < max_depth
    ]

    selected = eligible[:max_entries]

    return {
        "entries": selected,
        "truncated": len(selected) < len(entries),
    }

def process_repository_context(context: dict) -> dict:
    tree = context["tree"]

    statistics = calculate_statistics(tree)

    languages = calculate_language_percentages(
        context["languages"]
    )

    dependencies = extract_dependencies(context)

    technologies = detect_technologies(
        tree,
        dependencies["packages"]
    )

    important_files = identify_important_files(tree)

    setup_instructions = extract_setup_instructions(
        context["readme"]
    )

    directory_overview = get_directory_overview(tree)

    return {
        "metadata": context["metadata"],
        "commit_sha": context["commit_sha"],
        "statistics": statistics,
        "languages": languages,
        "dependencies": dependencies["files"],
        "technologies": technologies,
        "important_files": important_files,
        "setup_instructions": setup_instructions,
        "directory_overview": directory_overview,
        "readme": context["readme"],
        "warnings": dependencies["warnings"],
    }

def process_repository(url: str) -> dict:
    context = get_repository_context(url)

    return process_repository_context(context)