/* ==========================================================================
   GRE 3000 Memorizer - Frontend Application Logic
   ========================================================================== */

// Global State
const state = {
    activeTab: 'dashboard',
    stats: { total: 3065, new: 0, learning: 0, mastered: 0, due_today: 0 },
    
    // Review Session State
    session: {
        words: [],
        currentIndex: 0,
        isFlipped: false
    },
    
    // Vocabulary List State
    vocab: {
        words: [],
        total: 0,
        page: 1,
        limit: 15,
        totalPages: 1,
        searchQuery: '',
        statusFilter: ''
    },
    
    // Quiz State
    quiz: {
        source: 'all', // 'all' or 'learned'
        questionCount: 20,
        questions: [],
        currentIndex: 0,
        score: {
            correct: 0,
            wrong: 0,
            answered: 0
        },
        selectedAnswered: false
    }
};

// UI Elements
const el = {
    // Navigation
    navButtons: document.querySelectorAll('.nav-btn'),
    tabContents: document.querySelectorAll('.tab-content'),
    dueBadge: document.getElementById('due-badge'),
    
    // Dashboard
    statsTotal: document.getElementById('stats-total'),
    statsNew: document.getElementById('stats-new'),
    statsLearning: document.getElementById('stats-learning'),
    statsMastered: document.getElementById('stats-mastered'),
    dueCount: document.getElementById('due-count'),
    dueCountTxt: document.getElementById('due-count-txt'),
    startDueBtn: document.getElementById('start-due-btn'),
    barMastered: document.getElementById('bar-mastered'),
    barLearning: document.getElementById('bar-learning'),
    barNew: document.getElementById('bar-new'),
    pctMastered: document.getElementById('pct-mastered'),
    pctLearning: document.getElementById('pct-learning'),
    pctNew: document.getElementById('pct-new'),
    
    // Review / Flashcard
    emptyReviewState: document.getElementById('empty-review-state'),
    flashcardContainer: document.getElementById('flashcard-container'),
    mainFlashcard: document.getElementById('main-flashcard'),
    cardStatusBadge: document.getElementById('card-status-badge'),
    frontWord: document.getElementById('front-word'),
    frontPron: document.getElementById('front-pron'),
    ttsBtn: document.getElementById('tts-btn'),
    backWordTitle: document.getElementById('back-word-title'),
    backPronTitle: document.getElementById('back-pron-title'),
    backDefinitions: document.getElementById('back-definitions'),
    revealControl: document.getElementById('reveal-control'),
    revealCardBtn: document.getElementById('reveal-card-btn'),
    sm2Controls: document.getElementById('sm2-controls'),
    sm2Buttons: document.querySelectorAll('.sm2-btn'),
    sessionIndex: document.getElementById('session-index'),
    sessionTotal: document.getElementById('session-total'),
    sessionProgressFill: document.getElementById('session-progress-fill'),
    backDashBtn: document.getElementById('back-dash-btn'),
    
    // Vocab List
    vocabSearch: document.getElementById('vocab-search'),
    searchClearBtn: document.getElementById('search-clear-btn'),
    vocabFilterStatus: document.getElementById('vocab-filter-status'),
    vocabListTbody: document.getElementById('vocab-list-tbody'),
    pagePrev: document.getElementById('page-prev'),
    pageNext: document.getElementById('page-next'),
    pageCurrent: document.getElementById('page-current'),
    pageTotal: document.getElementById('page-total'),
    
    // Quiz
    quizSetup: document.getElementById('quiz-setup'),
    startQuizBtn: document.getElementById('start-quiz-btn'),
    quizQuestionCount: document.getElementById('quiz-question-count'),
    quizArena: document.getElementById('quiz-arena'),
    quizIndex: document.getElementById('quiz-index'),
    quizTotal: document.getElementById('quiz-total'),
    quizCorrectPct: document.getElementById('quiz-correct-pct'),
    quizCorrectCount: document.getElementById('quiz-correct-count'),
    quizAnsweredCount: document.getElementById('quiz-answered-count'),
    quizProgressFill: document.getElementById('quiz-progress-fill'),
    quizWord: document.getElementById('quiz-word'),
    quizPron: document.getElementById('quiz-pron'),
    quizTtsBtn: document.getElementById('quiz-tts-btn'),
    quizOptions: document.getElementById('quiz-options'),
    quizNextBtn: document.getElementById('quiz-next-btn'),
    quizQuitBtn: document.getElementById('quiz-quit-btn'),
    quizResults: document.getElementById('quiz-results'),
    resTotal: document.getElementById('res-total'),
    resCorrect: document.getElementById('res-correct'),
    resWrong: document.getElementById('res-wrong'),
    resScore: document.getElementById('res-score'),
    quizRestartBtn: document.getElementById('quiz-restart-btn'),
    quizHomeBtn: document.getElementById('quiz-home-btn'),
    
    // Drawer overlay
    wordDrawerOverlay: document.getElementById('word-drawer-overlay'),
    drawerCloseBtn: document.getElementById('drawer-close-btn'),
    drawerWord: document.getElementById('drawer-word'),
    drawerPron: document.getElementById('drawer-pron'),
    drawerTtsBtn: document.getElementById('drawer-tts-btn'),
    drawerStatus: document.getElementById('drawer-status'),
    drawerNextReview: document.getElementById('drawer-next-review'),
    drawerDefinitions: document.getElementById('drawer-definitions'),
    drawerEf: document.getElementById('drawer-ef'),
    drawerReps: document.getElementById('drawer-reps'),
    drawerInterval: document.getElementById('drawer-interval'),
    drawerEnrichBtn: document.getElementById('drawer-enrich-btn'),
    
    // Toast Container
    toastContainer: document.getElementById('toast-container')
};

// Current opening drawer word ID
let activeDrawerWordId = null;

// ==========================================================================
// Initialization
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize navigation tabs
    initTabs();
    
    // 2. Initialize buttons click events
    initClickEvents();
    
    // 3. Load stats
    loadStats();
    
    // 4. Load initial vocabulary page
    loadVocabList();
    
    // 5. Setup keyboard shortcuts for flashcards
    setupKeyboardShortcuts();
    
    // Re-render Lucide icons
    lucide.createIcons();
});

// ==========================================================================
// Navigation & SPA Routing
// ==========================================================================
function initTabs() {
    el.navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            switchTab(targetTab);
        });
    });
}

function switchTab(tabId) {
    state.activeTab = tabId;
    
    // Update active tab buttons styling
    el.navButtons.forEach(btn => {
        if (btn.getAttribute('data-tab') === tabId) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    // Show active section and hide others
    el.tabContents.forEach(content => {
        if (content.getAttribute('id') === tabId) {
            content.classList.add('active');
        } else {
            content.classList.remove('active');
        }
    });
    
    // Tab-specific loading actions
    if (tabId === 'dashboard') {
        loadStats();
    } else if (tabId === 'review') {
        startReviewSession();
    } else if (tabId === 'vocab') {
        loadVocabList();
    } else if (tabId === 'quiz') {
        resetQuizScreen();
    }
}

// ==========================================================================
// Database stats fetching & progress updating
// ==========================================================================
async function loadStats() {
    try {
        const response = await fetch('/api/stats');
        if (!response.ok) throw new Error('获取统计数据失败');
        
        const data = await response.json();
        state.stats = data;
        
        // Update stats card UI
        el.statsTotal.textContent = data.total.toLocaleString();
        el.statsNew.textContent = data.new.toLocaleString();
        el.statsLearning.textContent = data.learning.toLocaleString();
        el.statsMastered.textContent = data.mastered.toLocaleString();
        
        // Due today texts
        el.dueCount.textContent = data.due_today;
        el.dueCountTxt.textContent = data.due_today;
        
        // Navigation badge
        if (data.due_today > 0) {
            el.dueBadge.textContent = data.due_today;
            el.dueBadge.classList.remove('hidden');
        } else {
            el.dueBadge.textContent = '0';
            el.dueBadge.classList.add('hidden');
        }
        
        // Percentages & progress bars
        const pctMasteredVal = data.total > 0 ? Math.round((data.mastered / data.total) * 100) : 0;
        const pctLearningVal = data.total > 0 ? Math.round((data.learning / data.total) * 100) : 0;
        const pctNewVal = data.total > 0 ? (100 - pctMasteredVal - pctLearningVal) : 0;
        
        el.pctMastered.textContent = `${pctMasteredVal}%`;
        el.pctLearning.textContent = `${pctLearningVal}%`;
        el.pctNew.textContent = `${pctNewVal}%`;
        
        el.barMastered.style.width = `${pctMasteredVal}%`;
        el.barLearning.style.width = `${pctLearningVal}%`;
        el.barNew.style.width = `${pctNewVal}%`;
        
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// ==========================================================================
// Spaced Repetition Flashcard Review Session Flow
// ==========================================================================
async function startReviewSession() {
    try {
        // Fetch up to 20 due words
        const response = await fetch('/api/session/next?limit=25');
        if (!response.ok) throw new Error('加载复习内容失败');
        
        const data = await response.json();
        state.session.words = data.words;
        state.session.currentIndex = 0;
        state.session.isFlipped = false;
        
        renderCurrentFlashcard();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function renderCurrentFlashcard() {
    const list = state.session.words;
    const index = state.session.currentIndex;
    
    // Check if session is completed
    if (list.length === 0 || index >= list.length) {
        el.emptyReviewState.classList.remove('hidden');
        el.flashcardContainer.classList.add('hidden');
        el.sessionIndex.textContent = '0';
        el.sessionTotal.textContent = '0';
        el.sessionProgressFill.style.width = '100%';
        return;
    }
    
    el.emptyReviewState.classList.add('hidden');
    el.flashcardContainer.classList.remove('hidden');
    
    // Update progress numbers
    el.sessionIndex.textContent = index + 1;
    el.sessionTotal.textContent = list.length;
    el.sessionProgressFill.style.width = `${((index) / list.length) * 100}%`;
    
    const word = list[index];
    
    // Front card side details
    el.frontWord.textContent = word.word;
    el.frontPron.textContent = word.pronunciation || '';
    
    // Front card status badge
    el.cardStatusBadge.textContent = translateStatus(word.mastery_level);
    el.cardStatusBadge.className = `badge-status status-${word.mastery_level}`;
    
    // Back card details
    el.backWordTitle.textContent = word.word;
    el.backPronTitle.textContent = word.pronunciation || '';
    
    // Generate definitions list for the back card
    renderDefinitionsHTML(word.definitions, el.backDefinitions);
    
    // Ensure card is face down initially
    el.mainFlashcard.classList.remove('flipped');
    state.session.isFlipped = false;
    
    // Reset control buttons
    el.revealControl.classList.remove('hidden');
    el.sm2Controls.classList.add('hidden');
    
    // Auto speak pronunciation on new card
    speakWord(word.word);
    
    lucide.createIcons();
}

function renderDefinitionsHTML(definitions, targetContainer) {
    targetContainer.innerHTML = '';
    
    definitions.forEach(def => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'def-item';
        
        let posClass = def.pos ? `pos-${def.pos.replace('.', '')}` : '';
        
        let exampleHTML = '';
        if (def.examples && def.examples.length > 0) {
            exampleHTML = `
                <div class="examples-list">
                    ${def.examples.map(ex => `
                        <div class="example-item">
                            <span class="example-en">${highlightWord(ex.en, state.session.words[state.session.currentIndex]?.word)}</span>
                            <span class="example-cn">${ex.cn}</span>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        let synHTML = '';
        if (def.synonyms && def.synonyms.length > 0) {
            synHTML = `
                <div class="syn-list">
                    <span class="label-sa">近义词:</span>
                    <div class="sa-tags">
                        ${def.synonyms.map(s => `<span class="sa-tag">${s}</span>`).join('')}
                    </div>
                </div>
            `;
        }
        
        let antHTML = '';
        if (def.antonyms && def.antonyms.length > 0) {
            antHTML = `
                <div class="ant-list">
                    <span class="label-sa">反义词:</span>
                    <div class="sa-tags">
                        ${def.antonyms.map(a => `<span class="sa-tag">${a}</span>`).join('')}
                    </div>
                </div>
            `;
        }
        
        itemDiv.innerHTML = `
            <div class="def-header">
                <span class="def-pos ${posClass}">${def.pos || 'n.'}</span>
                <span class="def-meaning-cn">${def.meaning_cn}</span>
            </div>
            ${def.meaning_en ? `<p class="def-meaning-en">${def.meaning_en}</p>` : ''}
            ${exampleHTML}
            <div class="syn-ant-box">
                ${synHTML}
                ${antHTML}
            </div>
        `;
        
        targetContainer.appendChild(itemDiv);
    });
}

function flipFlashcard() {
    if (state.session.words.length === 0) return;
    
    state.session.isFlipped = !state.session.isFlipped;
    if (state.session.isFlipped) {
        el.mainFlashcard.classList.add('flipped');
        el.revealControl.classList.add('hidden');
        el.sm2Controls.classList.remove('hidden');
    } else {
        el.mainFlashcard.classList.remove('flipped');
        el.revealControl.classList.remove('hidden');
        el.sm2Controls.classList.add('hidden');
    }
}

async function handleReviewSelection(quality) {
    const word = state.session.words[state.session.currentIndex];
    
    try {
        // Send review response to SM-2 endpoint
        const response = await fetch(`/api/words/${word.id}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quality: parseInt(quality) })
        });
        
        if (!response.ok) throw new Error('保存学习进度失败');
        
        showToast('已记录记忆反馈！', 'success');
        
        // Go to next card
        state.session.currentIndex++;
        renderCurrentFlashcard();
        
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// Helper to translate status string
function translateStatus(level) {
    switch (level) {
        case 'new': return '未学';
        case 'learning': return '学习中';
        case 'mastered': return '熟练';
        default: return '未学';
    }
}

// Highlight word in sentences
function highlightWord(sentence, word) {
    if (!word || !sentence) return sentence;
    const escapedWord = word.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`\\b(${escapedWord}[a-z]*)\\b`, 'gi');
    return sentence.replace(regex, '<strong>$1</strong>');
}

// ==========================================================================
// Vocabulary Table List, Searching and Seeding
// ==========================================================================
async function loadVocabList() {
    const { page, limit, searchQuery, statusFilter } = state.vocab;
    
    try {
        el.vocabListTbody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding: 40px; text-align: center; color: var(--text-secondary);"><i data-lucide="loader" class="animate-spin" style="margin-right: 8px;"></i> 正在载入词汇...</td></tr>`;
        lucide.createIcons();
        
        const queryParams = new URLSearchParams({
            page: page,
            limit: limit,
            query: searchQuery,
            mastery: statusFilter
        });
        
        const response = await fetch(`/api/words?${queryParams}`);
        if (!response.ok) throw new Error('无法拉取词汇列表');
        
        const data = await response.json();
        state.vocab.words = data.words;
        state.vocab.total = data.total;
        state.vocab.totalPages = Math.ceil(data.total / limit) || 1;
        
        renderVocabTable();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function renderVocabTable() {
    el.vocabListTbody.innerHTML = '';
    
    if (state.vocab.words.length === 0) {
        el.vocabListTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-secondary); padding: 40px;">没有找到符合条件的单词</td></tr>`;
        return;
    }
    
    state.vocab.words.forEach(w => {
        const tr = document.createElement('tr');
        
        // Summarize definitions
        const meaningSummary = w.definitions.map(d => `${d.pos || 'n.'} ${d.meaning_cn}`).join('; ');
        
        tr.innerHTML = `
            <td class="word-cell">${w.word}</td>
            <td class="pron-cell">${w.pronunciation || ''}</td>
            <td class="meaning-cell" title="${meaningSummary}">${meaningSummary}</td>
            <td>
                <span class="badge-status status-${w.mastery_level}">${translateStatus(w.mastery_level)}</span>
            </td>
            <td class="text-right">
                <button class="btn btn-secondary btn-table-view" data-id="${w.id}" style="padding: 6px 12px; font-size: 12px; border-radius: 6px;">
                    查看详情
                </button>
            </td>
        `;
        
        el.vocabListTbody.appendChild(tr);
    });
    
    // Bind table buttons view handler
    document.querySelectorAll('.btn-table-view').forEach(btn => {
        btn.addEventListener('click', () => {
            const wordId = btn.getAttribute('data-id');
            openWordDrawer(wordId);
        });
    });
    
    // Update pagination tags
    el.pageCurrent.textContent = state.vocab.page;
    el.pageTotal.textContent = state.vocab.totalPages;
    
    // Enable/disable navigation buttons
    el.pagePrev.disabled = state.vocab.page <= 1;
    el.pageNext.disabled = state.vocab.page >= state.vocab.totalPages;
}

// ==========================================================================
// Word Detail Slide-in Drawer Dialog
// ==========================================================================
async function openWordDrawer(wordId) {
    try {
        const response = await fetch(`/api/words/${wordId}`);
        if (!response.ok) throw new Error('读取单词详情失败');
        
        const word = await response.json();
        activeDrawerWordId = word.id;
        
        // Set drawer values
        el.drawerWord.textContent = word.word;
        el.drawerPron.textContent = word.pronunciation || '';
        el.drawerStatus.textContent = translateStatus(word.mastery_level);
        el.drawerStatus.className = `badge-status status-${word.mastery_level}`;
        
        // Next review date
        const reviewDate = word.next_review ? new Date(word.next_review).toLocaleDateString('zh-CN') : '-';
        el.drawerNextReview.textContent = word.repetitions > 0 ? reviewDate : '复习后安排';
        
        // SM-2 details
        el.drawerEf.textContent = word.easiness_factor.toFixed(2);
        el.drawerReps.textContent = word.repetitions;
        el.drawerInterval.textContent = word.interval;
        
        // Definitions html list
        renderDefinitionsHTML(word.definitions, el.drawerDefinitions);
        
        // Check if there is already a web-enriched section
        const hasWebEnrich = word.definitions.some(d => d.pos === 'web');
        if (hasWebEnrich) {
            el.drawerEnrichBtn.innerHTML = `<i data-lucide="globe"></i> 更新联网真题例句`;
        } else {
            el.drawerEnrichBtn.innerHTML = `<i data-lucide="globe"></i> 联网爬取真题例句`;
        }
        
        // Show drawer overlay
        el.wordDrawerOverlay.classList.remove('hidden');
        setTimeout(() => el.wordDrawerOverlay.classList.add('active'), 10);
        
        // Bind TTS voice button for drawer
        el.drawerTtsBtn.onclick = () => speakWord(word.word);
        
        lucide.createIcons();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function closeWordDrawer() {
    el.wordDrawerOverlay.classList.remove('active');
    setTimeout(() => {
        el.wordDrawerOverlay.classList.add('hidden');
        activeDrawerWordId = null;
    }, 300);
}

async function handleWordEnrichment() {
    if (!activeDrawerWordId) return;
    
    // Set button loading state
    const originalContent = el.drawerEnrichBtn.innerHTML;
    el.drawerEnrichBtn.disabled = true;
    el.drawerEnrichBtn.innerHTML = `<i data-lucide="loader" class="animate-spin" style="margin-right: 6px;"></i> 正在联网爬取...`;
    lucide.createIcons();
    
    try {
        const response = await fetch(`/api/words/${activeDrawerWordId}/enrich`, {
            method: 'POST'
        });
        
        if (!response.ok) throw new Error('联网更新单词失败');
        
        const updatedWord = await response.json();
        
        // Re-render definitions in drawer
        renderDefinitionsHTML(updatedWord.definitions, el.drawerDefinitions);
        
        el.drawerEnrichBtn.innerHTML = `<i data-lucide="globe"></i> 更新联网真题例句`;
        showToast(`成功为单词 '${updatedWord.word}' 补充真题网络例句！`, 'success');
        
        // If we came from the vocabulary list, refresh it
        if (state.activeTab === 'vocab') {
            loadVocabList();
        }
    } catch (error) {
        showToast(error.message, 'error');
        el.drawerEnrichBtn.innerHTML = originalContent;
    } finally {
        el.drawerEnrichBtn.disabled = false;
        lucide.createIcons();
    }
}

// ==========================================================================
// Quiz Mode Engine (Generating Multiple Choices in Browser)
// ==========================================================================
function resetQuizScreen() {
    el.quizSetup.classList.remove('hidden');
    el.quizArena.classList.add('hidden');
    el.quizResults.classList.add('hidden');
}

async function startQuiz() {
    const source = document.querySelector('input[name="quiz-source"]:checked').value;
    const count = parseInt(el.quizQuestionCount.value);
    
    state.quiz.source = source;
    state.quiz.questionCount = count;
    
    // Put UI into loading mode
    el.startQuizBtn.disabled = true;
    el.startQuizBtn.innerHTML = `<i data-lucide="loader" class="animate-spin"></i> 正在生成题目...`;
    lucide.createIcons();
    
    try {
        // Fetch vocabulary data to build incorrect choice pools and targets
        // If "learned" chosen, we'll fetch only 'learning' and 'mastered' status.
        let fetchUrl = '/api/words?limit=100&page=1';
        if (source === 'learned') {
            // We fetch learning and mastered words. If too few, we fallback to all
            const resLearning = await fetch('/api/words?limit=100&mastery=learning');
            const resMastered = await fetch('/api/words?limit=100&mastery=mastered');
            
            const lData = await resLearning.json();
            const mData = await resMastered.json();
            
            let pool = [...lData.words, ...mData.words];
            if (pool.length < 5) {
                throw new Error('已学单词数量不足 (需至少 5 个)，请使用全体词库测验');
            }
            buildQuizQuestions(pool, count);
        } else {
            // Generate quiz questions from general list
            // We'll fetch random pages from the database
            const randomPage = Math.floor(Math.random() * 30) + 1; // 1-30 pages (out of ~60 pages of 50 words)
            const response = await fetch(`/api/words?limit=100&page=${randomPage}`);
            if (!response.ok) throw new Error('拉取词汇池失败');
            const data = await response.json();
            
            buildQuizQuestions(data.words, count);
        }
        
        // Setup quiz state
        state.quiz.currentIndex = 0;
        state.quiz.score = { correct: 0, wrong: 0, answered: 0 };
        state.quiz.selectedAnswered = false;
        
        // Transition screens
        el.quizSetup.classList.add('hidden');
        el.quizArena.classList.remove('hidden');
        
        renderQuizQuestion();
        
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        el.startQuizBtn.disabled = false;
        el.startQuizBtn.innerHTML = `<i data-lucide="play-circle"></i> 开始测验`;
        lucide.createIcons();
    }
}

function buildQuizQuestions(wordPool, totalQuestions) {
    // Shuffle the pool
    const shuffledPool = [...wordPool].sort(() => 0.5 - Math.random());
    const limit = Math.min(totalQuestions, shuffledPool.length);
    
    state.quiz.questions = [];
    
    for (let i = 0; i < limit; i++) {
        const target = shuffledPool[i];
        
        // Find 3 incorrect answers
        // Extract translations for choices
        const correctTranslation = formatWordDefinitionSummary(target);
        
        const incorrectPool = shuffledPool.filter(w => w.id !== target.id);
        const incorrectShuffled = incorrectPool.sort(() => 0.5 - Math.random());
        
        const choices = [
            { text: correctTranslation, isCorrect: true }
        ];
        
        // Grab 3 unique incorrect answers
        let addedCount = 0;
        for (let j = 0; j < incorrectShuffled.length && addedCount < 3; j++) {
            const translation = formatWordDefinitionSummary(incorrectShuffled[j]);
            // Avoid duplicate translations in options
            if (!choices.some(c => c.text === translation)) {
                choices.push({ text: translation, isCorrect: false });
                addedCount++;
            }
        }
        
        // If we failed to get 3, fallback
        while (choices.length < 4) {
            choices.push({ text: "备选错误项含义说明...", isCorrect: false });
        }
        
        // Shuffle the 4 choices
        const shuffledChoices = choices.sort(() => 0.5 - Math.random());
        
        state.quiz.questions.push({
            word: target.word,
            pronunciation: target.pronunciation,
            correctAnswerText: correctTranslation,
            options: shuffledChoices
        });
    }
}

function formatWordDefinitionSummary(word) {
    if (!word.definitions || word.definitions.length === 0) return "无释义";
    // Map: POS + Meaning CN
    return word.definitions
        .filter(d => d.pos !== 'web') // skip web examples
        .map(d => `${d.pos || 'n.'} ${d.meaning_cn}`)
        .join('; ');
}

function renderQuizQuestion() {
    const currentQ = state.quiz.questions[state.quiz.currentIndex];
    
    // Progress
    el.quizIndex.textContent = state.quiz.currentIndex + 1;
    el.quizTotal.textContent = state.quiz.questions.length;
    
    const pct = state.quiz.score.answered > 0 
        ? Math.round((state.quiz.score.correct / state.quiz.score.answered) * 100) 
        : 100;
        
    el.quizCorrectPct.textContent = `${pct}%`;
    el.quizCorrectCount.textContent = state.quiz.score.correct;
    el.quizAnsweredCount.textContent = state.quiz.score.answered;
    
    el.quizProgressFill.style.width = `${(state.quiz.currentIndex / state.quiz.questions.length) * 100}%`;
    
    // Load Word details
    el.quizWord.textContent = currentQ.word;
    el.quizPron.textContent = currentQ.pronunciation || '';
    el.quizTtsBtn.onclick = () => speakWord(currentQ.word);
    
    // Auto speak
    speakWord(currentQ.word);
    
    // Load choices
    el.quizOptions.innerHTML = '';
    state.quiz.selectedAnswered = false;
    el.quizNextBtn.classList.add('hidden');
    
    const indexes = ['A', 'B', 'C', 'D'];
    currentQ.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'quiz-option-btn';
        btn.innerHTML = `
            <span class="badge-index">${indexes[idx]}</span>
            <span class="opt-text">${opt.text}</span>
        `;
        
        btn.addEventListener('click', () => handleQuizSelection(btn, opt.isCorrect));
        el.quizOptions.appendChild(btn);
    });
    
    lucide.createIcons();
}

function handleQuizSelection(buttonEl, isCorrect) {
    if (state.quiz.selectedAnswered) return; // allow only one answer selection
    
    state.quiz.selectedAnswered = true;
    state.quiz.score.answered++;
    
    // Highlight correct & incorrect choices
    const optionBtns = el.quizOptions.querySelectorAll('.quiz-option-btn');
    
    if (isCorrect) {
        state.quiz.score.correct++;
        buttonEl.classList.add('correct');
        showToast('回答正确！', 'success');
    } else {
        state.quiz.score.wrong++;
        buttonEl.classList.add('wrong');
        
        // Show where the correct option was
        optionBtns.forEach(btn => {
            const optText = btn.querySelector('.opt-text').textContent;
            const currentQuestion = state.quiz.questions[state.quiz.currentIndex];
            if (optText === currentQuestion.correctAnswerText) {
                btn.classList.add('correct');
            }
        });
        showToast('回答错误，继续加油！', 'error');
    }
    
    // Update header scores
    const pct = Math.round((state.quiz.score.correct / state.quiz.score.answered) * 100);
    el.quizCorrectPct.textContent = `${pct}%`;
    el.quizCorrectCount.textContent = state.quiz.score.correct;
    el.quizAnsweredCount.textContent = state.quiz.score.answered;
    
    // Show Next button
    el.quizNextBtn.classList.remove('hidden');
}

function handleQuizNext() {
    state.quiz.currentIndex++;
    
    if (state.quiz.currentIndex >= state.quiz.questions.length) {
        // Quiz completed
        showQuizResults();
    } else {
        renderQuizQuestion();
    }
}

function showQuizResults() {
    el.quizArena.classList.add('hidden');
    el.quizResults.classList.remove('hidden');
    
    const correct = state.quiz.score.correct;
    const total = state.quiz.questions.length;
    const wrong = total - correct;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    
    el.resTotal.textContent = total;
    el.resCorrect.textContent = correct;
    el.resWrong.textContent = wrong;
    el.resScore.textContent = `${pct}%`;
}

// ==========================================================================
// Text-to-Speech (TTS) Voice Engine
// ==========================================================================
function speakWord(word) {
    if (!window.speechSynthesis) return;
    
    // Cancel any ongoing speeches
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.85; // slightly slower pronunciation for clarity
    
    // Search for a premium English speaker if available
    const voices = window.speechSynthesis.getVoices();
    const engVoice = voices.find(v => v.lang.startsWith('en-US') && v.name.includes('Google')) 
                  || voices.find(v => v.lang.startsWith('en')) 
                  || voices.find(v => v.lang.startsWith('en-US'));
                  
    if (engVoice) {
        utterance.voice = engVoice;
    }
    
    window.speechSynthesis.speak(utterance);
}

// ==========================================================================
// User Interaction Click Bindings
// ==========================================================================
function initClickEvents() {
    // 1. Dashboard start review button
    el.startDueBtn.addEventListener('click', () => {
        switchTab('review');
    });
    
    // 2. Review flip & control actions
    el.revealCardBtn.addEventListener('click', flipFlashcard);
    el.mainFlashcard.addEventListener('click', (e) => {
        // Avoid flip trigger if users clicked internal elements like pronunciation button
        if (e.target.closest('.speak-btn') || e.target.closest('.card-back-scrollable')) return;
        flipFlashcard();
    });
    
    // Spaced repetition review choices
    el.sm2Buttons.forEach(btn => {
        btn.addEventListener('click', () => {
            const quality = btn.getAttribute('data-quality');
            handleReviewSelection(quality);
        });
    });
    
    el.backDashBtn.addEventListener('click', () => {
        switchTab('dashboard');
    });
    
    // 3. Vocab List pagination and filters
    el.vocabSearch.addEventListener('input', (e) => {
        state.vocab.searchQuery = e.target.value;
        state.vocab.page = 1; // Reset to page 1 on search
        
        if (e.target.value) {
            el.searchClearBtn.classList.remove('hidden');
        } else {
            el.searchClearBtn.classList.add('hidden');
        }
        
        // Debounce search lookup
        debounce(loadVocabList, 400)();
    });
    
    el.searchClearBtn.addEventListener('click', () => {
        el.vocabSearch.value = '';
        state.vocab.searchQuery = '';
        state.vocab.page = 1;
        el.searchClearBtn.classList.add('hidden');
        loadVocabList();
    });
    
    el.vocabFilterStatus.addEventListener('change', (e) => {
        state.vocab.statusFilter = e.target.value;
        state.vocab.page = 1;
        loadVocabList();
    });
    
    el.pagePrev.addEventListener('click', () => {
        if (state.vocab.page > 1) {
            state.vocab.page--;
            loadVocabList();
        }
    });
    
    el.pageNext.addEventListener('click', () => {
        if (state.vocab.page < state.vocab.totalPages) {
            state.vocab.page++;
            loadVocabList();
        }
    });
    
    // 4. Modal Drawer Close and Enrich Action
    el.drawerCloseBtn.addEventListener('click', closeWordDrawer);
    el.wordDrawerOverlay.addEventListener('click', (e) => {
        if (e.target === el.wordDrawerOverlay) closeWordDrawer();
    });
    
    el.drawerEnrichBtn.addEventListener('click', handleWordEnrichment);
    
    // 5. Quiz Arena Actions
    el.startQuizBtn.addEventListener('click', startQuiz);
    el.quizNextBtn.addEventListener('click', handleQuizNext);
    el.quizQuitBtn.addEventListener('click', resetQuizScreen);
    el.quizRestartBtn.addEventListener('click', resetQuizScreen);
    el.quizHomeBtn.addEventListener('click', () => {
        resetQuizScreen();
        switchTab('dashboard');
    });
    
    // Binding speak pronunciation for card view
    el.ttsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const word = state.session.words[state.session.currentIndex]?.word;
        if (word) speakWord(word);
    });
}

// Keyboard shortcuts for quick flashcard interactions
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        if (state.activeTab !== 'review') return;
        if (state.session.words.length === 0) return;
        
        // Spacebar to flip card
        if (e.code === 'Space') {
            e.preventDefault();
            flipFlashcard();
        }
        
        // Numbers 1, 2, 3, 4 to submit reviews when card is flipped
        if (state.session.isFlipped && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
            e.preventDefault();
            const mappings = {
                'Digit1': 1, // Forgot
                'Digit2': 3, // Hard
                'Digit3': 4, // Good
                'Digit4': 5  // Easy
            };
            handleReviewSelection(mappings[e.code]);
        }
    });
}

// Helper: Debounce function
let debounceTimer;
function debounce(func, delay) {
    return function() {
        const context = this;
        const args = arguments;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => func.apply(context, args), delay);
    };
}

// ==========================================================================
// Toast Notification Alerts
// ==========================================================================
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconName = 'info';
    if (type === 'success') iconName = 'check-circle';
    if (type === 'error') iconName = 'alert-circle';
    
    toast.innerHTML = `
        <i data-lucide="${iconName}"></i>
        <span>${message}</span>
    `;
    
    el.toastContainer.appendChild(toast);
    lucide.createIcons();
    
    // Anim entry
    setTimeout(() => toast.classList.add('show'), 50);
    
    // Auto dismiss
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}
