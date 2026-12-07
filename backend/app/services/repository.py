import os
import re
import base64

from urllib.parse import urlparse, quote

import httpx


GITHUB_API_URL = "https://api.github.com"
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "")

REQUEST_TIMEOUT = 15
MAX_TREE_ENTRIES = 10_000
MAX_FILE_SIZE = 100_000


class RepositoryError(Exception):
    pass

# to parse repository URLs
def parse_repository_url(url: str) -> tuple[str, str]:
    parsed = urlparse(url.strip())

    if (
        parsed.scheme != "https"
        or parsed.netloc.lower() != "github.com"
        or parsed.params
        or parsed.query
        or parsed.fragment
    ):
        raise RepositoryError(
            "Enter a valid HTTPS GitHub repository URL."
        )

    parts = parsed.path.strip("/").split("/")

    if len(parts) != 2:
        raise RepositoryError(
            "URL must point to a repository root."
        )

    owner, repo = parts

    if repo.endswith(".git"):
        repo = repo[:-4]

    if (
        not re.fullmatch(r"[A-Za-z0-9-]+", owner)
        or not re.fullmatch(r"[A-Za-z0-9_.-]+", repo)
        or repo in {".", ".."}
    ):
        raise RepositoryError(
            "Invalid repository owner or name."
        )

    return owner, repo

# to fetch repository contents
def github_request(
    endpoint: str,
    params: dict | None = None
):
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "RepoWaypoint"
    }

    if GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"

    try:
        response = httpx.get(
            f"{GITHUB_API_URL}{endpoint}",
            headers=headers,
            params=params,
            timeout=REQUEST_TIMEOUT,
            follow_redirects=False
        )

    except httpx.TimeoutException as exc:
        raise RepositoryError(
            "GitHub request timed out."
        ) from exc

    except httpx.RequestError as exc:
        raise RepositoryError(
            "Unable to connect to GitHub."
        ) from exc

    if response.status_code == 404:
        raise RepositoryError(
            "GitHub repository or resource not found."
        )

    if response.status_code in (403, 429):
        raise RepositoryError(
            "GitHub access denied or API rate limit reached."
        )

    if response.status_code == 401:
        raise RepositoryError(
            "Invalid GitHub API credentials."
        )

    if response.status_code != 200:
        raise RepositoryError(
            f"GitHub returned HTTP {response.status_code}."
        )

    try:
        return response.json()

    except ValueError as exc:
        raise RepositoryError(
            "Invalid response received from GitHub."
        ) from exc

# to fetch repository metadata
def get_repository_metadata(owner: str, repo: str) -> dict:
    data = github_request(f"/repos/{owner}/{repo}")

    if data.get("private") or data.get("visibility") != "public":
        raise RepositoryError(
            "Only public repositories are supported."
        )

    return {
        "name": data["name"],
        "owner": data["owner"]["login"],
        "full_name": data["full_name"],
        "url": data["html_url"],
        "description": data.get("description") or "",
        "default_branch": data["default_branch"],
        "stars": data["stargazers_count"],
        "forks": data["forks_count"],
        "size_kb": data["size"],
        "primary_language": data.get("language"),
        "created_at": data["created_at"],
        "updated_at": data["updated_at"],
        "archived": data["archived"]
    }

# retrieve programming languages
def get_repository_languages(
    owner: str,
    repo: str
) -> dict[str, int]:

    return github_request(
        f"/repos/{owner}/{repo}/languages"
    )

# r3etrieve repo version
# since a branch could update while we're processing it, we'll fetch the branch's latest commit and use that as the version 
# for accessing files
def get_repository_commit(
    owner: str,
    repo: str,
    branch: str
) -> dict:

    ref = quote(branch, safe="")

    data = github_request(
        f"/repos/{owner}/{repo}/commits/{ref}"
    )

    return {
        "sha": data["sha"],
        "tree_sha": data["commit"]["tree"]["sha"]
    }

# retrieve directory tree
def get_repository_tree(
    owner: str,
    repo: str,
    tree_sha: str
) -> list[dict]:

    data = github_request(
        f"/repos/{owner}/{repo}/git/trees/{tree_sha}",
        params={"recursive": "1"}
    )

    if data.get("truncated"):
        raise RepositoryError(
            "Repository tree is too large to analyze."
        )

    tree = data.get("tree", [])

    if len(tree) > MAX_TREE_ENTRIES:
        raise RepositoryError(
            "Repository exceeds the supported file limit."
        )

    return [
        {
            "path": item["path"],
            "type": item["type"],
            "size": item.get("size", 0),
            "mode": item["mode"]
        }
        for item in tree
    ]

# convert base64-encoded file content to string
def decode_file_content(data: dict) -> str:
    if data.get("size", 0) > MAX_FILE_SIZE:
        raise RepositoryError(
            "File exceeds the supported size limit."
        )

    if data.get("encoding") != "base64":
        raise RepositoryError(
            "Unsupported file encoding."
        )

    try:
        decoded = base64.b64decode(
            data["content"]
        )

        if len(decoded) > MAX_FILE_SIZE:
            raise RepositoryError(
                "File exceeds the supported size limit."
            )

        return decoded.decode("utf-8")

    except (ValueError, KeyError) as exc:
        raise RepositoryError(
            "Unable to decode repository file."
        ) from exc

# retrieve README file
def get_repository_readme(
    owner: str,
    repo: str,
    ref: str
) -> str:

    try:
        data = github_request(
            f"/repos/{owner}/{repo}/readme",
            params={"ref": ref}
        )

    except RepositoryError as exc:
        if str(exc) == "GitHub repository or resource not found.":
            return ""
        raise

    return decode_file_content(data)

# retrieve file content
def get_file_content(
    owner: str,
    repo: str,
    path: str,
    ref: str
) -> str:

    encoded_path = quote(path, safe="/")

    data = github_request(
        f"/repos/{owner}/{repo}/contents/{encoded_path}",
        params={"ref": ref}
    )

    if not isinstance(data, dict):
        raise RepositoryError(
            "Expected a file, not a directory."
        )

    if data.get("type") != "file":
        raise RepositoryError(
            "Unsupported repository file type."
        )

    return decode_file_content(data)

# MAIN INGESTION FUNCTION
def get_repository_context(url: str) -> dict:
    owner, repo = parse_repository_url(url)

    metadata = get_repository_metadata(owner, repo)

    commit = get_repository_commit(
        owner,
        repo,
        metadata["default_branch"]
    )

    languages = get_repository_languages(owner, repo)

    tree = get_repository_tree(
        owner,
        repo,
        commit["tree_sha"]
    )

    readme = get_repository_readme(
        owner,
        repo,
        commit["sha"]
    )

    return {
        "metadata": metadata,
        "commit_sha": commit["sha"],
        "languages": languages,
        "tree": tree,
        "readme": readme
    }

