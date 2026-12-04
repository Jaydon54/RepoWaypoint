# RepoWaypoint

**Find your way through any codebase.**

RepoWaypoint is an AI-powered repository intelligence platform designed to help software developers understand, navigate, evaluate, and maintain software repositories.

## Project Proposal

### Problem Statement

Software developers frequently encounter unfamiliar codebases when joining development teams, contributing to open-source projects, or maintaining existing software. Understanding a repository's structure, technology stack, dependencies, and implementation details can be a time-consuming process, particularly when documentation is incomplete or outdated.

Developers must often manually explore numerous files and directories before they can begin contributing effectively.

RepoWaypoint aims to simplify this process by transforming repository information into structured, actionable guidance for developers.

### Proposed Solution

RepoWaypoint will provide a collection of AI-assisted repository intelligence tools. The initial implementation will focus on developer onboarding.

Users will submit a public GitHub repository URL. RepoWaypoint will retrieve relevant repository information, including documentation, directory structure, dependency files, and selected source code. An open-weight language model will use this information to generate a structured developer onboarding guide.

The guide will help developers understand the project and determine where to begin exploring its codebase.

### Example User Workflow

1. A developer signs into RepoWaypoint.
2. The developer submits the URL of an unfamiliar public GitHub repository.
3. RepoWaypoint retrieves and processes relevant repository files.
4. The application sends the extracted repository context to an AI model hosted on AWS.
5. The model generates an onboarding guide containing:
   - Project overview
   - Technology stack
   - Repository structure
   - Important files and directories
   - Available setup instructions
   - Recommended codebase reading order
6. The developer reviews the guide and saves it for future reference.
7. The developer uses the guide to begin exploring and contributing to the repository.

### Cloud Computing Resources

RepoWaypoint will use AWS infrastructure to host its application, persistent database, and AI inference backend.

| Resource | Purpose | Benefit |
|---|---|---|
| Amazon EC2 | Host the web application and backend services | Provides centralized application access without requiring users to install software locally |
| vLLM | Serve an open-weight language model through a private API | Provides shared AI inference without requiring users to download or run models locally |
| Persistent database | Store user accounts and generated reports | Allows users to retrieve previous work across sessions and application restarts |
| AWS networking and security groups | Control communication between application components | Restricts direct public access to backend services |

Centralized cloud infrastructure allows users to access RepoWaypoint through a web browser while sharing repository processing, persistent storage, and AI inference resources.

## Initial Project Scope

Version 0.1 will focus on delivering a functional developer onboarding tool.

### Planned Features

- Username and password authentication
- Administrator account management
- Public GitHub repository ingestion
- Repository structure and metadata extraction
- AI-generated developer onboarding reports
- Persistent report storage and retrieval
- Private AI inference backend
- AWS deployment

The initial implementation will focus on small public repositories to accommodate available computational resources.

## Planned Architecture

```mermaid
flowchart TD
    U[User Browser] --> A[Web Application]
    A --> R[Repository Processing Service]
    R --> G[GitHub]
    R --> O[Developer Onboarding Tool]
    O --> V[Private vLLM Server]
    V --> O
    O --> A
    A --> D[Private Database]
```

The application will maintain a modular architecture that separates repository processing, AI inference, authentication, and individual repository intelligence tools.

This design will allow additional tools to be introduced without rebuilding the core application infrastructure.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python / FastAPI |
| Frontend | React / TypeScript / Vite |
| Styling | Tailwind CSS |
| Database | SQLite |
| Database ORM | SQLAlchemy |
| Authentication | Database-backed cookie sessions |
| Repository Processing | Python / GitHub REST API |
| AI Inference | vLLM |
| AI Model | To be determined |
| AI Integration | OpenAI-compatible API |
| Containerization | Docker Compose |
| Cloud Infrastructure | AWS EC2 |
| Testing | pytest |
| Version Control | Git / GitHub |

The initial technology stack prioritizes development simplicity while maintaining a modular architecture that supports future expansion. SQLite provides lightweight persistent storage for the initial prototype, with SQLAlchemy allowing migration to a larger database system if needed.

## Development Roadmap

### Version 0.1 — Developer Onboarding

- [ ] Project initialization
- [ ] Cloud infrastructure setup
- [ ] AI model deployment
- [ ] Authentication and account management
- [ ] Repository ingestion and processing
- [ ] Developer onboarding report generation
- [ ] Report persistence
- [ ] Application deployment and testing
- [ ] Technical documentation

### Future Development

Potential future additions to RepoWaypoint include:

- **Codebase Navigator:** Locate relevant files and functions based on a development task.
- **Repository Analyzer:** Identify repository strengths, weaknesses, and potential improvements.
- **Issue Assistant:** Assist developers with issue triage and investigation.
- **Repository History:** Track changes in repository structure and quality over time.
- **Private Repository Support:** Enable authenticated analysis of private repositories.
- **Scalable AI Infrastructure:** Support larger models and more computationally intensive analysis.

These features are outside the scope of the initial implementation.

## Installation and Deployment

Deployment and configuration instructions will be added as the application is developed.

## Testing and Performance

Deployment verification results, security testing, and AI inference performance measurements will be documented following implementation.

## AI Usage Disclosure

AI tools, including ChatGPT, are being used throughout the development of RepoWaypoint to assist with project planning, architecture design, code generation, debugging, testing, and documentation.

Generated code and technical recommendations will be reviewed and tested as part of the development process.

## Project Status

RepoWaypoint is currently in early development. The initial prototype is being developed as a final project for CSC/DA/AI 410/510 — Cloud Computing, Fall 2026.