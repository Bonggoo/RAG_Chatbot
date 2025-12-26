import os
import shutil
from typing import List, Dict, Any

from src.rag_pipeline.vector_db import get_vector_store
from src.rag_pipeline.retriever import get_retriever

import os
import shutil
import unicodedata
from typing import List, Dict, Any

from src.rag_pipeline.vector_db import get_vector_store
from src.rag_pipeline.retriever import get_retriever

def get_indexed_documents() -> List[str]:
    """
    현재 벡터 스토어에 인덱싱된 모든 문서의 고유한 이름 목록을 반환합니다.
    """
    vector_store = get_vector_store()
    # 모든 메타데이터를 가져오기 위해 limit을 크게 설정하거나, 
    # doc_name만 효율적으로 추출할 수 있는 방법을 사용합니다.
    # ChromaDB get()의 기본 limit이 있을 수 있으므로 충분히 큰 값을 주거나 
    # 반복적으로 가져와야 할 수 있습니다. 여기서는 우선 10000개로 설정합니다.
    results = vector_store.get(include=["metadatas"], limit=10000)
    
    metadatas = results.get("metadatas", [])
    if not metadatas:
        return []

    # 유니코드 정규화(NFC)를 적용하여 문서 이름 추출
    doc_names = set()
    for metadata in metadatas:
        name = metadata.get("doc_name")
        if name:
            # MacOS NFD -> NFC 변환
            normalized_name = unicodedata.normalize('NFC', name)
            doc_names.add(normalized_name)
    
    return sorted(list(doc_names))

def delete_document(doc_name: str, app_state: Any) -> Dict[str, Any]:
    """
    지정된 문서 이름과 관련된 모든 데이터를 삭제합니다.
    (ChromaDB, 썸네일 파일, 검색 인덱스)
    """
    # 1. ChromaDB에서 데이터 삭제
    vector_store = get_vector_store()
    collection = vector_store._collection
    
    # 삭제 전 문서 개수 확인
    initial_count = collection.count()
    existing_docs = collection.get(where={"doc_name": doc_name})
    if not existing_docs or not existing_docs.get("ids"):
        raise ValueError(f"'{doc_name}' 문서를 찾을 수 없습니다.")
        
    collection.delete(where={"doc_name": doc_name})
    deleted_count = initial_count - collection.count()

    # 2. 썸네일 에셋 디렉토리 삭제
    thumbnail_dir = os.path.join("assets/images", doc_name)
    if os.path.isdir(thumbnail_dir):
        shutil.rmtree(thumbnail_dir)
        thumbnail_deleted = True
    else:
        thumbnail_deleted = False

    # 3. 검색 인덱스 및 메모리 리트리버 갱신
    get_retriever(force_update=True)
    app_state.retriever = get_retriever(force_update=False)

    return {
        "message": f"'{doc_name}' 문서가 성공적으로 삭제되었습니다.",
        "deleted_db_entries": deleted_count,
        "thumbnail_deleted": thumbnail_deleted
    }
