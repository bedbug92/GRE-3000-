import sqlite3
import json
from datetime import datetime, timedelta

DB_PATH = 'gre_vocab.db'

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def get_word_by_id(word_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM words WHERE id = ?", (word_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        word_dict = dict(row)
        word_dict['definitions'] = json.loads(word_dict['definitions'])
        return word_dict
    return None

def get_word_by_name(word):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM words WHERE word = ?", (word.strip().lower(),))
    row = cursor.fetchone()
    conn.close()
    if row:
        word_dict = dict(row)
        word_dict['definitions'] = json.loads(word_dict['definitions'])
        return word_dict
    return None

def get_due_words(limit=50):
    conn = get_db()
    cursor = conn.cursor()
    today = datetime.now().date().isoformat()
    # Fetch due words ordered by next_review date (older first), then alphabetical
    cursor.execute("""
        SELECT * FROM words 
        WHERE next_review <= ? 
        ORDER BY next_review ASC, word ASC
        LIMIT ?
    """, (today, limit))
    rows = cursor.fetchall()
    conn.close()
    
    words = []
    for row in rows:
        wd = dict(row)
        wd['definitions'] = json.loads(wd['definitions'])
        words.append(wd)
    return words

def update_word_review(word_id, quality):
    """
    Updates word scheduling using the SM-2 algorithm.
    quality should be an integer between 0 and 5:
      0: Forgot / blackout
      1: Wrong, feels familiar
      2: Wrong, easily remembered correct definition
      3: Correct, serious difficulty
      4: Correct, after hesitation
      5: Perfect response
    """
    if not (0 <= quality <= 5):
        raise ValueError("Quality score must be between 0 and 5")
        
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT repetitions, easiness_factor, interval, mastery_level FROM words WHERE id = ?", (word_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return None
        
    reps, ef, interval, mastery = row
    
    # Calculate new values using SM-2 rules
    if quality >= 3:
        # Correct review
        if reps == 0:
            new_interval = 1
        elif reps == 1:
            new_interval = 6
        else:
            new_interval = int(round(interval * ef))
            
        new_reps = reps + 1
        
        # Update easiness factor
        new_ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
        if new_ef < 1.3:
            new_ef = 1.3
            
        # Determine mastery status
        if new_reps >= 4:
            new_mastery = 'mastered'
        else:
            new_mastery = 'learning'
    else:
        # Incorrect review
        new_reps = 0
        new_interval = 1 # review again tomorrow
        new_ef = ef # keep current EF, or slightly penalize
        if quality == 2:
            new_ef = max(1.3, ef - 0.1)
        elif quality == 1:
            new_ef = max(1.3, ef - 0.2)
        else:
            new_ef = max(1.3, ef - 0.3)
            
        new_mastery = 'learning' # Reset or demote to learning
        
    # Calculate next review date
    next_review_date = (datetime.now() + timedelta(days=new_interval)).date().isoformat()
    
    cursor.execute("""
        UPDATE words 
        SET repetitions = ?, easiness_factor = ?, interval = ?, next_review = ?, mastery_level = ?
        WHERE id = ?
    """, (new_reps, new_ef, new_interval, next_review_date, new_mastery, word_id))
    
    conn.commit()
    
    # Fetch updated state
    cursor.execute("SELECT * FROM words WHERE id = ?", (word_id,))
    updated_row = dict(cursor.fetchone())
    updated_row['definitions'] = json.loads(updated_row['definitions'])
    
    conn.close()
    return updated_row

def search_words(query="", mastery="", limit=100, offset=0):
    conn = get_db()
    cursor = conn.cursor()
    
    sql = "SELECT * FROM words WHERE 1=1"
    params = []
    
    if query:
        # Search in word or in definitions JSON string
        sql += " AND (word LIKE ? OR definitions LIKE ?)"
        # Wrap query in wildcard
        like_query = f"%{query}%"
        params.extend([like_query, like_query])
        
    if mastery:
        sql += " AND mastery_level = ?"
        params.append(mastery)
        
    # Get total count first
    count_sql = sql.replace("SELECT *", "SELECT COUNT(*)", 1)
    cursor.execute(count_sql, params)
    total_count = cursor.fetchone()[0]
    
    sql += " ORDER BY word ASC LIMIT ? OFFSET ?"
    params.extend([limit, offset])
    
    cursor.execute(sql, params)
    rows = cursor.fetchall()
    conn.close()
    
    words = []
    for row in rows:
        wd = dict(row)
        wd['definitions'] = json.loads(wd['definitions'])
        words.append(wd)
        
    return {
        'total': total_count,
        'words': words
    }

def get_stats():
    conn = get_db()
    cursor = conn.cursor()
    
    # Counts by mastery level
    cursor.execute("SELECT mastery_level, COUNT(*) FROM words GROUP BY mastery_level")
    rows = cursor.fetchall()
    
    counts = {'new': 0, 'learning': 0, 'mastered': 0}
    for level, count in rows:
        counts[level] = count
        
    # Count due today
    today = datetime.now().date().isoformat()
    cursor.execute("SELECT COUNT(*) FROM words WHERE next_review <= ?", (today,))
    due_today = cursor.fetchone()[0]
    
    conn.close()
    
    total = sum(counts.values())
    return {
        'total': total,
        'new': counts['new'],
        'learning': counts['learning'],
        'mastered': counts['mastered'],
        'due_today': due_today
    }

def save_word_definitions(word_id, definitions):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE words SET definitions = ? WHERE id = ?", (json.dumps(definitions, ensure_ascii=False), word_id))
    conn.commit()
    conn.close()
