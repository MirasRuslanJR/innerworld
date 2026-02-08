// ==================== ИСПРАВЛЕНИЕ БАГОВ ====================
// Защита от дублирования действий
let actionLocked = false;
let typeTextInterval = null;

// ==================== ЗВУКОВАЯ СИСТЕМА ====================
class SoundSystem {
    constructor() {
        this.enabled = true;
        this.volume = 0.7;
        this.context = null;
        this.sounds = {};
        this.init();
    }
    
    init() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.context = new AudioContext();
        } catch (e) {
            console.log('Web Audio API not supported');
            this.enabled = false;
        }
    }
    
    play(type) {
        if (!this.enabled || !this.context) return;
        
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();
        
        osc.connect(gain);
        gain.connect(this.context.destination);
        
        gain.gain.value = this.volume * 0.3;
        
        switch(type) {
            case 'select':
                osc.frequency.value = 400;
                osc.type = 'square';
                gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + 0.1);
                break;
            case 'damage':
                osc.frequency.value = 150;
                osc.type = 'sawtooth';
                gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + 0.2);
                break;
            case 'heal':
                osc.frequency.value = 600;
                osc.type = 'sine';
                gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + 0.3);
                break;
            case 'text':
                osc.frequency.value = 800;
                osc.type = 'square';
                gain.gain.value = this.volume * 0.1;
                gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + 0.03);
                break;
        }
        
        osc.start();
        osc.stop(this.context.currentTime + 0.5);
    }
}

const soundSystem = new SoundSystem();

// ==================== ДАННЫЕ ИГРЫ ====================

const ITEMS = {
    healing_tea: {
        name: 'Целебный Чай',
        icon: '🍵',
        description: 'Восстанавливает 20 HP. Вкус... спокойствия.',
        type: 'heal',
        value: 20,
        battle: true
    },
    ancient_scroll: {
        name: 'Древний Свиток',
        icon: '📜',
        description: 'Содержит мудрость. Увеличивает защиту.',
        type: 'buff',
        value: 'defense',
        battle: true
    },
    star_fragment: {
        name: 'Осколок Звезды',
        icon: '⭐',
        description: 'Частица света. Полное восстановление HP.',
        type: 'heal',
        value: 999,
        battle: true
    },
    courage_charm: {
        name: 'Амулет Смелости',
        icon: '🛡️',
        description: 'Даёт силы продолжать. +10 к макс. HP.',
        type: 'permanent',
        value: 'maxhp',
        battle: false
    }
};

const ENEMIES = {
    perfectionist: {
        name: 'ПЕРФЕКЦИОНИСТ',
        sprite: '👔',
        maxHp: 120,
        attacks: [
            { pattern: 'bars', speed: 4, duration: 6000, text: '*Устанавливает невозможно высокую планку!' },
            { pattern: 'grid', speed: 3, duration: 7000, text: '*Всё должно быть идеально!' },
            { pattern: 'chase', speed: 5, duration: 6500, text: '*Никаких ошибок!' }
        ],
        acts: [
            { id: 'compliment', text: 'Похвалить', response: '* Ты говоришь, что даже несовершенство прекрасно.', effect: 'mercy+10' },
            { id: 'show_mistake', text: 'Показать ошибку', response: '* Ты показываешь свою ошибку. Перфекционист в шоке.', effect: 'mercy+20' },
            { id: 'accept', text: 'Принять', response: '* Ты принимаешь себя несовершенным. Перфекционист слабеет.', effect: 'mercy+30' }
        ],
        mercyThreshold: 50,
        mercyText: '* Перфекционист больше не может требовать невозможного...',
        spareDialogue: '"Может... может не всё должно быть идеальным..."',
        dropItem: 'ancient_scroll',
        lightReward: 10
    },
    
    procrastinator: {
        name: 'ПРОКРАСТИНАТОР',
        sprite: '😴',
        maxHp: 100,
        attacks: [
            { pattern: 'slow', speed: 2, duration: 8000, text: '*Замедляет время...' },
            { pattern: 'fog', speed: 3, duration: 7000, text: '*Окутывает туманом "завтра"!' },
            { pattern: 'chains', speed: 4, duration: 6000, text: '*Сковывает цепями отговорок!' }
        ],
        acts: [
            { id: 'encourage', text: 'Подбодрить', response: '* Ты говоришь: "Начни прямо сейчас!". Действует!', effect: 'mercy+15' },
            { id: 'small_step', text: 'Малый шаг', response: '* Ты предлагаешь сделать один маленький шаг. Это работает!', effect: 'mercy+25' },
            { id: 'now', text: 'СЕЙЧАС!', response: '* Ты кричишь: "СЕЙЧАС!" Прокрастинатор вздрагивает!', effect: 'mercy+35' }
        ],
        mercyThreshold: 60,
        mercyText: '* Прокрастинатор понимает, что "завтра" никогда не наступит...',
        spareDialogue: '"Ладно, ладно... может быть... прямо сейчас..."',
        dropItem: 'healing_tea',
        lightReward: 12
    },
    
    anxiety: {
        name: 'ТРЕВОГА',
        sprite: '😰',
        maxHp: 150,
        attacks: [
            { pattern: 'swarm', speed: 5, duration: 7000, text: '*Рой мыслей атакует!' },
            { pattern: 'spiral', speed: 4, duration: 8000, text: '*Спираль паники!' },
            { pattern: 'walls', speed: 6, duration: 6000, text: '*Стены катастрофических сценариев!' }
        ],
        acts: [
            { id: 'breathe', text: 'Дышать', response: '* Ты делаешь глубокий вдох. Тревога отступает.', effect: 'mercy+20' },
            { id: 'ground', text: 'Заземлиться', response: '* Ты фокусируешься на настоящем моменте.', effect: 'mercy+25' },
            { id: 'accept_fear', text: 'Принять страх', response: '* Ты принимаешь свой страх. Тревога теряет силу.', effect: 'mercy+30' }
        ],
        mercyThreshold: 70,
        mercyText: '* Тревога понимает, что не всё так страшно...',
        spareDialogue: '"Может... всё будет хорошо..."',
        dropItem: 'courage_charm',
        lightReward: 15
    },
    
    comparer: {
        name: 'СРАВНИВАТЕЛЬ',
        sprite: '👥',
        maxHp: 130,
        attacks: [
            { pattern: 'mirrors', speed: 4, duration: 7000, text: '*Показывает зеркала чужих успехов!' },
            { pattern: 'rankings', speed: 5, duration: 6500, text: '*Выстраивает рейтинги!' },
            { pattern: 'split', speed: 4, duration: 7500, text: '*Делит на "лучше" и "хуже"!' }
        ],
        acts: [
            { id: 'unique', text: 'Уникальность', response: '* Ты говоришь: "Я не должен быть как они".', effect: 'mercy+20' },
            { id: 'own_pace', text: 'Свой темп', response: '* Ты идёшь своим путём. Сравниватель путается.', effect: 'mercy+25' },
            { id: 'not_race', text: 'Не гонка', response: '* Ты объясняешь: это не соревнование.', effect: 'mercy+30' }
        ],
        mercyThreshold: 65,
        mercyText: '* Сравниватель понимает бессмысленность сравнений...',
        spareDialogue: '"Ты прав... каждый на своём пути..."',
        dropItem: 'star_fragment',
        lightReward: 13
    },
    
    impostor: {
        name: 'САМОЗВАНЕЦ',
        sprite: '🎭',
        maxHp: 160,
        attacks: [
            { pattern: 'masks', speed: 5, duration: 7500, text: '*Срывает маски!' },
            { pattern: 'void', speed: 4, duration: 8000, text: '*Пустота недостойности!' },
            { pattern: 'reveal', speed: 6, duration: 6500, text: '*Угроза разоблачения!' }
        ],
        acts: [
            { id: 'earned', text: 'Заслужил', response: '* Ты перечисляешь свои достижения.', effect: 'mercy+20' },
            { id: 'deserve', text: 'Достоин', response: '* Ты утверждаешь: "Я имею право быть здесь!"', effect: 'mercy+28' },
            { id: 'real', text: 'Настоящий', response: '* Ты признаёшь себя настоящим. Самозванец слабеет.', effect: 'mercy+32' }
        ],
        mercyThreshold: 70,
        mercyText: '* Самозванец признаёт твою подлинность...',
        spareDialogue: '"Прости... ты не обманщик... ты настоящий..."',
        dropItem: 'courage_charm',
        lightReward: 18
    },
    
    loneliness: {
        name: 'ОДИНОЧЕСТВО',
        sprite: '🌑',
        maxHp: 140,
        attacks: [
            { pattern: 'void', speed: 3, duration: 9000, text: '*Пустота изоляции...' },
            { pattern: 'echo', speed: 4, duration: 7500, text: '*Эхо твоего голоса...' },
            { pattern: 'distance', speed: 5, duration: 7000, text: '*Расстояние между людьми...' }
        ],
        acts: [
            { id: 'reach_out', text: 'Протянуть руку', response: '* Ты делаешь шаг навстречу.', effect: 'mercy+25' },
            { id: 'connect', text: 'Связаться', response: '* Ты вспоминаешь о тех, кто рядом.', effect: 'mercy+30' },
            { id: 'together', text: 'Вместе', response: '* Ты понимаешь: ты не одинок.', effect: 'mercy+35' }
        ],
        mercyThreshold: 75,
        mercyText: '* Одиночество рассеивается в свете связей...',
        spareDialogue: '"Может... ты не одинок... никогда не был..."',
        dropItem: 'star_fragment',
        lightReward: 16
    },
    
    burnout: {
        name: 'ВЫГОРАНИЕ',
        sprite: '🔥',
        maxHp: 200,
        attacks: [
            { pattern: 'flames', speed: 6, duration: 8000, text: '*Пламя истощения поглощает всё!' },
            { pattern: 'drain', speed: 5, duration: 9000, text: '*Высасывает последние силы!' },
            { pattern: 'collapse', speed: 7, duration: 7000, text: '*БОЛЬШЕ НЕ МОЖЕШЬ!' }
        ],
        acts: [
            { id: 'rest', text: 'Отдохнуть', response: '* Ты делаешь паузу. Пламя слабеет.', effect: 'mercy+15,heal+10' },
            { id: 'boundaries', text: 'Границы', response: '* Ты устанавливаешь границы. Это помогает.', effect: 'mercy+20' },
            { id: 'ask_help', text: 'Попросить помощь', response: '* Ты просишь о помощи. Выгорание отступает.', effect: 'mercy+30' },
            { id: 'stop', text: 'ОСТАНОВИТЬСЯ', response: '* Ты просто... останавливаешься. Огонь гаснет.', effect: 'mercy+40' }
        ],
        mercyThreshold: 100,
        mercyText: '* Выгорание понимает: отдых - это сила...',
        spareDialogue: '"Ты... научился останавливаться... я больше не нужен..."',
        dropItem: 'star_fragment',
        lightReward: 25,
        isBoss: true
    }
};

const NPCS = {
    echo: {
        name: 'ЭХО',
        portrait: '🌌',
        dialogue: [
            'Добро пожаловать, Хранитель.',
            'Эта вселенная умирает от забвения.',
            'Твои реальные действия - вот что даст ей жизнь.',
            'Но сначала... ты должен победить своих внутренних демонов.'
        ]
    },
    guide: {
        name: 'ПРОВОДНИК',
        portrait: '🌟',
        dialogue: [
            'Помни: ты можешь СРАЖАТЬСЯ... или ПРИНЯТЬ.',
            'Пощада сложнее, но приводит к исцелению.',
            'Каждый враг - часть тебя.',
            'Что ты выберешь?'
        ]
    }
};

const STORY_BEATS = {
    intro: {
        dialogue: [
            { char: 'echo', text: 'Ты проснулся во тьме. Здесь нет времени, нет пространства.' },
            { char: 'echo', text: 'Меня зовут Эхо. Я — последнее, что осталось от этой вселенной.' },
            { char: 'echo', text: 'Она умирает. Не от катастрофы... а от забвения.' },
            { char: 'echo', text: 'Люди перестали ДЕЛАТЬ. Перестали БЫТЬ.' },
            { char: 'echo', text: 'Но ты можешь спасти её. Твои действия в реальном мире вдохнут в неё жизнь.' },
            { char: 'guide', text: 'Но сначала, Хранитель...' },
            { char: 'guide', text: 'Ты должен пройти сквозь свои внутренние демоны.' },
            { char: 'guide', text: 'Каждый из них - часть тебя.' },
            { char: 'guide', text: 'Ты можешь их ПОБЕДИТЬ... или ПРИНЯТЬ.' },
            { char: 'guide', text: 'Выбор за тобой.' }
        ]
    },
    firstVictory: {
        dialogue: [
            { char: 'echo', text: 'Ты справился с первым демоном...' },
            { char: 'echo', text: 'Видишь? Ты сильнее, чем думал.' },
            { char: 'echo', text: 'Но впереди ещё много тьмы.' },
            { char: 'echo', text: 'Продолжай, Хранитель.' }
        ]
    },
    midpoint: {
        dialogue: [
            { char: 'guide', text: 'Ты прошёл половину пути.' },
            { char: 'guide', text: 'Скажи... что ты чувствуешь?' },
            { char: 'guide', text: 'Эти демоны... они твои враги?' },
            { char: 'guide', text: 'Или... части тебя, которые нужно понять?' }
        ]
    },
    finalBoss: {
        dialogue: [
            { char: 'echo', text: 'Вот он. Последний демон.' },
            { char: 'echo', text: 'ВЫГОРАНИЕ. Самый опасный.' },
            { char: 'echo', text: 'Он забирает последние силы.' },
            { char: 'echo', text: 'Но ты знаешь секрет...' },
            { char: 'echo', text: 'Отдых - это не слабость.' },
            { char: 'echo', text: 'Это сила.' }
        ]
    }
};

// ==================== СОСТОЯНИЕ ИГРЫ ====================

let gameState = {
    player: {
        name: 'ХРАНИТЕЛЬ',
        level: 1,
        hp: 50,
        maxHp: 50,
        attack: 10,
        defense: 0,
        lightPoints: 0
    },
    inventory: ['healing_tea', 'healing_tea'],
    karma: {
        violence: 0,
        mercy: 0,
        rest: 0
    },
    flags: {
        intro_seen: false,
        first_victory: false,
        midpoint: false,
        final_boss: false
    },
    defeatedEnemies: [],
    sparedEnemies: [],
    currentCheckpoint: 'start',
    checkpoints: ['start'],
    settings: {
        sound: true,
        volume: 0.7,
        hardcore: false
    },
    battle: {
        active: false,
        enemy: null,
        enemyHp: 0,
        turn: 'player',
        mercyProgress: 0,
        playerInvincible: false,
        enemyCount: 0
    }
};

// ==================== ИНИЦИАЛИЗАЦИЯ ====================

let currentDialogueSequence = [];
let currentDialogueIndex = 0;

document.addEventListener('DOMContentLoaded', () => {
    loadGame();
    setupEventListeners();
    updateUI();
});

function setupEventListeners() {
    // Стартовый экран
    document.getElementById('newGameBtn').addEventListener('click', startNewGame);
    document.getElementById('continueBtn').addEventListener('click', continueGame);
    document.getElementById('settingsBtn').addEventListener('click', () => switchScreen('settingsScreen'));
    document.getElementById('backBtn').addEventListener('click', () => switchScreen('startScreen'));
    
    // Настройки
    document.getElementById('soundToggle').addEventListener('change', (e) => {
        gameState.settings.sound = e.target.checked;
        soundSystem.enabled = e.target.checked;
    });
    
    document.getElementById('volumeSlider').addEventListener('input', (e) => {
        gameState.settings.volume = e.target.value / 100;
        soundSystem.volume = gameState.settings.volume;
    });
    
    document.getElementById('hardcoreMode').addEventListener('change', (e) => {
        gameState.settings.hardcore = e.target.checked;
    });
    
    // Боевые действия
    document.querySelectorAll('.battle-action').forEach(btn => {
        btn.addEventListener('click', () => {
            if (actionLocked) return;
            handleBattleAction(btn.dataset.action);
        });
    });
    
    // Инвентарь
    document.getElementById('inventoryBtn').addEventListener('click', toggleInventory);
    document.getElementById('closeInventory').addEventListener('click', toggleInventory);
    
    // Диалог
    document.getElementById('dialogueBox').addEventListener('click', advanceDialogue);
    
    // Game Over
    document.getElementById('retryBtn').addEventListener('click', () => location.reload());
    document.getElementById('loadCheckpoint').addEventListener('click', loadCheckpoint);
    document.getElementById('returnMenu').addEventListener('click', () => location.reload());
    
    // Клавиатура
    document.addEventListener('keydown', handleKeyPress);
    
    // Проверка сохранения
    checkSave();
}

function checkSave() {
    const saved = localStorage.getItem('innerworld_full_save');
    if (saved) {
        document.getElementById('continueBtn').style.display = 'block';
    }
}

// ==================== ИГРОВОЙ ЦИКЛ ====================

function startNewGame() {
    gameState = {
        player: {
            name: 'ХРАНИТЕЛЬ',
            level: 1,
            hp: 50,
            maxHp: 50,
            attack: 10,
            defense: 0,
            lightPoints: 0
        },
        inventory: ['healing_tea', 'healing_tea'],
        karma: { violence: 0, mercy: 0, rest: 0 },
        flags: { intro_seen: false, first_victory: false, midpoint: false, final_boss: false },
        defeatedEnemies: [],
        sparedEnemies: [],
        currentCheckpoint: 'start',
        checkpoints: ['start'],
        settings: { sound: true, volume: 0.7, hardcore: false },
        battle: { active: false, enemy: null, enemyHp: 0, turn: 'player', mercyProgress: 0, playerInvincible: false, enemyCount: 0 }
    };
    
    switchScreen('gameScreen');
    playStoryBeat('intro');
}

function continueGame() {
    loadGame();
    switchScreen('gameScreen');
    updateUI();
}

function switchScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

// ==================== СИСТЕМА ДИАЛОГОВ (ИСПРАВЛЕНА) ====================

function playStoryBeat(beatId) {
    const beat = STORY_BEATS[beatId];
    if (!beat) return;
    
    currentDialogueSequence = beat.dialogue;
    currentDialogueIndex = 0;
    
    showNextDialogue();
}

function showNextDialogue() {
    if (currentDialogueIndex >= currentDialogueSequence.length) {
        hideDialogue();
        onStoryBeatComplete();
        return;
    }
    
    const dialogue = currentDialogueSequence[currentDialogueIndex];
    const npc = dialogue.char === 'echo' ? NPCS.echo : NPCS.guide;
    
    showDialogue(npc.portrait, npc.name, dialogue.text);
}

function showDialogue(portrait, name, text) {
    const box = document.getElementById('dialogueBox');
    const portraitEl = document.getElementById('dialoguePortrait');
    const nameEl = document.getElementById('dialogueName');
    const textEl = document.getElementById('dialogueText');
    
    portraitEl.textContent = portrait;
    nameEl.textContent = name;
    
    // ИСПРАВЛЕНО: Правильная остановка предыдущего текста
    if (typeTextInterval) {
        clearInterval(typeTextInterval);
        typeTextInterval = null;
    }
    
    typeText(textEl, text);
    box.classList.add('active');
}

function typeText(element, text, speed = 30) {
    element.textContent = '';
    let i = 0;
    
    // ИСПРАВЛЕНО: Очистка предыдущего интервала
    if (typeTextInterval) {
        clearInterval(typeTextInterval);
    }
    
    typeTextInterval = setInterval(() => {
        if (i < text.length) {
            element.textContent += text[i];
            if (gameState.settings.sound) {
                soundSystem.play('text');
            }
            i++;
        } else {
            clearInterval(typeTextInterval);
            typeTextInterval = null;
        }
    }, speed);
}

function advanceDialogue() {
    // ИСПРАВЛЕНО: Пропуск анимации текста при быстром клике
    if (typeTextInterval) {
        clearInterval(typeTextInterval);
        typeTextInterval = null;
        const textEl = document.getElementById('dialogueText');
        const fullText = currentDialogueSequence[currentDialogueIndex].text;
        textEl.textContent = fullText;
        return;
    }
    
    currentDialogueIndex++;
    showNextDialogue();
}

function hideDialogue() {
    document.getElementById('dialogueBox').classList.remove('active');
}

function onStoryBeatComplete() {
    if (!gameState.flags.intro_seen) {
        gameState.flags.intro_seen = true;
        setTimeout(() => startNextBattle(), 1000);
    } else {
        setTimeout(() => startNextBattle(), 1000);
    }
}

// ==================== БОЕВАЯ СИСТЕМА ====================

function startNextBattle() {
    const enemyOrder = ['perfectionist', 'procrastinator', 'anxiety', 'comparer', 'impostor', 'loneliness', 'burnout'];
    const allFought = [...gameState.defeatedEnemies, ...gameState.sparedEnemies];
    
    for (let enemyKey of enemyOrder) {
        const enemy = ENEMIES[enemyKey];
        if (!allFought.includes(enemy.name)) {
            // Чекпоинт перед боссом
            if (enemy.isBoss && !gameState.flags.final_boss) {
                gameState.flags.final_boss = true;
                saveCheckpoint('before_burnout');
                playStoryBeat('finalBoss');
                return;
            }
            
            // Мидпоинт
            if (gameState.battle.enemyCount === 3 && !gameState.flags.midpoint) {
                gameState.flags.midpoint = true;
                saveCheckpoint('midpoint');
                playStoryBeat('midpoint');
                return;
            }
            
            startBattle(enemyKey);
            return;
        }
    }
    
    // Все враги побеждены
    showEnding();
}

function startBattle(enemyKey) {
    const enemy = ENEMIES[enemyKey];
    
    gameState.battle = {
        active: true,
        enemy: enemy,
        enemyHp: enemy.maxHp,
        turn: 'player',
        mercyProgress: 0,
        playerInvincible: false,
        enemyCount: gameState.battle.enemyCount + 1
    };
    
    actionLocked = false;
    
    // Переключение на бой
    document.getElementById('explorationView').style.display = 'none';
    document.getElementById('battleView').style.display = 'flex';
    
    // Установка врага
    document.getElementById('enemyName').textContent = enemy.name;
    document.getElementById('enemySprite').textContent = enemy.sprite;
    document.getElementById('enemyHpFill').style.width = '100%';
    document.getElementById('battleFlavor').textContent = `* ${enemy.name} блокирует путь!`;
    
    showBattleMenu();
    updateUI();
    
    if (gameState.settings.sound) {
        soundSystem.play('select');
    }
}

function showBattleMenu() {
    document.getElementById('battleMenu').style.display = 'block';
    document.getElementById('actMenu').style.display = 'none';
    document.getElementById('itemMenu').style.display = 'none';
    document.getElementById('mercyMenu').style.display = 'none';
    document.getElementById('dodgeArena').style.display = 'none';
    
    updateSoulCursor(0);
}

function updateSoulCursor(index) {
    const cursor = document.getElementById('soulCursor');
    const actions = document.querySelectorAll('.battle-action');
    
    if (actions[index]) {
        const rect = actions[index].getBoundingClientRect();
        const container = document.getElementById('battleMenu').getBoundingClientRect();
        cursor.style.left = (rect.left - container.left - 35) + 'px';
        cursor.style.top = (rect.top - container.top + 15) + 'px';
    }
}

function handleBattleAction(action) {
    // ИСПРАВЛЕНО: Защита от дублирования
    if (actionLocked) return;
    actionLocked = true;
    
    if (gameState.settings.sound) {
        soundSystem.play('select');
    }
    
    setTimeout(() => {
        switch(action) {
            case 'fight':
                playerAttack();
                break;
            case 'act':
                showActMenu();
                break;
            case 'item':
                showItemMenu();
                break;
            case 'mercy':
                showMercyMenu();
                break;
        }
        actionLocked = false;
    }, 100);
}

function playerAttack() {
    const damage = Math.floor(Math.random() * 10) + gameState.player.attack;
    gameState.battle.enemyHp -= damage;
    gameState.karma.violence++;
    
    const hpPercent = (gameState.battle.enemyHp / gameState.battle.enemy.maxHp) * 100;
    document.getElementById('enemyHpFill').style.width = hpPercent + '%';
    document.getElementById('battleFlavor').textContent = `* Ты атакуешь! ${damage} урона!`;
    
    // Анимация
    const sprite = document.getElementById('enemySprite');
    sprite.classList.add('hurt');
    setTimeout(() => sprite.classList.remove('hurt'), 500);
    
    // Цифра урона
    showDamageNumber(damage, 'enemy');
    
    if (gameState.settings.sound) {
        soundSystem.play('damage');
    }
    
    if (gameState.battle.enemyHp <= 0) {
        enemyDefeated(true);
    } else {
        setTimeout(enemyTurn, 2000);
    }
}

function showActMenu() {
    document.getElementById('battleMenu').style.display = 'none';
    const menu = document.getElementById('actMenu');
    const options = document.getElementById('actOptions');
    
    options.innerHTML = '';
    gameState.battle.enemy.acts.forEach((act, index) => {
        const btn = document.createElement('button');
        btn.className = 'submenu-option';
        btn.textContent = `* ${act.text}`;
        btn.addEventListener('click', () => performAct(index));
        options.appendChild(btn);
    });
    
    // Кнопка назад
    const backBtn = document.createElement('button');
    backBtn.className = 'submenu-option';
    backBtn.textContent = '◀ НАЗАД';
    backBtn.addEventListener('click', showBattleMenu);
    options.appendChild(backBtn);
    
    menu.style.display = 'block';
}

function performAct(index) {
    const act = gameState.battle.enemy.acts[index];
    
    document.getElementById('battleFlavor').textContent = act.response;
    
    // Обработка эффектов
    if (act.effect.includes('mercy')) {
        const amount = parseInt(act.effect.match(/\d+/)[0]);
        gameState.battle.mercyProgress += amount;
        gameState.karma.mercy++;
    }
    
    if (act.effect.includes('heal')) {
        const amount = parseInt(act.effect.match(/heal\+(\d+)/)[1]);
        heal(amount);
    }
    
    document.getElementById('actMenu').style.display = 'none';
    
    setTimeout(enemyTurn, 2500);
}

function showItemMenu() {
    document.getElementById('battleMenu').style.display = 'none';
    const menu = document.getElementById('itemMenu');
    const options = document.getElementById('itemOptions');
    
    options.innerHTML = '';
    
    const battleItems = gameState.inventory.filter(itemId => {
        const item = ITEMS[itemId];
        return item && item.battle;
    });
    
    if (battleItems.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'submenu-option';
        empty.textContent = '* Нет предметов для боя';
        empty.style.opacity = '0.5';
        options.appendChild(empty);
    } else {
        battleItems.forEach(itemId => {
            const item = ITEMS[itemId];
            const btn = document.createElement('button');
            btn.className = 'submenu-option';
            btn.textContent = `${item.icon} ${item.name}`;
            btn.addEventListener('click', () => useItem(itemId));
            options.appendChild(btn);
        });
    }
    
    const backBtn = document.createElement('button');
    backBtn.className = 'submenu-option';
    backBtn.textContent = '◀ НАЗАД';
    backBtn.addEventListener('click', showBattleMenu);
    options.appendChild(backBtn);
    
    menu.style.display = 'block';
}

function useItem(itemId) {
    const item = ITEMS[itemId];
    
    if (item.type === 'heal') {
        heal(item.value);
        document.getElementById('battleFlavor').textContent = `* Использовал ${item.name}. +${item.value} HP!`;
    } else if (item.type === 'buff') {
        gameState.player.defense += 5;
        document.getElementById('battleFlavor').textContent = `* Использовал ${item.name}. Защита повышена!`;
    }
    
    // Удалить предмет из инвентаря
    const itemIndex = gameState.inventory.indexOf(itemId);
    if (itemIndex > -1) {
        gameState.inventory.splice(itemIndex, 1);
    }
    
    document.getElementById('itemMenu').style.display = 'none';
    
    setTimeout(enemyTurn, 2000);
}

function heal(amount) {
    const oldHp = gameState.player.hp;
    gameState.player.hp = Math.min(gameState.player.maxHp, gameState.player.hp + amount);
    const actualHeal = gameState.player.hp - oldHp;
    
    showDamageNumber(actualHeal, 'player', true);
    updateUI();
    
    if (gameState.settings.sound) {
        soundSystem.play('heal');
    }
}

function showMercyMenu() {
    document.getElementById('battleMenu').style.display = 'none';
    const menu = document.getElementById('mercyMenu');
    const options = document.getElementById('mercyOptions');
    
    options.innerHTML = '';
    
    const canSpare = gameState.battle.mercyProgress >= gameState.battle.enemy.mercyThreshold;
    
    const spareBtn = document.createElement('button');
    spareBtn.className = 'submenu-option' + (canSpare ? ' mercy-ready' : '');
    spareBtn.textContent = canSpare ? '✨ ПОЩАДИТЬ' : '* Пока не готов...';
    spareBtn.disabled = !canSpare;
    spareBtn.addEventListener('click', () => enemyDefeated(false));
    options.appendChild(spareBtn);
    
    const backBtn = document.createElement('button');
    backBtn.className = 'submenu-option';
    backBtn.textContent = '◀ НАЗАД';
    backBtn.addEventListener('click', showBattleMenu);
    options.appendChild(backBtn);
    
    menu.style.display = 'block';
}

function enemyDefeated(killed) {
    const enemy = gameState.battle.enemy;
    
    if (killed) {
        document.getElementById('battleFlavor').textContent = `* ${enemy.name} побеждён...`;
        gameState.defeatedEnemies.push(enemy.name);
        gameState.player.lightPoints += Math.floor(enemy.lightReward * 0.5);
    } else {
        document.getElementById('battleFlavor').textContent = 
            enemy.spareDialogue + '\n\n* ' + enemy.mercyText;
        gameState.sparedEnemies.push(enemy.name);
        gameState.player.lightPoints += enemy.lightReward;
        
        // Дроп предмета
        if (enemy.dropItem) {
            gameState.inventory.push(enemy.dropItem);
            document.getElementById('battleFlavor').textContent += 
                `\n\n* Получен предмет: ${ITEMS[enemy.dropItem].name}!`;
        }
    }
    
    // Первая победа
    if (!gameState.flags.first_victory && gameState.battle.enemyCount === 1) {
        gameState.flags.first_victory = true;
        saveCheckpoint('first_victory');
    }
    
    updateUI();
    saveGame();
    
    setTimeout(() => {
        endBattle();
        setTimeout(startNextBattle, 2000);
    }, 3000);
}

function endBattle() {
    gameState.battle.active = false;
    document.getElementById('battleView').style.display = 'none';
    document.getElementById('explorationView').style.display = 'block';
}

// ==================== ХОД ВРАГА ====================

function enemyTurn() {
    const enemy = gameState.battle.enemy;
    const attack = enemy.attacks[Math.floor(Math.random() * enemy.attacks.length)];
    
    document.getElementById('battleFlavor').textContent = attack.text;
    
    setTimeout(() => {
        startDodgePhase(attack);
    }, 1500);
}

// ==================== ФАЗА УКЛОНЕНИЯ (УЛУЧШЕНА) ====================

let dodgeActive = false;
let projectiles = [];
let soulPos = { x: 240, y: 140 };
let keys = {};

function startDodgePhase(attack) {
    dodgeActive = true;
    projectiles = [];
    
    const arena = document.getElementById('dodgeArena');
    arena.style.display = 'block';
    arena.innerHTML = '<div class="player-soul" id="playerSoul">❤</div>';
    
    const soul = document.getElementById('playerSoul');
    soulPos = { x: 240, y: 140 };
    soul.style.left = soulPos.x + 'px';
    soul.style.top = soulPos.y + 'px';
    
    // ИСПРАВЛЕНО: Управление через объект keys
    keys = {};
    
    const handleKeyDown = (e) => {
        e.preventDefault();
        keys[e.key] = true;
    };
    const handleKeyUp = (e) => {
        e.preventDefault();
        keys[e.key] = false;
    };
    
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    
    // Генерация снарядов
    generateProjectiles(attack.pattern, attack.speed, arena);
    
    // Игровой цикл
    let startTime = Date.now();
    let lastDamageTime = 0;
    const invincibilityDuration = 1000; // 1 секунда неуязвимости после попадания
    
    const gameLoop = setInterval(() => {
        if (!dodgeActive) {
            clearInterval(gameLoop);
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('keyup', handleKeyUp);
            return;
        }
        
        // Движение души
        const speed = 3;
        if (keys['ArrowLeft'] || keys['a'] || keys['A']) soulPos.x -= speed;
        if (keys['ArrowRight'] || keys['d'] || keys['D']) soulPos.x += speed;
        if (keys['ArrowUp'] || keys['w'] || keys['W']) soulPos.y -= speed;
        if (keys['ArrowDown'] || keys['s'] || keys['S']) soulPos.y += speed;
        
        // Границы
        soulPos.x = Math.max(15, Math.min(470, soulPos.x));
        soulPos.y = Math.max(15, Math.min(270, soulPos.y));
        
        soul.style.left = soulPos.x + 'px';
        soul.style.top = soulPos.y + 'px';
        
        // Движение снарядов
        projectiles.forEach(proj => {
            proj.x += proj.vx;
            proj.y += proj.vy;
            
            if (proj.element && proj.element.parentNode) {
                proj.element.style.left = proj.x + 'px';
                proj.element.style.top = proj.y + 'px';
            }
            
            // ИСПРАВЛЕНО: Урон только если прошла секунда после последнего попадания
            const now = Date.now();
            if (!gameState.battle.playerInvincible && now - lastDamageTime > invincibilityDuration) {
                if (checkCollision(soulPos, proj)) {
                    takeDamage();
                    lastDamageTime = now;
                    
                    // Временная неуязвимость
                    gameState.battle.playerInvincible = true;
                    soul.classList.add('invincible');
                    setTimeout(() => {
                        gameState.battle.playerInvincible = false;
                        soul.classList.remove('invincible');
                    }, invincibilityDuration);
                }
            }
        });
        
        // Конец фазы
        if (Date.now() - startTime > attack.duration) {
            endDodgePhase();
        }
    }, 16);
}

function generateProjectiles(pattern, speed, arena) {
    const patterns = {
        bars: () => generateBars(speed, arena),
        grid: () => generateGrid(speed, arena),
        chase: () => generateChase(speed, arena),
        slow: () => generateSlow(speed, arena),
        fog: () => generateFog(speed, arena),
        chains: () => generateChains(speed, arena),
        swarm: () => generateSwarm(speed, arena),
        spiral: () => generateSpiral(speed, arena),
        walls: () => generateWalls(speed, arena),
        mirrors: () => generateMirrors(speed, arena),
        rankings: () => generateRankings(speed, arena),
        split: () => generateSplit(speed, arena),
        masks: () => generateMasks(speed, arena),
        void: () => generateVoid(speed, arena),
        reveal: () => generateReveal(speed, arena),
        echo: () => generateEcho(speed, arena),
        distance: () => generateDistance(speed, arena),
        flames: () => generateFlames(speed, arena),
        drain: () => generateDrain(speed, arena),
        collapse: () => generateCollapse(speed, arena)
    };
    
    const generator = patterns[pattern] || patterns.bars;
    generator();
}

// Паттерны атак (упрощённые, но более сложные)
function generateBars(speed, arena) {
    for (let i = 0; i < 8; i++) {
        setTimeout(() => {
            createProjectile('▬', 500, Math.random() * 250, -speed, 0, 30, arena);
        }, i * 700);
    }
}

function generateGrid(speed, arena) {
    for (let i = 0; i < 12; i++) {
        setTimeout(() => {
            if (i % 2 === 0) {
                createProjectile('│', Math.random() * 450, -20, 0, speed * 0.8, 20, arena);
            } else {
                createProjectile('─', 500, Math.random() * 250, -speed * 0.8, 0, 20, arena);
            }
        }, i * 500);
    }
}

function generateChase(speed, arena) {
    let count = 0;
    const interval = setInterval(() => {
        if (!dodgeActive || count >= 10) {
            clearInterval(interval);
            return;
        }
        
        const angle = Math.atan2(soulPos.y - 150, soulPos.x - 250);
        const x = 250 + Math.cos(angle) * 300;
        const y = 150 + Math.sin(angle) * 200;
        
        createProjectile('◆', x, y, -Math.cos(angle) * speed, -Math.sin(angle) * speed, 25, arena);
        count++;
    }, 800);
}

function generateSlow(speed, arena) {
    for (let i = 0; i < 15; i++) {
        setTimeout(() => {
            createProjectile('●', Math.random() * 450, -20, 0, speed * 0.6, 25, arena);
        }, i * 600);
    }
}

function generateFog(speed, arena) {
    for (let i = 0; i < 20; i++) {
        setTimeout(() => {
            createProjectile('~', Math.random() * 500, Math.random() * 300, 
                (Math.random() - 0.5) * speed, (Math.random() - 0.5) * speed, 20, arena);
        }, i * 400);
    }
}

function generateChains(speed, arena) {
    for (let i = 0; i < 10; i++) {
        setTimeout(() => {
            const side = Math.random() > 0.5;
            createProjectile('⛓', side ? -20 : 520, Math.random() * 280, 
                side ? speed : -speed, 0, 25, arena);
        }, i * 700);
    }
}

function generateSwarm(speed, arena) {
    for (let i = 0; i < 25; i++) {
        setTimeout(() => {
            const angle = (i / 25) * Math.PI * 2;
            createProjectile('×', 250, 150, 
                Math.cos(angle) * speed * 1.2, Math.sin(angle) * speed * 1.2, 20, arena);
        }, i * 250);
    }
}

function generateSpiral(speed, arena) {
    let angle = 0;
    let radius = 0;
    for (let i = 0; i < 30; i++) {
        setTimeout(() => {
            const x = 250 + Math.cos(angle) * radius;
            const y = 150 + Math.sin(angle) * radius;
            createProjectile('○', x, y, 
                -Math.cos(angle) * speed * 0.5, -Math.sin(angle) * speed * 0.5, 20, arena);
            angle += 0.5;
            radius += 5;
        }, i * 200);
    }
}

function generateWalls(speed, arena) {
    for (let i = 0; i < 6; i++) {
        setTimeout(() => {
            for (let j = 0; j < 10; j++) {
                createProjectile('▮', 500, j * 30, -speed, 0, 25, arena);
            }
        }, i * 1200);
    }
}

function generateMirrors(speed, arena) {
    for (let i = 0; i < 12; i++) {
        setTimeout(() => {
            const side = i % 2 === 0;
            createProjectile('◆', side ? 500 : -20, Math.random() * 280, 
                side ? -speed : speed, 0, 25, arena);
        }, i * 600);
    }
}

function generateRankings(speed, arena) {
    for (let i = 0; i < 15; i++) {
        setTimeout(() => {
            createProjectile('#' + (i % 10), Math.random() * 450, -20, 0, speed * 0.7, 22, arena);
        }, i * 500);
    }
}

function generateSplit(speed, arena) {
    for (let i = 0; i < 8; i++) {
        setTimeout(() => {
            createProjectile('◇', 250, 150, Math.cos(i * 0.785) * speed, Math.sin(i * 0.785) * speed, 25, arena);
        }, i * 600);
    }
}

function generateMasks(speed, arena) {
    for (let i = 0; i < 16; i++) {
        setTimeout(() => {
            const angle = (i / 16) * Math.PI * 2;
            const x = 250 + Math.cos(angle) * 200;
            const y = 150 + Math.sin(angle) * 120;
            createProjectile('🎭', x, y, -Math.cos(angle) * speed * 0.6, -Math.sin(angle) * speed * 0.6, 25, arena);
        }, i * 400);
    }
}

function generateVoid(speed, arena) {
    for (let i = 0; i < 20; i++) {
        setTimeout(() => {
            createProjectile('◉', Math.random() * 500, Math.random() * 300, 
                (Math.random() - 0.5) * speed * 0.8, (Math.random() - 0.5) * speed * 0.8, 28, arena);
        }, i * 400);
    }
}

function generateReveal(speed, arena) {
    for (let i = 0; i < 10; i++) {
        setTimeout(() => {
            createProjectile('!', Math.random() * 450, 300, 0, -speed * 1.2, 22, arena);
        }, i * 700);
    }
}

function generateEcho(speed, arena) {
    for (let i = 0; i < 12; i++) {
        setTimeout(() => {
            createProjectile('〰', -20, i * 25, speed * 0.9, 0, 22, arena);
        }, i * 650);
    }
}

function generateDistance(speed, arena) {
    for (let i = 0; i < 15; i++) {
        setTimeout(() => {
            const side = Math.random() > 0.5;
            createProjectile('◦', side ? 500 : -20, Math.random() * 280, 
                side ? -speed * 0.7 : speed * 0.7, 0, 20, arena);
        }, i * 550);
    }
}

function generateFlames(speed, arena) {
    for (let i = 0; i < 20; i++) {
        setTimeout(() => {
            createProjectile('🔥', Math.random() * 450, 300, 0, -speed * 1.3, 30, arena);
        }, i * 400);
    }
}

function generateDrain(speed, arena) {
    for (let i = 0; i < 25; i++) {
        setTimeout(() => {
            const angle = (i / 25) * Math.PI * 2;
            createProjectile('◐', 250, 150, 
                Math.cos(angle) * speed * 0.9, Math.sin(angle) * speed * 0.9, 22, arena);
        }, i * 300);
    }
}

function generateCollapse(speed, arena) {
    for (let i = 0; i < 30; i++) {
        setTimeout(() => {
            createProjectile('▼', Math.random() * 500, -20, 0, speed * 1.5, 28, arena);
        }, i * 250);
    }
}

function createProjectile(symbol, x, y, vx, vy, size, arena) {
    const proj = document.createElement('div');
    proj.className = 'projectile';
    proj.textContent = symbol;
    proj.style.left = x + 'px';
    proj.style.top = y + 'px';
    arena.appendChild(proj);
    
    projectiles.push({
        element: proj,
        x: x,
        y: y,
        vx: vx,
        vy: vy,
        size: size
    });
}

function checkCollision(soul, proj) {
    const dist = Math.sqrt(
        Math.pow(soul.x - proj.x, 2) + 
        Math.pow(soul.y - proj.y, 2)
    );
    return dist < proj.size;
}

function takeDamage() {
    // ИСПРАВЛЕНО: Не instant death
    const baseDamage = 8;
    const damage = Math.max(1, baseDamage - gameState.player.defense);
    
    gameState.player.hp -= damage;
    updateUI();
    
    if (gameState.settings.sound) {
        soundSystem.play('damage');
    }
    
    // Проверка смерти
    if (gameState.player.hp <= 0) {
        endDodgePhase();
        gameOver();
    }
}

function endDodgePhase() {
    dodgeActive = false;
    document.getElementById('dodgeArena').style.display = 'none';
    projectiles.forEach(p => {
        if (p.element && p.element.parentNode) {
            p.element.remove();
        }
    });
    projectiles = [];
    
    showBattleMenu();
}

function showDamageNumber(value, target, isHeal = false) {
    const sprite = target === 'enemy' ? 
        document.getElementById('enemySprite') : 
        document.getElementById('playerSoul').parentElement;
    
    const num = document.createElement('div');
    num.className = 'damage-number ' + target;
    num.textContent = isHeal ? '+' + value : value;
    num.style.color = isHeal ? '#00ff00' : (target === 'player' ? '#ff0000' : '#ffffff');
    num.style.left = '50%';
    num.style.top = '50%';
    sprite.appendChild(num);
    
    setTimeout(() => num.remove(), 1000);
}

// ==================== ИНВЕНТАРЬ ====================

function toggleInventory() {
    const panel = document.getElementById('inventoryPanel');
    const isVisible = panel.style.display === 'block';
    
    if (isVisible) {
        panel.style.display = 'none';
    } else {
        panel.style.display = 'block';
        updateInventoryDisplay();
    }
}

function updateInventoryDisplay() {
    const grid = document.getElementById('inventoryGrid');
    grid.innerHTML = '';
    
    if (gameState.inventory.length === 0) {
        grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px; font-size: 0.6em; color: #808080;">Инвентарь пуст</div>';
        return;
    }
    
    gameState.inventory.forEach((itemId, index) => {
        const item = ITEMS[itemId];
        if (!item) return;
        
        const itemEl = document.createElement('div');
        itemEl.className = 'inventory-item';
        itemEl.innerHTML = `
            <div class="item-icon">${item.icon}</div>
            <div>${item.name}</div>
        `;
        
        itemEl.addEventListener('mouseenter', () => {
            document.getElementById('itemDescription').textContent = item.description;
        });
        
        itemEl.addEventListener('click', () => {
            if (!gameState.battle.active) {
                useItemOutsideBattle(itemId);
            }
        });
        
        grid.appendChild(itemEl);
    });
}

function useItemOutsideBattle(itemId) {
    const item = ITEMS[itemId];
    
    if (item.type === 'heal') {
        heal(item.value);
        const itemIndex = gameState.inventory.indexOf(itemId);
        if (itemIndex > -1) {
            gameState.inventory.splice(itemIndex, 1);
        }
        updateInventoryDisplay();
        alert(`Использовал ${item.name}!`);
    } else if (item.type === 'permanent') {
        if (item.value === 'maxhp') {
            gameState.player.maxHp += 10;
            gameState.player.hp += 10;
            updateUI();
        }
        const itemIndex = gameState.inventory.indexOf(itemId);
        if (itemIndex > -1) {
            gameState.inventory.splice(itemIndex, 1);
        }
        updateInventoryDisplay();
        alert(`${item.name} активирован!`);
    }
}

// ==================== ЧЕКПОИНТЫ ====================

function saveCheckpoint(checkpointId) {
    gameState.currentCheckpoint = checkpointId;
    if (!gameState.checkpoints.includes(checkpointId)) {
        gameState.checkpoints.push(checkpointId);
    }
    saveGame();
}

function loadCheckpoint() {
    const checkpoint = gameState.currentCheckpoint;
    
    // Восстановление HP
    gameState.player.hp = gameState.player.maxHp;
    
    // Возврат к последнему чекпоинту
    if (checkpoint === 'first_victory') {
        gameState.battle.enemyCount = 1;
    } else if (checkpoint === 'midpoint') {
        gameState.battle.enemyCount = 3;
    } else if (checkpoint === 'before_burnout') {
        gameState.battle.enemyCount = 6;
    }
    
    switchScreen('gameScreen');
    updateUI();
    startNextBattle();
}

// ==================== GAME OVER ====================

function gameOver() {
    switchScreen('gameOverScreen');
    
    const stats = document.getElementById('gameOverStats');
    stats.innerHTML = `
        <div>Побед: ${gameState.defeatedEnemies.length}</div>
        <div>Пощадил: ${gameState.sparedEnemies.length}</div>
        <div>Свет собран: ${gameState.player.lightPoints}</div>
        <div>Насилие: ${gameState.karma.violence}</div>
        <div>Милосердие: ${gameState.karma.mercy}</div>
    `;
    
    // В Hardcore режиме нельзя загрузить чекпоинт
    if (gameState.settings.hardcore) {
        document.getElementById('loadCheckpoint').disabled = true;
    }
}

// ==================== КОНЦОВКИ ====================

function showEnding() {
    switchScreen('victoryScreen');
    
    const violence = gameState.karma.violence;
    const mercy = gameState.karma.mercy;
    const spared = gameState.sparedEnemies.length;
    const total = gameState.defeatedEnemies.length + spared;
    
    let endingText = '';
    let endingTitle = '';
    
    if (spared === total && spared === 7) {
        // Идеальный пацифизм
        endingTitle = '✨ ИСТИННОЕ ПРОСВЕТЛЕНИЕ';
        endingText = `
            Ты не поднял руку ни на одного демона.
            
            Ты понял их. Принял их.
            Они больше не враги — они часть тебя.
            
            Вселенная начинает дышать.
            Эхо улыбается впервые за вечность.
            
            "Ты показал истинную силу," — шепчет он.
            "Сила — это не насилие. Сила — это понимание."
            
            Свет заполняет тьму.
            Твой путь продолжается... в реальном мире.
            
            СПАСИБО ЗА ИГРУ
        `;
    } else if (mercy > violence * 2 && spared >= 5) {
        // Путь милосердия
        endingTitle = '💫 ПУТЬ СВЕТА';
        endingText = `
            Ты выбрал путь понимания.
            
            Большинство демонов ты пощадил.
            Ты показал, что сила — в принятии, а не в подавлении.
            
            Эхо кивает: "Ты научился главному."
            "Демоны не исчезают. Но с ними можно жить."
            
            Вселенная медленно возвращается к жизни.
            Твой свет зажёг новые звёзды.
            
            ПРОДОЛЖАЙ СВОЙ ПУТЬ
        `;
    } else if (violence > mercy * 2) {
        // Путь насилия
        endingTitle = '⚔️ ПУТЬ ЗАВОЕВАТЕЛЯ';
        endingText = `
            Ты победил всех демонов силой.
            
            Они мертвы... но чувствуешь ли ты облегчение?
            Тьма внутри не ушла. Она просто притаилась.
            
            Эхо смотрит на тебя с грустью:
            "Победа через насилие — не настоящая победа."
            "Они вернутся. Всегда возвращаются."
            
            Вселенная выживет... но свет слаб.
            Твои шрамы напоминают о цене силы.
            
            ЭТО НЕ КОНЕЦ
        `;
    } else {
        // Смешанный путь
        endingTitle = '⚖️ ПУТЬ РАВНОВЕСИЯ';
        endingText = `
            Ты нашёл свой путь.
            
            Иногда ты боролся. Иногда принимал.
            Ты не идеален... и это нормально.
            
            Эхо улыбается: "Жизнь — это баланс."
            "Не всё можно пощадить. Не всё нужно побеждать."
            
            Вселенная дышит неровно, но дышит.
            Твой свет мерцает — но он есть.
            
            ПРОДОЛЖАЙ ИСКАТЬ БАЛАНС
        `;
    }
    
    document.getElementById('victoryText').innerHTML = `
        <div style="font-size: 1.2em; margin-bottom: 30px; color: #ffff00;">${endingTitle}</div>
        <div style="white-space: pre-line; line-height: 1.8;">${endingText}</div>
    `;
    
    const stats = document.getElementById('victoryStats');
    stats.innerHTML = `
        Побеждено: ${gameState.defeatedEnemies.length} | 
        Пощадил: ${spared} | 
        Свет: ${gameState.player.lightPoints}
    `;
    
    // Переход к части про реальные действия
    document.getElementById('continueAfterVictory').addEventListener('click', () => {
        showRealWorldPart();
    });
}

function showRealWorldPart() {
    // Здесь можно добавить часть из первой версии про реальные действия
    alert('Теперь пришло время действовать в реальном мире! (Эта часть будет добавлена в следующем обновлении)');
}

// ==================== UI ====================

function updateUI() {
    // Имя и уровень
    document.getElementById('playerName').textContent = gameState.player.name;
    document.getElementById('playerLevel').textContent = gameState.player.level;
    
    // HP
    document.getElementById('currentHP').textContent = gameState.player.hp;
    document.getElementById('maxHP').textContent = gameState.player.maxHp;
    
    const hpPercent = (gameState.player.hp / gameState.player.maxHp) * 100;
    const healthFill = document.getElementById('healthFill');
    healthFill.style.width = hpPercent + '%';
    
    // Цвет HP
    if (hpPercent <= 20) {
        healthFill.classList.add('low');
        healthFill.style.background = '#ff0000';
    } else if (hpPercent <= 50) {
        healthFill.classList.remove('low');
        healthFill.style.background = '#ffff00';
    } else {
        healthFill.classList.remove('low');
        healthFill.style.background = '#00ff00';
    }
    
    // Свет
    document.getElementById('lightPoints').textContent = gameState.player.lightPoints;
}

// ==================== УПРАВЛЕНИЕ ====================

function handleKeyPress(e) {
    // Диалог - пробел/Enter
    if ((e.key === ' ' || e.key === 'Enter') && document.getElementById('dialogueBox').classList.contains('active')) {
        e.preventDefault();
        advanceDialogue();
    }
    
    // Инвентарь - Tab или I
    if ((e.key === 'Tab' || e.key === 'i' || e.key === 'I') && !gameState.battle.active) {
        e.preventDefault();
        toggleInventory();
    }
    
    // Инвентарь - Escape закрывает
    if (e.key === 'Escape') {
        const panel = document.getElementById('inventoryPanel');
        if (panel.style.display === 'block') {
            toggleInventory();
        }
    }
}

// ==================== СОХРАНЕНИЕ ====================

function saveGame() {
    try {
        localStorage.setItem('innerworld_full_save', JSON.stringify(gameState));
    } catch (e) {
        console.error('Save failed:', e);
    }
}

function loadGame() {
    try {
        const saved = localStorage.getItem('innerworld_full_save');
        if (saved) {
            gameState = JSON.parse(saved);
            
            // Восстановление настроек звука
            soundSystem.enabled = gameState.settings.sound;
            soundSystem.volume = gameState.settings.volume;
        }
    } catch (e) {
        console.error('Load failed:', e);
    }
}

// ==================== АВТОСОХРАНЕНИЕ ====================

setInterval(() => {
    if (gameState.battle.active || gameState.flags.intro_seen) {
        saveGame();
    }
}, 30000); // Каждые 30 секунд

// ==================== УТИЛИТЫ ====================

window.addEventListener('beforeunload', () => {
    saveGame();
});

// Debug функции (можно убрать в продакшене)
window.debugGame = {
    giveItem: (itemId) => {
        if (ITEMS[itemId]) {
            gameState.inventory.push(itemId);
            alert('Item added!');
        }
    },
    heal: () => {
        gameState.player.hp = gameState.player.maxHp;
        updateUI();
    },
    skipToEnding: () => {
        showEnding();
    },
    resetSave: () => {
        localStorage.removeItem('innerworld_full_save');
        location.reload();
    }
};

console.log('🎮 INNERWORLD загружена!');
console.log('Используй debugGame для отладки (только для разработки)');

