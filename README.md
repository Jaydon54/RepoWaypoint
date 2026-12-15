# RepoWaypoint

**A cloud-based repository analysis and developer onboarding platform**

Save time and effort understanding and navigating a repository.

The current system has a deployed prototype of the repository onboarding tool.

## 1. Project Proposal

### 1.a Problem Statement

For any developer, opening an unfamiliar codebase for the first time can be unfamiliar and confusing. I have felt that plenty of times. I open it up and have no idea where to start. Understanding a repository's structure, tech stack, dependencies, and implementation details can be a time-consuming process, particularly when documentation is incomplete or outdated. 

Developers must often manually explore numerous files and directories before they can begin contributing effectively.

RepoWaypoint aims to simplify this process by transforming repository information into structured, actionable guidance for developers.

### 1.b Proposed Solution

RepoWaypoint will provide a collection of AI-assisted intelligence tools. 

The initial project focuses on an onboarding tool for GitHub repositories. A user can paste public GitHub repository URLs, and it will generate a report containing an AI project summary, as well as relevant information such as repository metadata, tech stack, directory structure, dependency files, and setup instructions. These reports can be saved and persisted in a user's account. 

### 1.c Example User Workflow

1. A user logs in to RepoWaypoint
2. The user submits https://github.com/Jaydon54/RepoWaypoint.
3. The backend retrives repository metadata, structure, documentation, language statistics, and dependency information.
4. The backend sends a compact prompt to the private vLLM server, which contains the repository information.
5. The application generates a report, combining extracted information with an AI-assisted overview.
6. The developer gets an introduction to the repository from the AI overview, and learns more through all other available information.
7. The developer saves the report, so he can access it through his account for future reference.

### 1.d Cloud Computing Resources

This application utilizes AWS cloud infrastructure to run remotely. 
1. The first AWS resource used is the application EC2. It uses a t3.small EC2 instance, which hosts the web application and the backend. This allows the user to access the application without installing it locally. 
2. The second AWS resource is the inference EC2. It uses a m7i-flex.large instance and hosts CPU-based vLLM inference. Having a cloud-hosted model means the user does not have to download the model weights or run inference locally. 
3. The third AWS resource used is Amazon Elastic Block Store (EBS). This is needed to persist database tables containing objects like user accounts and saved reports. The SQLite database runs from a persistent Docker volume within the application instance's EBS volume. The inference instance also uses EBS to store the Hugging Face Model Cache.
4. The fourth AWS resource used is Amazon Virtual Private Cloud (VPC). This enables private communication between the instances, and ensures the inference server cannot be accessed by the public.

Cloud computing is useful for this application because it allows for centralized access, persistent storage, centralized inference, consistent deployment environments, and the ability to independently scale particular resources. While it could be run locally by developers, it would require configuring their own environment, running an inference server, and maintaining their own database. 

## 2. Architecture

### 2.a System overview

RepoWaypoint is designed as a containerized, client-server architecture, contained across two AWS EC2 instances within the same VPC. The frontend uses the React framework. It runs on the appliication EC2 inside a docker container. The frontend is reposnsible for the web interface and API requests. The Host Nginx runs directly on the application EC2 and is responsible for Public HTTPS access and TLS termination. Nginx is also used inside the frontend container on the EC2 to serve the compiled React code and to proxy API requests. FastAPI runs on the application EC2 in the backend container, and is responsible for authentication, processing the repositories, and inference requests. SQLite runs on the application EC2 in a persistent Docker volume. It contains the tables for Users, sessions, and saved reports. vLLM runs on the inference EC2 inside a docker container, and serves the model through an OpenAI-compatible API. The model used to generate repository overviews is SmolLM2-135M-Instruct, which is loaded by vLLM on the inference EC2. The GitHub REST API provides the repository information used in the application.

### 2.b Architecture diagram

```mermaid
flowchart TD
    User["User Browser<br/>React UI"]
    GitHub["External GitHub REST API"]

    subgraph AWS["AWS VPC - us-east-2"]
        subgraph App["Application EC2 - t3.small"]
            HostNginx["Host Nginx<br/>TLS Termination"]

            subgraph Compose["Docker Compose - Internal Network"]
                Frontend["Frontend Container -  Nginx<br/>Compiled React Assets"]
                Backend["Backend Container - FastAPI<br/>Authentication, Analysis, Reports"]
            end

            subgraph Storage["20 GiB gp3 EBS Root Volume"]
                DB[("SQLite - Persistent Docker Volume")]
            end
        end

        subgraph Inference["Inference EC2 - m7i-flex.large"]
            VLLM["vLLM Docker Container<br/>OpenAI-compatible API"]
            Model["SmolLM2-135M-Instruct<br/>CPU Inference"]

            subgraph EBS["30 GiB gp3 EBS Root Volume"]
            Cache["Hugging Face Model Cache"]
        end
        end

    end

    User <-->|"Public HTTPS :443"| HostNginx
    HostNginx <-->|"127.0.0.1:8080"| Frontend
    Frontend <-->|"/api/* - Internal :8000"| Backend

    Backend <-->|"SQLAlchemy - File Access"| DB
    Backend <-->|"HTTPS REST API"| GitHub
    Backend <-->|"Private TCP :8000 + API Key"| VLLM
    VLLM <--> Model
    Model <--> Cache
```

### 2.c Request Lifestyle

1. User Input: A logged in user submits a public GitHub repository URL.
2. Request Routing: The request is routed through the Host Nginx to the containerized Nginx, which proxies the request to FastAPI.
3. Authentication: The session cookie is validated by FastAPI against the database to authenticate it.
4. Repository Retrieval: The backend recieves metadata, the file tree, language statistics, README content, and dependency files from GitHub. 
5. Deterministic Processing: Backend functions calculate statistics, detect technologies used, extract repository setup instructions, and rank important files.
6. Prompt construction: The backend structures an AI prompt including processed repository information.
7. Inference: The prompt is sent to vLLM via the OpenAI Python SDK, using the private IP address of the inference instance.
8. Report Assembly: FastAPI combines the AI summary with deterministic sections to create a structured report.
9. Presentation: The React frontend displays the report in the user's browser.
10. Persistance: If the user saves the report, it will be stored in the SQLite database, accessible only to the user.

### 2.d Network boundaries & endpoints
#### Network Accessibility
| Service | Port | Accessibility |
| ------- | ---- | ------------- |
| Host Nginx HTTPS | 443 | Public |
| Host Nginx HTTP | 80 | Public, requests redirected to HTTPS except certificate validation |
| SSH | 22 | Restricted to my IP |
| Containerized Nginx | 8080 | Application host loopbakc only |
| FastAPI | 8000 | Internal Docker network |
| vLLM | 8000 | Private VPC, restricted to application security group plus local access |
| SQLite | N/A | No network listener |

#### API endpoints
| Method | Endpoint | Access |
| --- | --- | --- |
| GET | /api/health | Public |
| POST | /api/auth/login | Public |
| POST | /api/auth/logout | Session management |
| GET | /api/auth/me | Authenticated user |
| GET | /api/admin/users | Admin |
| POST | /api/admin/users | Admin |
| DELETE | /api/admin/users/{user_id} | Admin |
| POST | /api/tools/onboarding/generate | Authenticated user |
| GET | /api/reports | Authenticated user |
| POST | /api/reports | Authenticated user |
| GET | /api/reports/{report_id} | Authenticated report owner |
| DELETE | /api/reports/{report_id} | Authenticated user |

### 2.e Why this architecture was chosen

Separate application and inference instances were chosen to allow for isolated workloads and independent scaling. Docker containers were chosen to provide a consistent deployment environment. Nginx reverse proxy was used to provide centralized HTTPS access without publicly exposing any internal services. SQLite was chosen instead of a database server because of its simplicity and small size, and it provided all that is needed for this prototype. Persistent EBS storage was chosen to persist database content across instance restarts and container recreation. Private vLLM deployment was chosen to prevent users from bypassing the authentication and using inference directly. The decision to use both deterministic processing and AI-generated content on the report was because much of the information there, such as languages, did not need AI, since the GitHub API provides a lot of that information already. Also, the model used is very limited, and struggles with hallucination, even with its smallest scope.

## 3. Setup Instructions
### 3.a Model deployment

#### Instance configuration
| Settign | Configuration |
| --- | --- |
| Cloud provider | AWS |
| Region | us-east-2 |
| Instance type | m7i-flex.large |
| Operating system | Ubuntu 24.04 LTS |
| Storage | 30 GiB gp3 EBS |
| Hardware | 2vCPU, 8 GiB RAM |
| Inference engine | vLLM |
| Model | HuggingFaceTB/SmolLM2-135M-Instruct |
| API port | 8000 |

#### Step 1: Provision the instance
Launch the instance from the AWS console with the above settings. You will also need to create inbound security rules. Allow inbound traffic over port 22 with the source as your IP /32, and inbound traffic over port 8000 with the source as the application EC2's security group. You will have to create the application instance and create its security group before you can do this step. Make sure that both instances are in the same VPC. 

#### Step 2: Install Docker
Run the following commands:  
`sudo apt update` \
`sudo apt install -y docker.io`\
`sudo systemctl enable --now docker`\
`sudo usermod -aG docker "$USER"`

Disconect from the instance and reconnect through SSH to apply the group membership

#### Step 3: Configure inference credentials
`mkdir -p ~/repowaypoint-inference`\
`mkdir -p ~/.cache/huggingface`\

`nano ~/repowaypoint-inference/.env`

Add your vLLM api key to the .env (you can generate one by running `openssl rand -hex 32`):

`VLLM_API_KEY=YOUR_API_KEY`

Restrict acces to the .env file:\

`chmod 600 ~/repowaypoint-inference/.env`

Set the inference private IP environment variable:
`MODEL_PRIVATE_IP=YOUR_INFERENCE_PRIVATE_IP`

#### Step 4: Launch the inference server 
```
docker run -d \
  --name repowaypoint-vllm \
  --restart unless-stopped \
  --shm-size=1g \
  -v "$HOME/.cache/huggingface:/root/.cache/huggingface" \
  -p "${MODEL_PRIVATE_IP}:8000:8000" \
  -p 127.0.0.1:8000:8000 \
  --env-file "$HOME/repowaypoint-inference/.env" \
  -e VLLM_CPU_KVCACHE_SPACE=1 \
  vllm/vllm-openai-cpu:latest-x86_64 \
  --model HuggingFaceTB/SmolLM2-135M-Instruct \
  --host 0.0.0.0 \
  --port 8000 \
  --dtype float32 \
  --max-model-len 2048 \
  --max-num-seqs 1 \
  --max-num-batched-tokens 2048 \
  --enforce-eager
```
#### Step 5: Verify
Verify startup in docker: `docker logs -f repowaypoint-vllm`\
After startup completes: `curl -i http://127.0.0.1:8000/v1/models`

You should get `401 Unauthorized` for that second command, demonstrating that the endpoint can be reached and auth is working.

### 3.b Application configuration and deployment

#### Step 1: Provision the instance
| Setting | Configuration |
| --- | --- |
| Instance type | t3.small |
| Operating system | Ubuntu 24.04 LTS |
| Storage | 20 GiB gp3 EBS |
| Hardware | 2vCPU, 2GiB RAM |
| Region | us-east-2 |
| VPC | same as inference |

Security groups:
| Inbound port | Source |
| --- | --- |
| 22 | Admin's public IP /32 |
| 80 | Public |
| 443 | Public |

#### Step 2: Install dependencies
Dependencies needed: 
- Docker Engine
- Docker Compose plugin
- Git
- Nginx
- Certbot

#### Step 3: Clone the repository
```
mkdir -p ~/apps
cd ~/apps

git clone https://github.com/Jaydon54/RepoWaypoint.git
cd RepoWaypoint
```
#### Step 43: Configure environment variables
```
cp .env.prod.example .env.prod
chmod 600 .env.prod
nano .env.prod
```
The production configuration should look like this: 
```
WEB_BIND_ADDRESS=127.0.0.1
WEB_PORT=8080
APP_ORIGIN=https://YOUR_APPLICATION_PUBLIC_IP
COOKIE_SECURE=true

VLLM_BASE_URL=http://YOUR_INFERENCE_PRIVATE_IP:8000/v1
VLLM_MODEL=HuggingFaceTB/SmolLM2-135M-Instruct
VLLM_API_KEY=YOUR_INFERENCE_API_KEY
VLLM_MAX_TOKENS=150
VLLM_TEMPERATURE=0.0
VLLM_TIMEOUT_SECONDS=120

GITHUB_TOKEN=YOUR_GITHUB_TOKEN
REPORT_SIGNING_KEY=YOUR_GENERATED_SIGNING_KEY
```
The `WEB_BIND_ADDRESS` restricts Docker web access to the host. `WEB_PORT` is the internal web server port. `APP_ORIGIN` is the expected browser origin for validating requests. `COOKIE_SECURE` restricts cookies to secure connections, and is enabled only when HTTPS is enabled. All `VLLM_*` variables are for vLLM and the model configuration. `GITHUB_TOKEN` is not required, but greatly increases the rate limit of GitHub API requests. `REPORT_SIGNING_KEY` verifies the integrity of the report before saving, and can be generated the same way as the vLLM API key was. 


### Step 5: Build & launch
```
docker compose --env-file .env.prod \
  -f compose.prod.yaml config --quiet
```
```
docker compose --env-file .env.prod \
  -f compose.prod.yaml up -d --build
```
```
docker compose --env-file .env.prod \
  -f compose.prod.yaml ps
```
### Step 6: Configure HTTPS
Follow the following sequence:
1. Install host Nginx & Certbot
2. Create `/var/www/certbot` for cert validation
3. Configure an HTTP-only Nginx site serving the ACME challenge directory
4. Enable the RepoWaypoint site and disable the default site
5. Obtain a Let's Encrypt certificate
6. Configure HTTPS termination and reverse proxying to 127.0.0.1:8080
7. Configure HTTP-to-HTTPS redirection
8. Configure and verify automatic certificate renewal

Certificate issuance command:
```
sudo /snap/bin/certbot certonly \
  --preferred-profile shortlived \
  --webroot \
  --webroot-path /var/www/certbot \
  --ip-address YOUR_APPLICATION_PUBLIC_IP \
  --cert-name YOUR_APPLICATION_PUBLIC_IP
```

### 3.c Admin account creation
Command"
```
docker compose --env-file .env.prod \
  -f compose.prod.yaml exec backend \
  python -m app.create_admin
```

This command will prompt for an admin username and password. It then hashes the password using Argon2id and stores it in the SQLite database with  the admin role. If an admin account already exists in the database, it will not allow for creation of another one, and will exit.

### 3.d Running the application
The application is accessible at `https://APPLICATION_PUBLIC_IP`. THis will change whenever the EC2 is reset. It is currently at `https://18.218.190.59`. Once there, you can log in as an admin or user. Once in a user account, you can go through the application workflow, as described above. Due to shared session cookies in the same browser profile, you cannot be logged in as two separate accounts (such as an admin and a regular user) in the same browser session, since it will switch the account of the first tab to be the same as the second. It is recommended to log in in two separate browser sessions if you inted to use multiple accounts. 

### 3.e Shutdown

#### Stop the application containers
On the application EC2:
```
docker compose --env-file .env.prod \
  -f compose.prod.yaml stop
```
#### Stop the inference container
`docker stop repowaypoint-vllm`
#### Stop the EC2 instances
Navigate to the AWS EC2 Console. Select both instances and choose instance state -> stop instance. Stopping the instances will stop the charges encurred from running the EC2s, but does not necessarily stop all charges. The EBS volumes retain the application's data, and will still incur charges. Terminating the instance will stop all charges, but will delete EBS volumes, including all database data. 

Stopping and starting the instance may change the application's public IP address, meaning when bringing the app back up, the HTTPS certificate, the Nginx configuration, and the `APP_ORIGIN` must all be updated.

## 4. Deployment checks and opertional measurements

### 4.a Deployment Varification
| Test | Expected Behaviror | Result |
| --- | ---- | --- |
| Initial admin creation | CLI prmopts for credentials and creates admin | passes |
| Repeated admin initialization | Command exits without creating another admin | passes |
| Admin creates a regular user | Account creation successful | passes |
| User login | Valid credentials grant access | passes |
| Report generation | Authenticated requests produce a report using vLLM | passes |
| Report saving | Report is stored under the authenticated user's account | passes |
| Logout | Existing session is invalidated | passes |
| Report generation after logout | HTTPS 401 | passes |
| Application restart | Saved reports remain accessible after signing in again | passes |
| Regular user attempts account creation | HTTP 403, no account created | passes | 
| Try to acess another user's report | HTTP 404 | passes |
| Admin deletes regular user | account is removed | passes |
| Deleted user attempts authenticated request | HTTP 401 | passes |
| Deleted user attempts fresh login | HTTP 401 | passes |
| Direct public access to vLLM | Connection fails | passes |
| Private vLLM access without API key | HTTP 401 | passes |
| Private vLLM access with valid API key | Successful | passes |
| Public access to internal application ports | Connection fails | passes |
| HTTPS connection | Trusted TLS certificate | passes |
| Public HTTP access | Redirected HTTPS | passes |

#### Authentication testing methodology
Authentication testing was conducted iteratively throughout development to ensure that authentication was properly implemented. 

### 4.b Operational Measurements
#### Measured Environment
| Property | Configuration |
| --- | --- |
| Application instance | `t3.small` |
| Inference instance | `m7i-flex.large` |
| Inference hardware | 2 vCPU, 8 GiB RAM |
| Model | `HuggingFaceTB/SmolLM2-135M-Instruct` |
| Inference engine | vLLM |
| Numerical precision | FP32 |
| Temperature | 0.0 |
| Repetition penalty | 1.15 |
| Maximum output tokens | 150 |
| Maximum concurrently scheduled sequences | 1 |

#### Production benchmark results
| Metric | sampleproject | HTTPX | FastAPI |
| --- | ---: | ---: | ---: |
| Files | 12 | 123 | 3,303 |
| Input tokens | 209 | 219 | 236 |
| Output tokens | 46 | 64 | 44 |
| Processing time (s) | 1.11 | 1.15 | 1.47 |
| Inference time (s) | 3.85 | 5.05 | 3.83 |
| Total generation time (s) | 4.97 | 6.22 | 5.31 |
| Effective throughput (tokens/s) | 11.96 | 12.66 | 11.49 |


#### Measurement Definitions
| Measurement | Definition |
| --- | --- |
| Repository processing time | Time spent retrieving and processing repository information |
| Inference time | Elapsed time for the backend's model request and response |
| Total generation time | Backend elapsed time for generating the onboarding report |
| Input tokens | Tokens supplied to the model, as reported by vLLM |
| Output tokens | Tokens generated by the model, as reported by vLLM |
| Effective throughput | Output tokens divided by inference request duration |

### 4.c Performance and Scalability
####  Aggregate benchmark results
| Metric | Value |
| --- | ---: |
| Average repository processing time | 1.24 s |
| Average inference time | 4.24 s |
| Mean effective inference throughput | 12.04 tokens/s |
| Inference share of combined processing and inference time | 77.3% |
| Largest-to-smallest repository tested file count ratio | 275.25x |
| Processing latency increase between smallest and largest repository | 32.4% |


#### Inference bottleneck and scalability
The previous table shows that repository professing scales well, but inference is the primary bottleneck. There are consiterations which account for that. 

To answer the question, "If twenty times as many requests arrived at once, which component would you expect to limit throughput first," it is infernce that will limit throughput first.There are multiple consiterations to account for why this happens. First, this uses CPU-based inference, which has limited resources comapred to GPU-based inference. Also, only one sequence can be scheduled for inference at a time in the current implementation (`--max-num-seqs 1`). Since requests take 4.24 seconds from the average of the repositories i've tested, if there are twenty times as many requests, they will likely build up in a queue. To resolve this, the next step would be to upgrade the inference capacity, which can be done relatively easy since it runs on a separate EC2 from the application. 

### 4.d Model Limitations and Refinement
I found the 135 Million parameter model is quite limiting in this application. After intial implementation, I observed several failures including repetitive generation, excessive output length, hallucinated technologies and functionality, poor instruction following, and fixation on irrelevant documentation. I experimented with README preprocessing, prompt formatting, instruction wording, and repitition penalties to try to fix these issues. The README preprocessing ended up being very helpful because it removed items such as markdown images, code blocks, testamonials, and so forth, which were previously distracting the model. After this, the cleaned README code produced clearer instructions to the model, and greatly reduced issues caused by such README elements. I also implemented a repetition penalty since the model would often return repeated sentences or phrases. It worked well to have a slight repetition penalty, which greatly reduced issues with repeated sentences, but still allowed the model to reuse tokens. I found that the model did the best with very simple and direct prompt formatting. I tried more complex prompts to better explain the task or try to prevent hallucinations, but the model performed worse. In the end, I went with a very simple prompt format. The model still has issues, as to be expected from such as small model. It does show the proof of concept well, and that the overview should be very good with a larger model. 

The tables below show the improvemnts in the model response from refinement

#### Before and after refinement
| Metric | Before Refinement | After Refinement |
| --- | ---: | ---: |
| Normal completion rate | 25% | 100% |
| Requests reaching output token limit | 3/4 | 0/4 |
| Average output tokens | 141.75 | 51.75 |
| Average inference latency (s) | 11.03 | 5.53 |
| Average inference latency reduction | N/A | 49.8% |

#### Individual repository results
| Repository | Original Output Tokens | Refined Output Tokens | Original Latency (s) | Refined Latency (s) |
| --- | ---: | ---: | ---: | ---: |
| HTTPX | 150 | 46 | 11.764 | 8.940 |
| NFL_prediction | 150 | 42 | 11.394 | 3.462 |
| VulnScanner | 150 | 68 | 11.763 | 5.454 |
| Full-stack FastAPI template | 117 | 51 | 9.200 | 4.277 |


## 5. AI use notice
AI was used throughout iteratively throughout this project. I initially gave the assignment requirements, my proposed project, and my proposed architecture to ChatGPT, and went back and forth with the chatbot to define the architecture, tech stack, and project scope. I then worked iteratively with AI to define the implementation items, and assign them to a sprint plan. During implementation, I broke down work items into smaller pieces like individual functions, and would often prompt AI to write the functions, specifiying what I wanted. After, I would read the generated code to ensure I understood it and it was correct, and would iterate on the code either individually, or request the AI to, if there were any issues. 