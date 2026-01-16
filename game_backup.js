
// --- 1. 配置常量 ---
const SUITS = ['♠', '♥', '♣', '♦'];
const RANKS = {
    3:3, 4:4, 5:5, 6:6, 7:7, 8:8, 9:9, 10:10, 
    J:11, Q:12, K:13, A:14, 2:15, 
    '小王':16, '大王':17
};
const RANK_LABELS = {
    11:'J', 12:'Q', 13:'K', 14:'A', 15:'2', 16:'BJ', 17:'RJ'
};

const PATTERNS = {
    SINGLE:     { name: '单张',   dmg: 2,  cost: 1, min: 1 },
    PAIR:       { name: '对子',   dmg: 5,  cost: 2, min: 2 },
    TRIO:       { name: '三张',   dmg: 8,  cost: 3, min: 3 }, // New
    TRIO_ONE:   { name: '三带一', dmg: 10, cost: 4, min: 4 }, // Buffed
    FULL_HOUSE: { name: '三带二', dmg: 14, cost: 5, min: 5 }, // New
    STRAIGHT:   { name: '顺子',   dmg: 12, cost: 5, min: 5 },
    BOMB:       { name: '炸弹',   dmg: 25, cost: 4, min: 2 }  // Buffed
};

const HEROES = [
    { id: 'berserker', name: '狂战士', desc: '对自己造成3点伤害，抽2张牌。', cost: 0, passive: false },
    { id: 'paladin',   name: '圣骑士', desc: '恢复5点生命值。', cost: 3, passive: false },
    { id: 'assassin',  name: '刺客',   desc: '本回合下一次攻击判定击穿时，强度视为+5。', cost: 2, passive: false },
    { id: 'archmage',  name: '大法师', desc: '立即获得2点法力 (每回合限1次)。', cost: 0, passive: false },
    { id: 'iron_guard',name: '铁甲卫', desc: '增加5点当前护盾值 (不改变强度)。', cost: 2, passive: false },
    { id: 'gambler',   name: '赌徒',   desc: '弃掉所有手牌，然后抽4张牌。', cost: 4, passive: false },
    { id: 'alchemist', name: '炼金术士',desc: '随机弃一张手牌，获得一张「2」。', cost: 3, passive: false },
    { id: 'weapon_master', name: '武器大师', desc: '【被动】「对子」造成的伤害提升至8点。', cost: 0, passive: true }
];

// --- 2. 核心类 ---

class Card {
    constructor(rankVal, suit) {
        this.value = rankVal;
        this.suit = suit;
        this.id = Math.random().toString(36).substr(2, 9);
    }

    get label() {
        if (this.value >= 16) return this.value === 16 ? '小王' : '大王';
        return RANK_LABELS[this.value] || this.value;
    }

    get isRed() {
        return this.suit === '♥' || this.suit === '♦' || this.value === 17;
    }
}

class Deck {
    constructor(game) {
        this.game = game;
        this.cards = [];
        this.init();
    }

    init() {
        for (let val = 3; val <= 15; val++) {
            for (let suit of SUITS) {
                this.cards.push(new Card(val, suit));
            }
        }
        this.cards.push(new Card(16, 'BJ')); // Ensure 'BJ' matches RANK_LABELS key if needed, or Card logic
        this.cards.push(new Card(17, 'RJ'));
        this.shuffle();
    }

    shuffle() {
        if (!this.cards.length) return;
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    draw(count) {
        const drawn = [];
        for (let i = 0; i < count; i++) {
            if (this.cards.length === 0) {
                // Should check if discardPile has cards before trying
                if (this.game.discardPile.length > 0) {
                    this.reshuffleDiscard();
                } else {
                    this.game.log("【系统】无牌可抽!", "log-sys");
                    break;
                }
            }
            if (this.cards.length > 0) {
                drawn.push(this.cards.shift());
            }
        }
        return drawn;
    }

    reshuffleDiscard() {
        if (this.game.discardPile.length === 0) return;
        this.game.log("【系统】牌库抽干，洗入弃牌堆...", "log-sys");
        this.cards = [...this.game.discardPile];
        this.game.discardPile = [];
        this.shuffle();
    }
}

class PatternMatcher {
    static getHandType(cards) {
        if (!cards.length) return null;
        const sorted = [...cards].sort((a, b) => b.value - a.value);
        const len = sorted.length;
        const values = sorted.map(c => c.value);
        const counts = {};
        values.forEach(v => counts[v] = (counts[v] || 0) + 1);
        const uniqueVals = Object.keys(counts).map(Number).sort((a,b)=>b-a);
        
        // Single
        if (len === 1) return { type: 'SINGLE', max: sorted[0].value };
        
        // Pair / Bomb (2 Jokers)
        if (len === 2) {
            if (values[0] >= 16 && values[1] >= 16) return { type: 'BOMB', max: 17 };
            if (values[0] === values[1]) return { type: 'PAIR', max: sorted[0].value };
        }
        
        // Trio
        if (len === 3) {
            if (uniqueVals.length === 1) return { type: 'TRIO', max: sorted[0].value };
        }

        // Bomb (4)
        if (len === 4 && uniqueVals.length === 1) return { type: 'BOMB', max: sorted[0].value };

        // Trio + 1
        if (len === 4) {
            const trioVal = uniqueVals.find(v => counts[v] === 3);
            if (trioVal) return { type: 'TRIO_ONE', max: trioVal };
        }

        // Full House (3 + 2)
        if (len === 5) {
            const trioVal = uniqueVals.find(v => counts[v] === 3);
            const pairVal = uniqueVals.find(v => counts[v] === 2);
            if (trioVal && pairVal) return { type: 'FULL_HOUSE', max: trioVal };
        }

        // Straight (5+)
        if (len >= 5) {
            if (sorted[0].value > 14) return null; // No 2 or Jokers in straight
            if (uniqueVals.length !== len) return null;
            let isStraight = true;
            for (let i = 0; i < len - 1; i++) {
                if (sorted[i].value - sorted[i+1].value !== 1) {
                    isStraight = false; 
                    break;
                }
            }
            if (isStraight) return { type: 'STRAIGHT', max: sorted[0].value };
        }
        return null;
    }
}

class Actor {
    constructor(name, isPlayer) {
        this.name = name;
        this.isPlayer = isPlayer;
        this.hp = 30;
        this.maxHp = 30;
        this.mana = 1;
        this.maxMana = 1;
        this.armor = { val: 0, level: 0, card: null };
        this.hand = [];
        this.hero = null;
        this.breakBonus = 0;
        this.skillUsedThisTurn = 0;
    }

    takeDamage(amount, sourceDetails) {
        let actualHpDmg = 0;
        let broken = false;
        let text = "";

        if (this.armor.val > 0) {
            const attackLvl = sourceDetails.attackLevel || 0;
            const bonus = sourceDetails.breakBonus || 0; 
            
            if ((attackLvl + bonus) > this.armor.level) {
                text = `[击穿!] 护盾失效! `;
                this.breakArmor();
                actualHpDmg = amount;
                broken = true;
            } else {
                if (this.armor.val >= amount) {
                    this.armor.val -= amount;
                    this.checkArmorDepletion();
                    text = `护盾吸收 ${amount} 伤害`;
                    actualHpDmg = 0;
                } else {
                    actualHpDmg = amount - this.armor.val;
                    text = `护盾吸收 ${this.armor.val} 伤害, 溢出 ${actualHpDmg}`;
                    this.breakArmor();
                }
            }
        } else {
            actualHpDmg = amount;
        }

        this.hp -= actualHpDmg;
        if (this.hp < 0) this.hp = 0;
        return { hpDmg: actualHpDmg, broken, text };
    }

    heal(amount) {
        this.hp += amount;
        if(this.hp > this.maxHp) this.hp = this.maxHp;
    }

    gainArmor(amount, level, card) {
        this.armor.val += amount;
        if (level >= this.armor.level || this.armor.card === null) {
            if (card) this.armor.card = card;
        }
        this.armor.level = Math.max(this.armor.level, level);
    }

    breakArmor() {
        this.armor.val = 0;
        this.armor.level = 0;
        this.armor.card = null;
    }

    checkArmorDepletion() {
        if (this.armor.val <= 0) {
            this.breakArmor();
        }
    }

    resetTurnFlags() {
        this.breakBonus = 0;
        this.skillUsedThisTurn = 0;
    }
}

class Game {
    constructor() {
        this.discardPile = [];
        this.deck = null;
        this.player = new Actor("Player", true);
        this.enemy = new Actor("AI", false);
        this.logEl = document.getElementById('battle-log');
        this.selectedCardIds = new Set();
        this.isProcessing = false; 
        
        // Drag Select State
        this.isDragging = false;
        this.dragSelectMode = true; // true=select, false=deselect
        
        // Safety mouseup
        document.addEventListener('mouseup', () => {
            this.isDragging = false;
        });
        
        // Populate Help
        this.populateHeroHelp();
    }

    populateHeroHelp() {
        const container = document.getElementById('tab-heroes');
        if(!container) return;
        container.innerHTML = '';
        HEROES.forEach(h => {
             const div = document.createElement('div');
             div.className = 'hero-help-item';
             div.innerHTML = `
                <div class="hero-help-icon">👤</div>
                <div class="hero-help-content">
                    <h4>${h.name} <span style="font-size:12px; color:#aaa; font-weight:normal;">(${h.passive ? '被动' : '法力:'+h.cost})</span></h4>
                    <p>${h.desc}</p>
                </div>
             `;
             container.appendChild(div);
        });
    }

    showHeroDetail(who) {
        const actor = who === 'player' ? this.player : this.enemy;
        const hero = actor.hero;
        if(!hero) return;

        document.getElementById('info-icon').innerHTML = who === 'player' ? '👤' : '🤖';
        document.getElementById('info-title').innerText = hero.name;
        
        let html = `<p>${hero.desc}</p>`;
        html += `<div style="margin-top:15px; padding-top:10px; border-top:1px solid #555; font-size:12px;">`;
        html += `<div><strong>HP:</strong> ${actor.hp}/${actor.maxHp}</div>`;
        html += `<div><strong>法力:</strong> ${actor.mana}/${actor.maxMana} (技能消耗: ${hero.cost})</div>`;
        html += `<div><strong>护盾:</strong> ${actor.armor.val} (强度 ${actor.armor.level})</div>`;
        html += `</div>`;
        
        document.getElementById('info-desc').innerHTML = html;
        document.getElementById('info-modal').style.display = 'flex';
    }
    
    enterHeroSelection() {
        document.getElementById('start-screen').style.display = 'none';
        document.getElementById('hero-select-modal').style.display = 'flex';
        this.renderHeroSelection();
    }
    
    // --- TUTORIAL SYSTEM ---
    startTutorial() {
        // Start game with fixed setup for tutorial
        document.getElementById('start-screen').style.display = 'none';
        
        // Use a simple hero for tutorial
        this.deck = new Deck(this);
        this.player.hero = HEROES[0]; // Berserker is fine, or maybe Paladin
        this.enemy.hero = HEROES[1]; 
        
        this.init();
        
        // Override hand for reliable tutorial
        // Give player a Pair of 5s, a Single A, and some junk
        // But init() calls draw(), so we just overwrite part of hand
        
        this.tutStep = 0;
        this.showTutorialStep(0);
    }

    showTutorialStep(step) {
        const overlay = document.getElementById('tutorial-overlay');
        const title = document.getElementById('tut-title');
        const content = document.getElementById('tut-content');
        const nextBtn = document.getElementById('tut-next');
        const skipBtn = document.getElementById('tut-skip');

        overlay.style.display = 'flex';
        
        const steps = [
            { t: "欢迎来到 54杀", c: "这就为您讲解基本规则。<br><br>首先看左侧的 <b>HP (生命值)</b> 和 <b>MP (法力值)</b>。<br>每回合开始时，你会恢复1点法力并抽1张牌。" },
            { t: "手牌与法力", c: "你的手牌就在下方。<br><b>打出多少张牌，就需要消耗多少法力。</b><br>例如：打出1张牌消耗1法力，打出对子(2张)消耗2法力。" },
            { t: "进攻 (Attack)", c: "选中想要打出的牌，点击 <b>⚔️ 进攻</b>。<br>不同的牌型有不同的伤害（如对子5点，顺子12点）。<br>如果没有护盾，伤害会直接扣除HP。" },
            { t: "防守 (Defend)", c: "点击 <b>🛡️ 防守</b> 会将选中的牌转化为护盾。<br>护盾有两个属性：<b>护盾值</b> (抵挡伤害量) 和 <b>强度</b> (牌的点数)。<br>如果敌人的攻击强度高于你的护盾强度，将会产生【击穿】，造成额外伤害！" },
            { t: "英雄技能", c: "点击中间的 <b>技能</b> 按钮释放英雄必杀技。<br>注意：技能也需要消耗法力值。" },
            { t: "胜利条件", c: "很简单：<b>把对手的HP打到0</b>。<br>现在，开始你的第一场战斗吧！" }
        ];

        if(step >= steps.length) {
            this.endTutorial();
            return;
        }

        title.innerHTML = steps[step].t;
        content.innerHTML = steps[step].c;
        
        if (step === steps.length - 1) nextBtn.innerText = "开始战斗";
        else nextBtn.innerText = "下一步";
    }

    nextTutorialStep() {
        this.tutStep++;
        this.showTutorialStep(this.tutStep);
    }

    endTutorial() {
        document.getElementById('tutorial-overlay').style.display = 'none';
        this.log("【教学结束】战斗开始！", "log-sys");
    }

    showFloatingText(targetElOrSelector, text, type) {
        let rect;
        if (typeof targetElOrSelector === 'string') {
            const el = document.querySelector(targetElOrSelector);
            if(el) rect = el.getBoundingClientRect();
        } else if (targetElOrSelector && targetElOrSelector.getBoundingClientRect) {
            rect = targetElOrSelector.getBoundingClientRect();
        }
        
        if (!rect) return;

        const el = document.createElement('div');
        el.className = `floating-text float-${type}`; // types: dmg, heal, shield, block, crit
        el.innerHTML = text;
        el.style.left = (rect.left + rect.width/2 - 20) + 'px'; // Center ish
        el.style.top = (rect.top) + 'px';
        document.body.appendChild(el);

        // Cleanup
        setTimeout(() => el.remove(), 1000); // Animation is 1s
    }

    renderHeroSelection() {
        const list = document.getElementById('hero-list');
        list.innerHTML = "";
        HEROES.forEach(h => {
            const el = document.createElement('div');
            el.className = 'hero-card';
            el.onclick = () => this.startGame(h);
            el.innerHTML = `
                <h3>${h.name}</h3>
                <p>${h.desc}</p>
                <span class="cost">${h.passive ? '【被动技能】' : '消耗: ' + h.cost + ' 法力'}</span>
            `;
            list.appendChild(el);
        });
    }

    startGame(playerHero) {
        document.getElementById('hero-select-modal').style.display = 'none';
        
        this.deck = new Deck(this);
        this.player.hero = playerHero;
        
        const aiHeroIdx = Math.floor(Math.random() * HEROES.length);
        this.enemy.hero = HEROES[aiHeroIdx];

        this.init();
    }

    init() {
        try {
            this.player.hand = this.deck.draw(17); 
            this.enemy.hand = this.deck.draw(17);
            
            if (this.player.hand.length === 0) {
                console.error("Critical: Start hand is empty!");
                this.log("【严重错误】手牌初始化失败!", "log-sys");
            }

            this.updateUI('deal');
            this.log(`游戏开始!`, "log-sys");
            this.log(`你 [${this.player.hero.name}] VS 敌方 [${this.enemy.hero.name}]`, "log-sys");
            this.log("你的回合 (法力 1/1)", "log-sys");
        } catch (e) {
            console.error(e);
            this.log(`初始化出错: ${e.message}`, "log-sys");
        }
    }

    log(msg, type = 'log-p') {
        const div = document.createElement('div');
        div.className = `log-entry ${type}`;
        div.innerText = msg;
        this.logEl.appendChild(div);
        this.logEl.scrollTop = this.logEl.scrollHeight;
    }

    updateUI(animType = null) {
        this.renderStats(this.player, 'p');
        this.renderStats(this.enemy, 'e');
        this.renderPlayerHand(animType);
        this.renderEnemyHand();
        
        // Update Names and Tooltips
        let pNameEl = document.getElementById('p-hero-name');
        let eNameEl = document.getElementById('e-hero-name');
        if(pNameEl) pNameEl.innerText = this.player.hero ? this.player.hero.name : '';
        if(eNameEl) eNameEl.innerText = this.enemy.hero ? this.enemy.hero.name : '';
        
        // Set tooltip titles
        if(this.player.hero) document.getElementById('p-avatar-container').title = `${this.player.hero.name}\n${this.player.hero.desc}\n[消耗: ${this.player.hero.cost} 法力]`;
        if(this.enemy.hero) document.getElementById('e-avatar-container').title = `${this.enemy.hero.name}\n${this.enemy.hero.desc}\n[消耗: ${this.enemy.hero.cost} 法力]`;

        // Skill Button
        const btn = document.getElementById('btn-skill');
        if (this.player.hero) {
            if (this.player.hero.passive) {
                btn.innerText = "被动"; // Shortened for layout
                btn.classList.add('passive');
                btn.disabled = true;
            } else {
                btn.innerText = `技能(${this.player.hero.cost})`; // Shortened
                btn.classList.remove('passive');
                btn.disabled = (this.player.mana < this.player.hero.cost || this.isProcessing);
                if (this.player.hero.id === 'archmage' && this.player.skillUsedThisTurn > 0) {
                    btn.disabled = true;
                }
            }
        }

        if (this.player.hp <= 0) this.gameOver(false);
        else if (this.enemy.hp <= 0) this.gameOver(true);

        this.updateSelectionPreview();
    }

    renderStats(actor, prefix) {
        document.getElementById(`${prefix}-hp-txt`).innerText = actor.hp;
        document.getElementById(`${prefix}-hp-bar`).style.width = Math.max(0, (actor.hp / 30 * 100)) + '%';
        
        document.getElementById(`${prefix}-mp-txt`).innerText = `${actor.mana}/${actor.maxMana}`;
        document.getElementById(`${prefix}-mp-bar`).style.width = Math.max(0, (actor.mana / 10 * 100)) + '%';
        
        const armorEl = document.getElementById(`${prefix}-armor-val`);
        armorEl.innerText = `${actor.armor.val} (强度:${actor.armor.level})`;
        
        const shieldSlot = document.getElementById(`${prefix}-shield-card`);
        shieldSlot.innerHTML = ''; 
        if (actor.armor.val > 0 && actor.armor.card) {
            const cardEl = this.createCardElement(actor.armor.card);
            cardEl.classList.add('shield-card');
            shieldSlot.appendChild(cardEl);
        } else if (actor.armor.val > 0) {
             const iron = document.createElement('div');
             iron.className = 'shield-card';
             iron.innerHTML = '🛡️';
             iron.style.background = '#bdc3c7';
             iron.style.display='flex'; iron.style.justifyContent='center'; iron.style.alignItems='center';
             shieldSlot.appendChild(iron);
        }
    }

    createCardElement(card, isSelected = false) {
        const el = document.createElement('div');
        el.className = `card ${card.isRed ? 'red' : 'black'} ${isSelected ? 'selected' : ''}`;
        el.dataset.id = card.id;
        el.innerHTML = `
            <div class="card-top">${card.label}</div>
            <div class="card-center">${card.suit}</div>
            <div class="card-bottom">${card.label}</div>
        `;
        return el;
    }

    renderPlayerHand(animType = null) {
        const handContainer = document.getElementById('player-hand');
        handContainer.innerHTML = '';
        
        if (this.player.hand.length === 0) {
            const msg = document.createElement('div');
            msg.innerText = "手牌空空如也... (请结束回合抽牌)";
            msg.style.color = "#888"; 
            msg.style.fontSize = "12px";
            handContainer.appendChild(msg);
            return;
        }

        this.player.hand.sort((a,b) => b.value - a.value);
        
        this.player.hand.forEach((c, idx) => {
            const isSelected = this.selectedCardIds.has(c.id);
            const el = this.createCardElement(c, isSelected);

            if (animType === 'deal') {
                el.classList.add('anim-deal');
                el.style.animationDelay = `${idx * 0.05}s`;
            }
            
            // Interaction Logic
            const handleSelect = (forceState = null) => {
                if(this.isProcessing) return;
                const intent = forceState !== null ? forceState : !this.selectedCardIds.has(c.id);
                if (intent) this.selectedCardIds.add(c.id);
                else this.selectedCardIds.delete(c.id);
                this.updateUI(); // Refreshes all classes
            };

            const startDrag = (e) => {
                if(this.isProcessing) return;
                this.isDragging = true;
                const currentlySelected = this.selectedCardIds.has(c.id);
                this.dragSelectMode = !currentlySelected; // If selected, then deselect mode
                handleSelect(this.dragSelectMode);
                if (e.type === 'mousedown') e.preventDefault(); 
            };

            // Mouse Events
            el.onmousedown = startDrag;
            el.onmouseenter = (e) => {
                // Fix: Check e.buttons (1 = Primary Button) to ensure mouse is actually held down
                if (this.isDragging && (e.buttons === 1)) {
                    handleSelect(this.dragSelectMode);
                } else if (this.isDragging && e.buttons === 0) {
                    // Safety flip: if dragging is true but button is 0, we missed a mouseup
                    this.isDragging = false; 
                }
            };

            // Touch Events (Basic Swipe Support)
            // This is a bit trickier because touchmove target is always the element you started on.
            // We need to calculate which element is under the finger.
            el.ontouchstart = (e) => {
               startDrag(e);
            };

            // onclick is handled by mousedown logic mostly, but keep for fallback if needed? 
            // Actually removing onclick avoids double toggling if logic is perfect.
            
            handContainer.appendChild(el);
        });
        
        // Add global touch move handler to finding element under finger
        const handEl = document.getElementById('player-hand');
        handEl.ontouchmove = (e) => {
             if(!this.isDragging) return;
             e.preventDefault(); // Prevent scrolling while selecting
             const touch = e.touches[0];
             const target = document.elementFromPoint(touch.clientX, touch.clientY);
             if (target) {
                 const cardEl = target.closest('.card');
                 if (cardEl && cardEl.parentNode === handEl) {
                     const id = cardEl.dataset.id;
                     const card = this.player.hand.find(c => c.id === id);
                     if (card) {
                        const isSelected = this.selectedCardIds.has(id);
                        if (this.dragSelectMode && !isSelected) {
                            this.selectedCardIds.add(id);
                            this.updateUI();
                        } else if (!this.dragSelectMode && isSelected) {
                            this.selectedCardIds.delete(id);
                            this.updateUI();
                        }
                     }
                 }
             }
        };
        
        handEl.ontouchend = () => {
            this.isDragging = false;
        };
    }

    renderEnemyHand() {
        const eHandDiv = document.getElementById('enemy-hand-viz');
        eHandDiv.innerHTML = '';
        const displayCount = Math.min(this.enemy.hand.length, 10);
        for(let i=0; i<displayCount; i++) {
            const back = document.createElement('div');
            back.className = 'card card-back';
            eHandDiv.appendChild(back);
        }
        if(this.enemy.hand.length > 10) {
            const count = document.createElement('div');
            count.style.alignSelf='center';
            count.innerText = `+${this.enemy.hand.length - 10}`;
            eHandDiv.appendChild(count);
        }
    }

    toggleCard(id) {
        if (this.selectedCardIds.has(id)) this.selectedCardIds.delete(id);
        else this.selectedCardIds.add(id);
        this.updateUI();
    }

    getSelectedCards() {
        return this.player.hand.filter(c => this.selectedCardIds.has(c.id));
    }

    updateSelectionPreview() {
        const previewEl = document.getElementById('selection-preview');
        const selected = this.getSelectedCards();
        
        if (selected.length === 0) {
            previewEl.innerHTML = '请选择卡牌';
            previewEl.style.opacity = '0.7';
            return;
        }

        previewEl.style.opacity = '1';
        const cost = selected.length;
        let html = `<span>消耗: <strong style="color:#3498db">${cost}</strong></span>`;

        const pattern = PatternMatcher.getHandType(selected);
        if (pattern) {
            let dmg = PATTERNS[pattern.type].dmg;
            if (this.player.hero.id === 'weapon_master' && pattern.type === 'PAIR') {
                dmg = 8;
                html += ` <span style='color:#f39c12'>(+3)</span>`;
            }
            html += ` | <span style="color:#e94560">攻: [${PATTERNS[pattern.type].name}] ${dmg}伤`;
            
            let breakPwr = pattern.max;
            if (this.player.breakBonus > 0) {
                html += ` (破盾${breakPwr}<span style='color:#2ecc71'>+${this.player.breakBonus}</span>)`;
            } else {
                html += ` (破盾${breakPwr})`;
            }
            html += `</span>`;
        } else {
            html += ` | <span style="color:#7f8c8d">攻: 无效</span>`;
        }

        const maxCard = selected.reduce((prev, curr) => prev.value > curr.value ? prev : curr, selected[0]);
        html += ` | <span style="color:#f1c40f">守: ${maxCard.value}盾 (强${maxCard.value})</span>`;

        previewEl.innerHTML = html;
    }

    addToDiscard(cards) {
        this.discardPile.push(...cards);
    }

    removeCardsFromHand(actor, cardsToRemove) {
        const ids = new Set(cardsToRemove.map(c => c.id));
        actor.hand = actor.hand.filter(c => !ids.has(c.id));
    }

    // --- ANIMATIONS ---
    async playAnimation(actor, cards, type) {
        const startArea = actor.isPlayer ? document.getElementById('player-hand') : document.getElementById('enemy-hand-viz');
        const tableArea = document.getElementById('table-area');
        
        // Create floaters
        const els = [];
        cards.forEach((c, idx) => {
            const el = this.createCardElement(c);
            // Position calc could be complex, simple absolute center for now
            // But to look good allow "fly in" from top/bottom
            el.style.position = 'absolute';
            el.style.left = '50%';
            el.style.top = actor.isPlayer ? '80%' : '10%';
            el.style.transform = `translate(-50%, 0) scale(0.5)`;
            el.style.zIndex = 1000 + idx;
            el.style.transition = 'all 0.5s ease-out';
            tableArea.appendChild(el);
            els.push(el);
            
            // Trigger reflow
            el.offsetHeight;

            // Move to center
            const offset = (idx - cards.length/2) * 30;
            el.style.top = '50%';
            el.style.transform = `translate(calc(-50% + ${offset}px), -50%) scale(1)`;
            if(type === 'defend') {
                el.style.boxShadow = '0 0 20px #3498db';
                el.style.border = '2px solid #3498db';
            } else {
                el.style.boxShadow = '0 0 20px #e74c3c';
            }
        });

        // Wait
        await new Promise(r => setTimeout(r, 1000));

        // Fade out
        els.forEach(el => {
            el.style.opacity = '0';
            el.style.transform += ' translateY(20px)';
        });
        
        await new Promise(r => setTimeout(r, 300));
        els.forEach(el => el.remove());
    }

    // --- SKILL SYSTEM ---
    useSkill() {
        if(this.isProcessing) return;
        this.executeSkill(this.player);
    }

    executeSkill(actor) {
        const hero = actor.hero;
        if (!hero || hero.passive) return;
        if (hero.id === 'archmage' && actor.skillUsedThisTurn > 0) return;
        if (actor.mana < hero.cost) return;

        actor.mana -= hero.cost;
        actor.skillUsedThisTurn++;
        
        const logType = actor.isPlayer ? 'log-skill' : 'log-e';
        const actorName = actor.isPlayer ? '你' : '敌方';
        this.log(`${actorName} 技能: [${hero.name}]`, logType);

        switch(hero.id) {
            case 'berserker': 
                actor.takeDamage(3, { attackLevel: 999 }); 
                const drawn = this.deck.draw(2);
                actor.hand.push(...drawn);
                this.log(`> 自伤3，抽2张`, logType);
                this.animateEffect(actor, 'damage');
                this.showFloatingText(actor.isPlayer ? '#p-avatar-container' : '#e-avatar-container', "-3", 'dmg');
                break;
            case 'paladin': 
                actor.heal(5);
                this.log(`> 回复5点HP`, logType);
                this.animateEffect(actor, 'heal');
                this.showFloatingText(actor.isPlayer ? '#p-avatar-container' : '#e-avatar-container', "+5 💚", 'heal');
                break;
            case 'assassin': 
                actor.breakBonus = 5;
                this.log(`> 下一次破盾+5`, logType);
                this.showFloatingText(actor.isPlayer ? '#p-avatar-container' : '#e-avatar-container', "Charge!", 'crit');
                break;
            case 'archmage': 
                actor.mana += 2;
                if(actor.mana>10) actor.mana = 10;
                this.log(`> 获得2法力`, logType);
                this.showFloatingText(actor.isPlayer ? '#p-avatar-container' : '#e-avatar-container', "+2 MP", 'heal');
                break;
            case 'iron_guard': 
                actor.gainArmor(5, 0, null);
                this.log(`> 护盾+5`, logType);
                this.animateEffect(actor, 'defend');
                this.showFloatingText(actor.isPlayer ? '#p-avatar-container' : '#e-avatar-container', "+5 🛡️", 'shield');
                break;
            case 'gambler': 
                // Fix: Discard logic must handle empty hand
                if (actor.hand.length > 0) {
                    this.addToDiscard(actor.hand);
                    actor.hand = [];
                    this.log(`> 弃光手牌`, logType);
                } else {
                    this.log(`> 空手套白狼`, logType);
                }
                const newCards = this.deck.draw(4);
                if (newCards.length > 0) {
                    actor.hand.push(...newCards);
                    this.log(`> 抽${newCards.length}张`, logType);
                } else {
                    this.log(`> 抽牌失败!`, logType);
                }
                this.showFloatingText(actor.isPlayer ? '#p-avatar-container' : '#e-avatar-container', "+4 Cards", 'heal');
                break;
            case 'alchemist': 
                if (actor.hand.length > 0) {
                    const rIdx = Math.floor(Math.random() * actor.hand.length);
                    const removed = actor.hand.splice(rIdx, 1)[0];
                    this.addToDiscard([removed]);
                }
                actor.hand.push(new Card(15, SUITS[Math.floor(Math.random()*4)]));
                this.log(`> 换得一张[2]`, logType);
                break;
        }
        this.updateUI();
    }

    animateEffect(actor, type) {
        const el = actor.isPlayer ? document.getElementById('player-area') : document.getElementById('enemy-area');
        el.classList.add(`anim-${type}`);
        setTimeout(() => el.classList.remove(`anim-${type}`), 500);
    }

    // --- ACTIONS ---

    async playerAction(mode) {
        if(this.isProcessing) return;
        const selected = this.getSelectedCards();
        if (!selected.length) { this.log("请先选牌", "log-sys"); return; }
        const cost = selected.length;
        if (this.player.mana < cost) { this.log(`法力不足! 需 ${cost}`, "log-sys"); return; }
        
        this.isProcessing = true;

        if (mode === 'defend') {
            const maxCard = selected.reduce((prev, curr) => prev.value > curr.value ? prev : curr);
            
            // Visual Action Callout
            this.showFloatingText('#player-area', `Defend! ${maxCard.value}`, 'block');
            await new Promise(r => setTimeout(r, 600)); // Pause for emphasis

            this.player.mana -= cost;
            // 1. Shrink/Tighten Animation
            const handEl = document.getElementById('player-hand');
             selected.forEach(c => {
                 const el = handEl.querySelector(`[data-id="${c.id}"]`);
                 if(el) {
                     el.style.transition = 'all 0.3s ease';
                     el.style.width = '0px';
                     el.style.padding = '0px';
                     el.style.margin = '0px';
                     el.style.opacity = '0';
                 }
            });
            // 2. Fly animation (Concurrent)
            try { 
                await this.playAnimation(this.player, selected, 'defend');
            } catch(e) { console.error(e); }

            this.removeCardsFromHand(this.player, selected);
            this.addToDiscard(selected);

            this.player.gainArmor(maxCard.value, maxCard.value, maxCard);
            this.log(`你防守: 护盾+${maxCard.value} (强${maxCard.value})`);
            this.animateEffect(this.player, 'defend');
            this.showFloatingText('#p-avatar-container', `+${maxCard.value} 🛡️`, 'shield');

        } else if (mode === 'attack') {
            const pattern = PatternMatcher.getHandType(selected);
            if (!pattern) { 
                this.log("牌型不合法", "log-sys"); 
                this.isProcessing = false; 
                return; 
            }

            let dmg = PATTERNS[pattern.type].dmg;
            if (this.player.hero.id === 'weapon_master' && pattern.type === 'PAIR') dmg = 8;
            
            // Visual Action Callout
            this.showFloatingText('#player-area', `${PATTERNS[pattern.type].name} (Dmg ${dmg})`, 'crit');
            
            this.player.mana -= cost;
            // 1. Shrink/Tighten Animation
            const handEl = document.getElementById('player-hand');
             selected.forEach(c => {
                 const el = handEl.querySelector(`[data-id="${c.id}"]`);
                 if(el) {
                     el.style.transition = 'all 0.3s ease';
                     el.style.width = '0px';
                     el.style.padding = '0px';
                     el.style.margin = '0px';
                     el.style.opacity = '0';
                 }
            });
            
            await new Promise(r => setTimeout(r, 600)); // Pause for callout

            // 2. Fly animation
            try {
                await this.playAnimation(this.player, selected, 'attack');
            } catch(e) { console.error("Anim error", e); }
            
            this.removeCardsFromHand(this.player, selected);
            this.addToDiscard(selected);

            const result = this.enemy.takeDamage(dmg, { 
                attackLevel: pattern.max, 
                breakBonus: this.player.breakBonus 
            });
            this.player.breakBonus = 0;

            let msg = `你进攻: [${PATTERNS[pattern.type].name}] `;
            if (result.broken) {
                msg += "💥击穿! ";
                this.showFloatingText('#e-avatar-container', "BROKEN!", 'crit');
            }
            msg += `-${result.hpDmg} HP`;
            this.log(msg, "log-dmg");
            
            // Visual Feedback
            if(result.hpDmg > 0) {
                this.animateEffect(this.enemy, 'damage');
                this.showFloatingText('#e-avatar-container', `-${result.hpDmg}`, 'dmg');
            } else {
                this.animateEffect(this.enemy, 'defend'); // Blocked visual
                this.showFloatingText('#e-avatar-container', "Block!", 'block');
            }
        }

        this.selectedCardIds.clear();
        this.updateUI();
        this.isProcessing = false;
    }

    async endTurn() {
        if(this.isProcessing) return;
        this.player.resetTurnFlags();
        this.log("--- 敌方回合 ---", "log-sys");
        
        // AI Turn
        await this.aiTurn();
        
        // Player Prep
        if (this.player.maxMana < 10) this.player.maxMana++;
        this.player.mana = this.player.maxMana;
        this.player.hand.push(...this.deck.draw(1));

        this.log(`--- 你的回合 (${this.player.mana}/${this.player.maxMana}) ---`, "log-sys");
        this.updateUI();
    }

    // --- AI LOGIC (IMPROVED) ---
    async aiTurn() {
        this.isProcessing = true;
        this.enemy.maxMana = Math.min(10, this.enemy.maxMana + 1);
        this.enemy.mana = this.enemy.maxMana;
        this.enemy.hand.push(...this.deck.draw(1));
        
        let actionsPerformed = 0;
        
        while (this.enemy.mana > 0 && this.enemy.hand.length > 0 && actionsPerformed < 10) {
            // Wait a bit between actions
            await new Promise(r => setTimeout(r, 800));

            // 1. Skill?
            if (this.tryAISkill()) {
                actionsPerformed++;
                continue; 
            }

            // 2. Decide Move
            const move = this.getBestAIMove();
            if (!move) break; // Pass

            // 3. Execute
            const cost = move.cards.length;
            this.enemy.mana -= cost;
            this.removeCardsFromHand(this.enemy, move.cards);
            
            if (move.type === 'defend') {
                await this.playAnimation(this.enemy, move.cards, 'defend');
                this.addToDiscard(move.cards);
                this.enemy.gainArmor(move.value, move.value, move.cards[0]);
                this.log(`敌方防守: 护盾+${move.value}`);
                this.animateEffect(this.enemy, 'defend');
                this.showFloatingText('#e-avatar-container', `+${move.value} 🛡️`, 'shield');
            } else {
                await this.playAnimation(this.enemy, move.cards, 'attack');
                this.addToDiscard(move.cards);
                
                let dmg = move.dmg;
                if (this.enemy.hero.id === 'weapon_master' && move.patternType === 'PAIR') dmg = 8;
                
                const result = this.player.takeDamage(dmg, { 
                    attackLevel: move.value,
                    breakBonus: this.enemy.breakBonus
                });
                this.enemy.breakBonus = 0;
                
                let msg = `敌方进攻: [${move.patternName}] `;
                if (result.broken) {
                    msg += "💥击穿! ";
                    this.showFloatingText('#p-avatar-container', "BROKEN!", 'crit');
                }
                msg += `-${result.hpDmg} HP`;
                this.log(msg, "log-e");
                
                if(result.hpDmg > 0) {
                    this.animateEffect(this.player, 'damage');
                    this.showFloatingText('#p-avatar-container', `-${result.hpDmg}`, 'dmg');
                } else {
                    this.animateEffect(this.player, 'defend');
                    this.showFloatingText('#p-avatar-container', "Block!", 'block');
                }
            }
            
            this.updateUI();
            actionsPerformed++;
            if (this.player.hp <= 0) break;
        }

        this.enemy.resetTurnFlags();
        this.isProcessing = false;
    }

    getBestAIMove() {
        // Collect all possible moves
        const moves = [];
        const h = this.enemy.hand;
        const mana = this.enemy.mana;
        
        // Helper: Find subsets
        // This can be expensive, so we use heuristics.
        // Group by value
        const valGroups = {};
        h.forEach(c => {
            if(!valGroups[c.value]) valGroups[c.value] = [];
            valGroups[c.value].push(c);
        });

        // Detect Sets (Pairs, Trios, Bombs)
        Object.keys(valGroups).forEach(v => {
            const group = valGroups[v];
            const val = parseInt(v);
            // Single (Attack & Defend)
            if (mana >= 1) {
                // Attack Single
                moves.push({ type:'attack', cards:[group[0]], value:val, dmg:2, patternType:'SINGLE', patternName:'单张', score: 0 });
                // Defend Single
                moves.push({ type:'defend', cards:[group[0]], value:val, dmg:0, score: 0 });
            }
            // Pair
            if (group.length >= 2 && mana >= 2) {
                moves.push({ type:'attack', cards:group.slice(0,2), value:val, dmg:5, patternType:'PAIR', patternName:'对子', score:0 });
            }
            // Trio
            if (group.length >= 3 && mana >= 3) {
                moves.push({ type:'attack', cards:group.slice(0,3), value:val, dmg:8, patternType:'TRIO', patternName:'三张', score:0 });
            }
            // Bomb
            if (group.length === 4 && mana >= 4) {
                moves.push({ type:'attack', cards:group.slice(0,4), value:val, dmg:25, patternType:'BOMB', patternName:'炸弹', score:0 });
            }
        });

        // Detect Straights (Simplified: just look for one longest chain)
        // ... (Skipping complex straight detection for brevity/perf, but AI should do it)
        // Let's add simple straight detection:
        const sortedUnique = [...new Set(h.map(c=>c.value))].sort((a,b)=>a-b).filter(v=>v<=14);
        let currentSeq = [];
        for(let v of sortedUnique) {
            if(currentSeq.length === 0 || v === currentSeq[currentSeq.length-1]+1) {
                currentSeq.push(v);
            } else {
                if(currentSeq.length >= 5) this.addStraightMoves(moves, currentSeq, valGroups, mana);
                currentSeq = [v];
            }
        }
        if(currentSeq.length >= 5) this.addStraightMoves(moves, currentSeq, valGroups, mana);

        // Scoring Logic
        /*
         PRIORITY:
         1. Lethal Damage (Kill Player)
         2. Emergency Defend (Low HP & No Shield)
         3. Break Shield (Pattern Max > Player Shield Level)
         4. High Efficiency Damage
         5. Dump Hand
        */
        const playerHp = this.player.hp;
        const playerShield = this.player.armor.val;
        const playerShieldLvl = this.player.armor.level;

        moves.forEach(m => {
            m.score = 0;
            
            // 1. Lethal
            if (m.type === 'attack') {
                let predictedDmg = m.dmg;
                // Check break
                const willBreak = (m.value + this.enemy.breakBonus) > playerShieldLvl;
                if (!willBreak && playerShield > 0) {
                     predictedDmg = Math.max(0, m.dmg - playerShield);
                }
                if (predictedDmg >= playerHp) m.score += 1000;
                
                // 3. Break Shield Bonus
                if (willBreak && playerShield > 0) m.score += 50 + playerShield; // Worth more if shield is big
                
                // Efficiency (Dmg per Mana)
                m.score += (m.dmg / m.cards.length) * 2;
                m.score += m.value * 0.1; // Slight pref for high cards
            }

            // 2. Defend Logic
            if (m.type === 'defend') {
                if (this.enemy.hp < 10 && this.enemy.armor.val === 0) {
                    m.score += m.value * 2; // Desperate defense
                } else if (this.enemy.armor.val < 5) {
                    m.score += m.value * 0.5; // Maintenance defense
                } else {
                    m.score -= 10; // Don't over defend
                }
            }
        });

        moves.sort((a,b) => b.score - a.score);
        return moves.length > 0 ? moves[0] : null;
    }

    addStraightMoves(moves, seq, valGroups, mana) {
        // Just take the first valid straight of 5
        if (seq.length >= 5 && mana >= 5) {
            const sub = seq.slice(seq.length - 5);
            const cards = sub.map(v => valGroups[v][0]);
            moves.push({
                type: 'attack',
                cards: cards,
                value: sub[4], // Max value
                dmg: 12,
                patternType: 'STRAIGHT',
                patternName: '顺子',
                score: 0
            });
        }
    }

    tryAISkill() {
        const h = this.enemy.hero;
        if (h.passive) return false;
        if (this.enemy.mana < h.cost) return false;
        if (h.id === 'archmage' && this.enemy.skillUsedThisTurn > 0) return false;

        // Simple Random frequency check based on hero utility
        // but smarter conditions
        let ok = false;
        switch(h.id) {
            case 'paladin': if(this.enemy.hp < 25) ok=true; break;
            case 'iron_guard': if(this.enemy.armor.val < 10) ok=true; break;
            case 'berserker': if(this.enemy.hp > 15) ok=true; break;
            case 'archmage': ok=true; break;
            default: if(Math.random() > 0.5) ok=true; break;
        }
        
        if(ok) {
            this.executeSkill(this.enemy);
            return true;
        }
        return false;
    }

    gameOver(win) {
        document.getElementById('game-over-modal').style.display = 'flex';
        const txt = document.getElementById('game-over-text');
        txt.innerText = win ? "🏆 胜利!" : "💀 失败";
        txt.style.color = win ? "#f1c40f" : "#e74c3c";
    }
}

const game = new Game();
