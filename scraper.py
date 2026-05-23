import urllib.request
import urllib.parse
import re
from html.parser import HTMLParser

class YoudaoParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_bilingual = False
        self.in_list = False
        self.in_li = False
        self.in_p = False
        self.current_sentences = []
        self.temp_text = []
        self.div_depth = 0
        self.results = []
        
    def handle_starttag(self, tag, attrs):
        attrs_dict = dict(attrs)
        
        # Check for <div id="bilingual">
        if tag == 'div':
            if attrs_dict.get('id') == 'bilingual':
                self.in_bilingual = True
                self.div_depth = 0
            if self.in_bilingual:
                self.div_depth += 1
                
        if self.in_bilingual:
            if tag == 'ul':
                self.in_list = True
            elif tag == 'li' and self.in_list:
                self.in_li = True
                self.current_sentences = []
            elif tag == 'p' and self.in_li:
                self.in_p = True
                self.temp_text = []
                
    def handle_endtag(self, tag):
        if self.in_bilingual:
            if tag == 'div':
                self.div_depth -= 1
                if self.div_depth == 0:
                    self.in_bilingual = False
                    self.in_list = False
            elif tag == 'ul' and self.in_list:
                self.in_list = False
            elif tag == 'li' and self.in_li:
                self.in_li = False
                if len(self.current_sentences) >= 2:
                    eng = self.current_sentences[0]
                    chi = self.current_sentences[1]
                    self.results.append({
                        'en': eng,
                        'cn': chi
                    })
            elif tag == 'p' and self.in_p:
                self.in_p = False
                text = "".join(self.temp_text).strip()
                text = re.sub(r'\s+', ' ', text)
                self.current_sentences.append(text)
                
    def handle_data(self, data):
        if self.in_p:
            self.temp_text.append(data)

def fetch_web_examples(word):
    """
    Fetches bilingual example sentences for a word from Youdao Dictionary.
    Returns a list of dicts: [{'en': '...', 'cn': '...'}, ...]
    """
    word_encoded = urllib.parse.quote(word.strip().lower())
    url = f"https://dict.youdao.com/w/{word_encoded}"
    
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'}
    )
    
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            html = response.read().decode('utf-8')
            
        parser = YoudaoParser()
        parser.feed(html)
        # Limit to top 5 sentences
        return parser.results[:5]
    except Exception as e:
        print(f"Error fetching web examples for '{word}': {e}")
        return []

def enrich_word_in_db(word_id, word_name, current_definitions):
    """
    Fetches web examples and appends/updates them in the database for the given word.
    """
    import database
    
    web_examples = fetch_web_examples(word_name)
    if not web_examples:
        return current_definitions
        
    # Look for an existing "web" definition
    web_def_idx = -1
    for i, d in enumerate(current_definitions):
        if d.get('pos') == 'web':
            web_def_idx = i
            break
            
    web_def = {
        'pos': 'web',
        'meaning_cn': '网络释义/真题例句',
        'meaning_en': 'Web Examples & Contexts',
        'examples': web_examples,
        'synonyms': [],
        'antonyms': []
    }
    
    if web_def_idx != -1:
        current_definitions[web_def_idx] = web_def
    else:
        current_definitions.append(web_def)
        
    database.save_word_definitions(word_id, current_definitions)
    return current_definitions
