import os
import re
import urllib.request
import urllib.parse
import sqlite3
import json
from datetime import datetime

DB_PATH = 'gre_vocab.db'
QA_URL = "https://raw.githubusercontent.com/LER0ever/GRE-CN/master/L-GRE-%E8%AF%8D%E6%B1%87/L-GRE-%E5%86%8D%E8%A6%81%E4%BD%A0%E5%91%BD3000/L-GRE-%E5%86%8D%E8%A6%81%E4%BD%A0%E5%91%BD3000%E9%A1%BA%E5%BA%8F%E7%89%88QA/L-GRE-%E5%86%8D%E8%A6%81%E4%BD%A0%E5%91%BD3000%E9%A1%BA%E5%BA%8F%E7%89%88QA.txt"

def split_en_cn(text):
    """Splits a string containing English followed by Chinese at the first Chinese character."""
    for i, char in enumerate(text):
        if ord(char) >= 0x4E00: # First Chinese character block range
            return text[:i].strip(), text[i:].strip()
    return text.strip(), ""

def parse_qa_file(content):
    words_data = []
    current_word = None
    
    # Split content by lines
    lines = content.split('\n')
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
            
        # Check if line is a word definition header
        if line.startswith('Q:'):
            if current_word:
                words_data.append(current_word)
            
            # Pattern: Q:word  [pronunciation]
            header = line[2:].strip()
            pron_match = re.search(r'\[(.*?)\]', header)
            if pron_match:
                word = header[:pron_match.start()].strip()
                pron = f"[{pron_match.group(1)}]"
            else:
                # Sometimes there's no pronunciation brackets
                word = header
                pron = ""
                
            current_word = {
                'word': word,
                'pronunciation': pron,
                'definitions': []
            }
            
        elif line.startswith('A:') and current_word:
            content_a = line[2:].strip()
            
            # Sense definition: A: ♠考法1  n. 放纵： carefree, freedom from constraint
            if '♠考法' in content_a:
                # Extract POS, Chinese meaning, English meaning
                # Remove "♠考法X" where X is a digit
                cleaned = re.sub(r'♠考法\d+', '', content_a).strip()
                # Split by ':' or '：' to separate POS+Chinese and English meaning
                parts = re.split(r'[:：]', cleaned, 1)
                
                pos_cn = parts[0].strip()
                meaning_en = parts[1].strip() if len(parts) > 1 else ""
                
                # Separate POS and Chinese from pos_cn (e.g., "n. 放纵" or "adj./adv. 异常")
                pos_match = re.match(r'^([a-zA-Z\.\/\s]+)', pos_cn)
                if pos_match:
                    pos = pos_match.group(1).strip()
                    meaning_cn = pos_cn[pos_match.end():].strip()
                else:
                    pos = ""
                    meaning_cn = pos_cn
                    
                current_word['definitions'].append({
                    'pos': pos,
                    'meaning_cn': meaning_cn,
                    'meaning_en': meaning_en,
                    'examples': [],
                    'synonyms': [],
                    'antonyms': []
                })
                
            # Example sentence: A: ♣例  added spices to the stew with complete abandon 肆无忌惮地向炖菜里面加调料
            elif '♣例' in content_a:
                cleaned = content_a.replace('♣例', '').strip()
                en_sentence, cn_translation = split_en_cn(cleaned)
                
                if current_word['definitions']:
                    current_word['definitions'][-1]['examples'].append({
                        'en': en_sentence,
                        'cn': cn_translation
                    })
                    
            # Synonyms: A: ♣近  unconstraint, uninhibitedness
            elif '♣近' in content_a:
                cleaned = content_a.replace('♣近', '').strip()
                syns = [s.strip() for s in re.split(r'[,，]', cleaned) if s.strip()]
                if current_word['definitions']:
                    current_word['definitions'][-1]['synonyms'].extend(syns)
                    
            # Antonyms: A: ♣反  elevate, ennoble
            elif '♣反' in content_a:
                cleaned = content_a.replace('♣反', '').strip()
                ants = [a.strip() for a in re.split(r'[,，]', cleaned) if a.strip()]
                if current_word['definitions']:
                    current_word['definitions'][-1]['antonyms'].extend(ants)
                    
    # Append the last word
    if current_word:
        words_data.append(current_word)
        
    return words_data

def init_db():
    print("Connecting to SQLite database...")
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Drop existing table if any
    cursor.execute("DROP TABLE IF EXISTS words")
    
    # Create words table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS words (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        word TEXT UNIQUE NOT NULL,
        pronunciation TEXT,
        definitions TEXT NOT NULL, -- JSON string
        mastery_level TEXT NOT NULL DEFAULT 'new', -- 'new', 'learning', 'mastered'
        easiness_factor REAL NOT NULL DEFAULT 2.5,
        repetitions INTEGER NOT NULL DEFAULT 0,
        interval INTEGER NOT NULL DEFAULT 0,
        next_review TEXT NOT NULL,
        created_at TEXT NOT NULL
    )
    """)
    
    # Create indexes for fast querying and searching
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_words_word ON words(word)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_words_next_review ON words(next_review)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_words_mastery ON words(mastery_level)")
    
    conn.commit()
    return conn

def main():
    print(f"Downloading GRE dataset from {QA_URL}...")
    try:
        req = urllib.request.Request(
            QA_URL, 
            headers={'User-Agent': 'Mozilla/5.0'}
        )
        with urllib.request.urlopen(req) as response:
            content = response.read().decode('utf-8')
    except Exception as e:
        print(f"Error downloading dataset: {e}")
        return

    print("Parsing dataset...")
    words = parse_qa_file(content)
    print(f"Successfully parsed {len(words)} words.")

    conn = init_db()
    cursor = conn.cursor()
    
    now = datetime.now().isoformat()
    today = datetime.now().date().isoformat()
    
    print("Seeding database...")
    inserted_count = 0
    for w in words:
        try:
            cursor.execute("""
            INSERT INTO words (
                word, pronunciation, definitions, mastery_level, 
                easiness_factor, repetitions, interval, next_review, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                w['word'],
                w['pronunciation'],
                json.dumps(w['definitions'], ensure_ascii=False),
                'new',
                2.5,
                0,
                0,
                today,
                now
            ))
            inserted_count += 1
        except sqlite3.IntegrityError:
            # Skip duplicates if any
            continue
            
    conn.commit()
    conn.close()
    print(f"Database initialized! Seeded {inserted_count} words successfully into '{DB_PATH}'.")

if __name__ == "__main__":
    main()
