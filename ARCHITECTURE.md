# Self-Serve Analytics System Architecture

## 1. Executive Summary
This document outlines the architecture of the AI-powered Self-Serve Analytics platform. The system allows users to upload data (CSV), automatically infers schema, and enables natural language querying. It utilizes a **Semantic Layer** approach where an LLM is used for *intent extraction* rather than direct SQL generation, ensuring higher reliability and control over the generated queries. The core execution engine is **DuckDB**, providing high-performance in-memory analytics with persistence.

## 2. High-Level Architecture

The application is built on a **Next.js 16** (App Router) framework, serving both the React frontend and the backend API routes.

```mermaid
graph TD
    User[User] -->|Interacts| UI[Frontend (React/Next.js)]
    UI -->|Upload CSV| API_Upload[API: /api/upload]
    UI -->|Ask Question| API_Chat[API: /api/chat]

    subgraph "Backend Services (Server-Side)"
        API_Upload --> SchemaService[Schema Service]
        API_Chat --> IntentService[Intent Service]
        
        IntentService -->|1. Get Intent| LLM[LLM Service (OpenAI)]
        IntentService -->|2. Structured Intent| Compiler[SQL Compiler]
        
        Compiler -->|3. Resolve Terms| Semantic[Semantic Service]
        Compiler -->|4. Generate SQL| Executor[Execution Service]
        
        Executor -->|5. Run Query| DuckDB[(DuckDB Instance)]
        
        SchemaService -->|Extract & Update| Semantic
        DuckDB -->|Load Data| SchemaService
    end

    subgraph "Data Storage"
        FileStore[File System (data/uploads)]
        DBFile[DuckDB File (data/app.duckdb)]
        SemanticFile[Semantic Model (data/semantic.yaml)]
    end
```

## 3. Core Components

### 3.1. Frontend Application
*   **Framework**: Next.js 16 (App Router).
*   **Interactivity**: Client-side React components for Chat (`ChatPanel.tsx`), File Upload (`FileUploader.tsx`), and Visualization (`ChartRenderer.tsx`).
*   **Visualization**: Uses **Vega-Lite** (via `react-vega`'s `VegaEmbed`) to render interactive charts based on query results.

### 3.2. Data Engine (DuckDB)
*   **Role**: Primary data store and calculation engine.
*   **Persistence**: Runs in-process but persists data to `data/app.duckdb`.
*   **Capabilities**: Handles CSV ingestion, SQL execution, and schema introspection. It is optimized for OLAP (Online Analytical Processing) workloads.

### 3.3. Semantic Layer
*   **Definition**: Stored in `data/semantic.yaml`.
*   **Purpose**: Acts as a translation dictionary between business terms (e.g., "Revenue") and physical database columns (e.g., `sum(total_amount)`).
*   **Components**:
    *   **Entities**: Maps to physical tables.
    *   **Measures**: Defines quantitative metrics (aggregations).
    *   **Dimensions**: Defines attributes for grouping/filtering.
    *   **Synonyms**: Maps various user terms to canonical names.

### 3.4. AI Engine
*   **Model**: OpenAI (GPT-4o or similar).
*   **Role**: **Strictly limited to Intent Extraction**. The AI does *not* write SQL directly. It translates natural language into a structured JSON object satisfying a Zod schema.

## 4. Detailed Data Flows

### 4.1. Data Ingestion (Upload Flow)
1.  **Upload**: User sends a CSV file to `/api/upload`.
2.  **Storage**: File is saved to `data/uploads/`.
3.  **Ingestion**: `DuckDBService` executes `CREATE TABLE ... AS SELECT * FROM read_csv_auto(...)`.
4.  **Schema Inference**: `SchemaService` inspects the new table and updates the `semantic.yaml` definition, making the new data immediately available for querying.

### 4.2. Question Answering (Chat Flow)
This is the core value loop of the application:
1.  **Receive Question**: Endpoint `/api/chat` receives a user question.
2.  **Intent Extraction (`IntentService`)**:
    *   Fetches current Schema and Semantic Model.
    *   Constructs a prompt with the available metrics/dimensions.
    *   Calls LLM to classify the request into a **Structured Intent** (e.g., `{ metric: 'revenue', group_by: ['month'] }`).
    *   **Validation**: The output is validated against a **Zod Schema**. If validation fails, it auto-retries with the error message.
3.  **Compilation (`SQLCompiler`)**:
    *   Takes the valid Intent.
    *   Resolves all terms using the `SemanticService` (handling synonyms and lookups).
    *   Algorithmically constructs a SQL query strings. **No AI involved in this step**—it is purely deterministic code.
4.  **Execution (`ExecutionService`)**:
    *   Runs the SQL against DuckDB.
    *   Catches SQL errors.
5.  **Self-Correction (if needed)**:
    *   If DuckDB returns an error, the `IntentService` sends the error *back* to the LLM to request a corrected Intent, then recompiles and re-runs.
6.  **Formatting**:
    *   Results are formatted into a structure suitable for the Frontend Visualization component.

## 5. Directory Structure & Key Files

*   `app/api/`: API Routes (Endpoints).
    *   `upload/route.ts`: Ingestion logic.
    *   `chat/route.ts`: Main orchestration controller.
*   `services/`: Business Logic.
    *   `duckDbService.ts`: Singleton database connection manager.
    *   `intentService.ts`: Prompts and LLM interaction.
    *   `sqlCompiler.ts`: Logic to convert JSON Intent -> SQL.
    *   `semanticService.ts`: YAML loader and term resolver.
    *   `resultFormatter.ts`: Data transformation for UI.
*   `lib/`: Shared definitions.
    *   `zodSchemas.ts`: The contract definition for Intents.

## 6. Technology Stack
*   **Language**: TypeScript
*   **Runtime**: Node.js
*   **Framework**: Next.js 16
*   **Database**: DuckDB
*   **AI**: OpenAI API
*   **Validation**: Zod
*   **Visualization**: Vega-Lite
