from sqlalchemy import select
from chatapp.schemas import DocumentResponse
from fastapi import APIRouter, File, status, Depends, HTTPException, UploadFile, Form, Query
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pathlib import Path
import io
from chatapp.agent.embeddings import embed_documents
from chatapp.auth import get_current_user
from chatapp.db import get_session
from chatapp.models import Document, DocumentChunk, User, Thread
from sqlalchemy.orm import Session


router = APIRouter(prefix="/documents", tags=["Documents"])

ALLOWED_EXTENSIONS= {".pdf", ".txt", ".md"}
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_CHUNKS_PER_DOC = 200
EMBED_BATCH_SIZE = 32

splitter = RecursiveCharacterTextSplitter(
    chunk_size=700,
    chunk_overlap=100,
    separators=["\n\n", "\n", ". ", " ", ""],
)

def _extract_pages(filename: str, data: bytes) -> list[tuple[int | None, str]]:
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        pages: list[tuple[int | None, str]] = []
        for page_num, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append((page_num, text))
        return pages
    

    # .txt / .md
    text = data.decode("utf-8", errors="ignore").strip()
    return [(None, text)] if text else []

@router.post("", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    thread_id: str | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):

    filename = Path(file.filename or "document").name
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File type {ext} not allowed. Allowed types: {ALLOWED_EXTENSIONS}",
        )

    clean_thread_id = thread_id.strip() if thread_id else None
    if not clean_thread_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="thread_id is required to attach a document.",
        )

    thread = session.scalar(
        select(Thread).where(
            Thread.thread_id == clean_thread_id,
            Thread.user_id == current_user.id,
        )
    )
    if not thread:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Thread not found or access denied!",
        )

    raw = await file.read()

    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(raw) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File size exceeds the maximum allowed size of {MAX_FILE_BYTES / (1024 * 1024)} MB.",
        )

    pages = _extract_pages(filename, raw)
    if not pages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No text could be extracted from the uploaded document.",
        )

    chunk_items: list[tuple[int | None, str]] = []
    for page_num, page_text in pages:
        for chunk_text in splitter.split_text(page_text):
            chunk_items.append((page_num, chunk_text))
            if len(chunk_items) >= MAX_CHUNKS_PER_DOC:
                break
        if len(chunk_items) >= MAX_CHUNKS_PER_DOC:
            break

    texts = [c[1] for c in chunk_items]
    vectors: list[list[float]] = []
    try:
        for i in range(0, len(texts), EMBED_BATCH_SIZE):
            vectors.extend(embed_documents(texts[i : i + EMBED_BATCH_SIZE]))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Embedding failed: {exc}",
        ) from exc

    doc = Document(
        user_id=current_user.id,
        thread_id=clean_thread_id,
        filename=filename,
        chunk_count=len(chunk_items),
    )
    session.add(doc)
    session.flush()  # populates doc.id

    for (page_num, chunk_text), vec in zip(chunk_items, vectors):
        session.add(
            DocumentChunk(
                document_id=doc.document_id,
                user_id=current_user.id,
                page_number=page_num,
                content=chunk_text,
                embedding=vec,
            )
        )

    session.commit()
    session.refresh(doc)
    return doc


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    thread_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    stmt = select(Document).where(Document.user_id == current_user.id)
    if thread_id:
        stmt = stmt.where(Document.thread_id == thread_id)
    stmt = stmt.order_by(Document.created_at.desc())
    return list(session.scalars(stmt).all())