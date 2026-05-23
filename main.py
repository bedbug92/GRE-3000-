import os
from fastapi import FastAPI, HTTPException, Query, Body
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import database
import scraper

app = FastAPI(title="GRE 3000 Vocabulary Spaced Repetition App")

# Models for request validation
class ReviewRequest(BaseModel):
    quality: int

# Serve index.html at root
@app.get("/")
def get_index():
    index_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    if not os.path.exists(index_path):
        raise HTTPException(status_code=404, detail="Frontend index.html not found.")
    return FileResponse(index_path)

# API: Stats
@app.get("/api/stats")
def get_stats():
    try:
        return database.get_stats()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# API: Word Search and List
@app.get("/api/words")
def get_words(
    query: str = Query("", description="Search term for word or definition"),
    mastery: str = Query("", description="Filter by mastery: new, learning, mastered"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=100, description="Items per page")
):
    try:
        offset = (page - 1) * limit
        result = database.search_words(query=query, mastery=mastery, limit=limit, offset=offset)
        return {
            "total": result["total"],
            "page": page,
            "limit": limit,
            "words": result["words"]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# API: Word Details
@app.get("/api/words/{word_id}")
def get_word(word_id: int):
    try:
        word = database.get_word_by_id(word_id)
        if not word:
            raise HTTPException(status_code=404, detail="Word not found")
        return word
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# API: Submit Spaced-Repetition Review
@app.post("/api/words/{word_id}/review")
def review_word(word_id: int, payload: ReviewRequest):
    try:
        if not (0 <= payload.quality <= 5):
            raise HTTPException(status_code=400, detail="Quality must be between 0 and 5")
        
        updated_word = database.update_word_review(word_id, payload.quality)
        if not updated_word:
            raise HTTPException(status_code=404, detail="Word not found")
        return updated_word
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# API: Get Due Words for Review Session
@app.get("/api/session/next")
def get_session_words(limit: int = Query(20, ge=1, le=50, description="Number of due words to fetch")):
    try:
        words = database.get_due_words(limit=limit)
        return {"words": words}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# API: Enrich Word using Web Scraping
@app.post("/api/words/{word_id}/enrich")
def enrich_word(word_id: int):
    try:
        word_data = database.get_word_by_id(word_id)
        if not word_data:
            raise HTTPException(status_code=404, detail="Word not found")
            
        enriched_definitions = scraper.enrich_word_in_db(
            word_id=word_id,
            word_name=word_data["word"],
            current_definitions=word_data["definitions"]
        )
        
        word_data["definitions"] = enriched_definitions
        return word_data
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Mount static directory to serve frontend assets
# Important: this must be mounted AFTER routes to avoid overriding specific api endpoints
static_dir = os.path.join(os.path.dirname(__file__), "static")
if not os.path.exists(static_dir):
    os.makedirs(static_dir)

app.mount("/static", StaticFiles(directory=static_dir), name="static")

if __name__ == "__main__":
    import uvicorn
    # Listen on port 8000 on localhost
    print("Starting GRE Spaced Repetition Web Server on http://localhost:8000...")
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
